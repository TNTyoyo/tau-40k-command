import type { Detachment, Enhancement, FactionBaselineData, LiveUnitState } from '../types/schema.ts';
import { findEnhancement } from './enhancement-stats.ts';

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

/**
 * Bonuses the dice card does not work out by itself: Enhancements in the attacking or defending unit
 * (its Leaders included) and the Detachment rule. The player decides whether they apply.
 */
export function getRollReminders(input: {
  role: 'attack' | 'defence';
  mode: 'ranged' | 'melee';
  baseline: Pick<FactionBaselineData, 'detachments'>;
  unit: LiveUnitState | undefined;
  units: LiveUnitState[];
  detachmentIds: string[];
}): RollReminder[] {
  const { role, mode, baseline, unit, units, detachmentIds } = input;
  if (!unit) return [];
  const topic = role === 'attack' ? ATTACK : DEFENCE;
  const relevant = (text: string) => topic.test(text) && fitsMode(text, mode);
  const rootId = unit.attachedToInstanceId ?? unit.instanceId;
  const group = units.filter(
    (u) => (u.instanceId === rootId || u.attachedToInstanceId === rootId) && u.deploymentStatus !== 'destroyed'
  );
  const out: RollReminder[] = [];
  for (const u of group.length > 0 ? group : [unit]) {
    const enh: Enhancement | undefined = findEnhancement(baseline, u.enhancementId);
    const text = enh?.textZh ?? enh?.textEn ?? '';
    // 強化本身是武器時，擲骰卡的武器選單已經有它，數字也算好了
    if (enh && !enh.grantsWeapon && relevant(text)) {
      out.push({ id: `${u.instanceId}-${enh.id}`, labelZh: `強化「${plainName(enh)}」（${u.nameZh}）`, textZh: text });
    }
  }
  for (const id of detachmentIds) {
    const det = baseline.detachments.find((d) => d.id === id);
    const text = det?.ruleTextZh ?? det?.ruleText ?? '';
    if (det && relevant(text)) out.push({ id, labelZh: `分遣隊「${plainName(det)}」`, textZh: text });
  }
  return out;
}

/** 「方舟冠軍（OC 5）」→「方舟冠軍」: the note in brackets repeats the text below it. */
export const plainName = (x: Pick<Enhancement | Detachment, 'nameZh' | 'nameEn'>): string =>
  (x.nameZh ?? x.nameEn).replace(/\s*[（(][^（(]*[）)]\s*$/, '').trim() || (x.nameZh ?? x.nameEn);
