import type { ActiveBattleState, ArmyRoster, Detachment, Enhancement, FactionBaselineData, LiveUnitState } from '../types/schema.ts';
import { getRelevantStratagems } from './battle-engine.ts';
import { viewAsOtherPlayer } from './cast-stratagem.ts';
import { getFactionConfig } from './faction-registry.ts';
import { usedThisPhase } from './reaction-bar.ts';
import { findEnhancement } from './enhancement-stats.ts';
import { resolveUnitLoadout } from './wargear-engine.ts';

export interface RollReminder {
  id: string;
  /** e.g. 強化「烈火與狂怒」（士官長） */
  labelZh: string;
  textZh: string;
}

const ATTACK = /命中|致傷|攻擊|力量|傷害|射程|重擲|連擊|致命|穿甲|破甲|\bAP\b|\bS \+|\bA \+|\[/;
const DEFENCE = /豁免|護甲|無懼傷痛|不知痛|韌性|隱匿|被命中|被攻擊|受擊|無法成為|對.*攻擊|承受/;
const MELEE = /近戰/;
const RANGED = /射擊|遠程|射程|槍|火焰|手槍/;

/** A rule that only speaks of the other kind of attack is no reminder for this one. */
function fitsMode(text: string, mode: 'ranged' | 'melee'): boolean {
  const melee = MELEE.test(text);
  const ranged = RANGED.test(text);
  return melee === ranged || (mode === 'melee' ? melee : ranged);
}

/** 這隊和編在一起的領袖，陣亡的不算 */
function sameUnit(unit: LiveUnitState, units: LiveUnitState[]): LiveUnitState[] {
  const rootId = unit.attachedToInstanceId ?? unit.instanceId;
  const group = units.filter(
    (u) => (u.instanceId === rootId || u.attachedToInstanceId === rootId) && u.deploymentStatus !== 'destroyed'
  );
  return group.length > 0 ? group : [unit];
}

const isBearerOnly = (note: string) => /持有者|本模型/.test(note);

/** 「所屬單位遠程武器具 [IGNORES COVER]」這種整隊、沒有其他條件的才直接算 */
function ignoresCoverFor(
  note: string,
  shooter: LiveUnitState,
  baseline: Partial<Pick<FactionBaselineData, 'units'>>
): boolean {
  const m = note.match(/：所屬單位(（角色除外）)?遠程武器具 \[IGNORES COVER\]。?$/);
  if (!m) return false;
  if (!m[1]) return true;
  const keywords = baseline.units?.find((u) => u.id === shooter.unitId)?.keywords ?? [];
  return !keywords.some((k) => k.toUpperCase() === 'CHARACTER');
}

/** 裝備讓整隊的遠程武器無視掩體時，擲骰卡直接算進命中門檻 */
export function wargearIgnoresCover(
  unit: LiveUnitState,
  units: LiveUnitState[],
  baseline: Partial<Pick<FactionBaselineData, 'units'>>,
  notesOf: (u: LiveUnitState) => string[]
): boolean {
  return sameUnit(unit, units).some((u) => notesOf(u).some((note) => ignoresCoverFor(note, unit, baseline)));
}

/** 這隊選的裝備附帶的規則說明，例如「萬用掃描儀：所屬單位遠程武器具 [IGNORES COVER]。」 */
export function getWargearNotes(roster: ArmyRoster | undefined, baseline: FactionBaselineData, u: LiveUnitState): string[] {
  const ru = roster?.units.find((x) => x.instanceId === u.instanceId);
  const ds = baseline.units.find((x) => x.id === u.unitId);
  return ru && ds ? resolveUnitLoadout(ds, ru, baseline.factionId).extraNotes : [];
}

/**
 * Bonuses the dice card does not work out by itself: Enhancements in the attacking or defending unit
 * (its Leaders included) and the Detachment rule. The player decides whether they apply.
 */
export function getRollReminders(input: {
  role: 'attack' | 'defence';
  mode: 'ranged' | 'melee';
  baseline: Pick<FactionBaselineData, 'detachments'> & Partial<Pick<FactionBaselineData, 'units'>>;
  unit: LiveUnitState | undefined;
  units: LiveUnitState[];
  detachmentIds: string[];
  /** 這隊選的裝備附帶的規則（見 getWargearNotes） */
  notesOf?: (u: LiveUnitState) => string[];
}): RollReminder[] {
  const { role, mode, baseline, unit, units, detachmentIds, notesOf } = input;
  if (!unit) return [];
  const topic = role === 'attack' ? ATTACK : DEFENCE;
  const relevant = (text: string) => topic.test(text) && fitsMode(text, mode);
  const out: RollReminder[] = [];
  for (const u of sameUnit(unit, units)) {
    const enh: Enhancement | undefined = findEnhancement(baseline, u.enhancementId);
    const text = enh?.textZh ?? enh?.textEn ?? '';
    // 強化本身是武器時，擲骰卡的武器選單已經有它，數字也算好了
    if (enh && !enh.grantsWeapon && relevant(text)) {
      out.push({ id: `${u.instanceId}-${enh.id}`, labelZh: `強化「${plainName(enh)}」（${u.nameZh}）`, textZh: text });
    }
    for (const note of notesOf?.(u) ?? []) {
      // 已經算進命中門檻的不用再提醒
      if (!relevant(note) || (role === 'attack' && (ignoresCoverFor(note, unit, baseline) || (u !== unit && isBearerOnly(note))))) continue;
      const [name, ...rest] = note.split('：');
      out.push({
        id: `${u.instanceId}-${name}`,
        labelZh: `裝備「${rest.length > 0 ? name : note}」（${u.nameZh}）`,
        textZh: rest.length > 0 ? rest.join('：') : note,
      });
    }
  }
  for (const id of detachmentIds) {
    const det = baseline.detachments.find((d) => d.id === id);
    const text = det?.ruleTextZh ?? det?.ruleText ?? '';
    if (det && relevant(text)) out.push({ id, labelZh: `分遣隊「${plainName(det)}」`, textZh: text });
  }
  return out;
}

/** 這個階段用過、和這次擲骰有關的計謀：不算進數字，但要讓人看得到它生效中 */
export function getUsedStratagemReminders(battle: ActiveBattleState, mode: 'ranged' | 'melee'): RollReminder[] {
  const out: RollReminder[] = [];
  for (const view of [battle, viewAsOtherPlayer(battle)]) {
    if (!view) continue;
    for (const s of getRelevantStratagems(view, getFactionConfig(view.factionId).baseline)) {
      const text = s.effectZh ?? s.effectEn;
      // 指揮重擲用過就結束了，沒有持續效果
      if (s.id === 'core-command-reroll' || !fitsMode(text, mode) || !(ATTACK.test(text) || DEFENCE.test(text))) continue;
      if (usedThisPhase(view, s) && !out.some((r) => r.id === s.id)) {
        out.push({ id: s.id, labelZh: `剛用的計謀「${plainName(s)}」`, textZh: `${s.targetZh ? `選：${s.targetZh}` : ''}效果：${text}` });
      }
    }
  }
  return out;
}

/** 「方舟冠軍（OC 5）」→「方舟冠軍」: the note in brackets repeats the text below it. */
export const plainName = (x: { nameZh?: string; nameEn: string }): string =>
  (x.nameZh ?? x.nameEn).replace(/\s*[（(][^（(]*[）)]\s*$/, '').trim() || (x.nameZh ?? x.nameEn);
