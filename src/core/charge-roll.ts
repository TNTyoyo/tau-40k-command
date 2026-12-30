import type { ActiveBattleState, FactionBaselineData, LiveUnitState } from '../types/schema.ts';
import { getRelevantStratagems } from './battle-engine.ts';
import { rollDie, type Rng } from './dice-tray.ts';
import { findEnhancement } from './enhancement-stats.ts';
import { usedThisPhase } from './reaction-bar.ts';
import { plainName, type RollReminder } from './roll-reminders.ts';

/** 接戰範圍：衝鋒結束時要停在敵人這麼近的地方才算成功 */
export const ENGAGEMENT_INCHES = 2;

export interface ChargeUnit {
  /** 編在一起的一組，第一個是主隊 */
  members: LiveUnitState[];
  id: string;
  nameZh: string;
  result?: 'charged' | 'failed';
}

/** 一起行動的領袖和小隊算一組，只擲一次 */
export function getChargeUnits(units: LiveUnitState[]): ChargeUnit[] {
  const onBoard = units.filter(
    (u) => u.deploymentStatus === 'board' && u.currentModels > 0 && !u.embarkedInInstanceId && !u.isFortification
  );
  const isRoot = (u: LiveUnitState) => !onBoard.some((x) => x.instanceId === u.attachedToInstanceId);
  return onBoard.filter(isRoot).map((root) => {
    const members = [root, ...onBoard.filter((u) => u.attachedToInstanceId === root.instanceId)];
    return {
      members,
      id: root.instanceId,
      nameZh: members.map((u) => u.nameZh).join('＋'),
      result: members.some((u) => u.hasCharged) ? 'charged' : members.some((u) => u.chargeFailed) ? 'failed' : undefined,
    };
  });
}

/** 把結果記在整組身上；undefined 是取消記錄 */
export function markCharge(units: LiveUnitState[], group: ChargeUnit, result: ChargeUnit['result']): LiveUnitState[] {
  const ids = new Set(group.members.map((u) => u.instanceId));
  return units.map((u) =>
    ids.has(u.instanceId) ? { ...u, hasCharged: result === 'charged', chargeFailed: result === 'failed' } : u
  );
}

export const rollCharge = (rng?: Rng): [number, number] => [rollDie(6, rng), rollDie(6, rng)];

/** 衝鋒距離，不會小於 0 */
export const chargeInches = (total: number, modifier: number): number => Math.max(0, total + modifier);

const BONUS = /衝鋒(擲骰|骰|距離)?(全面|時)?\s*[+＋]\s?\d+(?!["”]?\s*(致傷|命中))/;
const REROLL = /重[擲骰][^，。；！]{0,10}衝鋒/;
const ELIGIBLE = /(突進|撤退|推進)[^。；！]{0,14}衝鋒|不可(宣告)?衝鋒/;
const NEARBY = /\d+["”] ?內[^，。；]{0,10}(友方|友軍)/;

/** 只留和衝鋒擲骰、能不能衝鋒有關的那幾句 */
export function chargeSentences(text: string): string[] {
  return text
    .split(/(?<=[。；！])/)
    .map((s) => s.trim())
    .filter((s) => BONUS.test(s) || REROLL.test(s) || ELIGIBLE.test(s));
}

/** 會改變擲骰結果的（加成、重擲），不含「突進後仍可衝鋒」這種資格 */
export const changesChargeRoll = (text: string): boolean => BONUS.test(text) || REROLL.test(text);

export const mentionsChargeReroll = (reminders: RollReminder[]): boolean => reminders.some((r) => REROLL.test(r.textZh));

/** 這隊衝鋒時可能用得到的加成。App 不知道條件有沒有達成，由玩家確認 */
export function getChargeReminders(input: {
  battle: ActiveBattleState;
  baseline: FactionBaselineData;
  group: ChargeUnit;
  /** 簡化玩法不算分遣隊 */
  detachmentIds: string[];
  notesOf?: (u: LiveUnitState) => string[];
}): RollReminder[] {
  const { battle, baseline, group, detachmentIds, notesOf } = input;
  const out: RollReminder[] = [];
  const add = (id: string, labelZh: string, text: string | undefined, keep: (s: string) => boolean = () => true) => {
    const textZh = chargeSentences(text ?? '').filter(keep).join('');
    if (textZh && !out.some((r) => r.textZh === textZh)) out.push({ id, labelZh, textZh });
  };
  const inGroup = new Set(group.members.map((u) => u.instanceId));
  for (const u of battle.liveUnits) {
    if (u.deploymentStatus !== 'board' || u.currentModels === 0) continue;
    const mine = inGroup.has(u.instanceId);
    for (const a of baseline.units.find((x) => x.id === u.unitId)?.abilities ?? []) {
      const text = a.textZh ?? '';
      // 別隊的能力只列會幫到附近友軍的
      if (mine || NEARBY.test(text)) add(`${u.instanceId}-${a.id}`, `${u.nameZh}「${plainName(a)}」`, text, (s) => mine || !/不可/.test(s));
    }
    if (!mine) continue;
    const enh = findEnhancement(baseline, u.enhancementId);
    if (enh) add(`${u.instanceId}-${enh.id}`, `強化「${plainName(enh)}」`, enh.textZh);
    for (const note of notesOf?.(u) ?? []) add(`${u.instanceId}-${note}`, `裝備（${u.nameZh}）`, note);
  }
  for (const id of detachmentIds) {
    const det = baseline.detachments.find((d) => d.id === id);
    if (det) add(id, `分遣隊「${plainName(det)}」`, det.ruleTextZh);
  }
  for (const s of getRelevantStratagems(battle, baseline)) {
    if (s.id !== 'core-command-reroll' && usedThisPhase(battle, s)) add(s.id, `剛用的計謀「${plainName(s)}」`, s.effectZh);
  }
  return out;
}

/** 花 CP 重擲之後按了「復原」：那一筆扣點會從帳本消失，骰子也要跟著退回去。 */
export const isPaymentUndone = (ledgerId: string, ledger: { id: string }[]): boolean =>
  !ledger.some((entry) => entry.id === ledgerId);
