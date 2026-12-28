import type { FactionReaction } from '../../core/faction-config.ts';
import type { ActiveBattleState, FactionBaselineData, LiveUnitState } from '../../types/schema.ts';
import { createInitialKatahState, getStancesForPhase, isKatahEligibleUnit } from './katah-engine.ts';

/** 戰場上、有武藝型態的部隊，以及現在有沒有就緒 */
function katahUnits(battle: ActiveBattleState, faction: FactionBaselineData) {
  const sheets = new Map(faction.units.map((u) => [u.id, u]));
  const katah = battle.katah ?? createInitialKatahState(battle.liveUnits, faction);
  const units = battle.liveUnits.filter(
    (u: LiveUnitState) =>
      u.deploymentStatus === 'board' && !u.embarkedInInstanceId && u.currentModels > 0 && isKatahEligibleUnit(u, sheets.get(u.unitId))
  );
  return { katah, units, readied: units.filter((u) => katah.readiedUnitIds.includes(u.instanceId)) };
}

/** 對手回合還能用的武藝型態。沒有就緒的部隊就沒得用。 */
export function getKatahReactions(battle: ActiveBattleState, faction: FactionBaselineData): FactionReaction[] {
  const stances = getStancesForPhase(battle.phase, 'opponent');
  const { readied } = katahUnits(battle, faction);
  if (stances.length === 0 || readied.length === 0) return [];
  return [
    {
      id: 'custodes-katah',
      nameZh: '武藝型態',
      unitsZh: [...new Set(readied.map((u) => u.nameZh))].join('、'),
      whenZh: stances.map((s) => `「${s.nameZh}」：${s.timingZh}`).join('；'),
      checkZh: '這隊會參加近戰。一隊只能選一種，用完就不是就緒，等你的下個指揮階段才恢復。',
      effectZh: stances.map((s) => `「${s.nameZh}」${s.shortEffectZh}`).join('；'),
    },
  ];
}

/** 「超人專注」只能讓不是就緒的部隊恢復就緒，每隊每戰輪一次。 */
export function getSuperhumanFocusBlockZh(battle: ActiveBattleState, faction: FactionBaselineData): string | undefined {
  const { katah, units } = katahUnits(battle, faction);
  const spent = units.filter((u) => !katah.readiedUnitIds.includes(u.instanceId));
  if (spent.length === 0) return '你的部隊都還是就緒，不需要用';
  if (spent.every((u) => katah.superhumanFocusUsedRoundByUnitId[u.instanceId] === battle.round)) return '能用的部隊這一輪都用過了';
  return undefined;
}
