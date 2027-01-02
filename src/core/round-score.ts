import type { ActiveBattleState, RoundScore } from '../types/schema.ts';
import { isRound1PrimaryLocked } from './battle-engine.ts';
import { PRIMARY_VP_CAP_11E, ROUND_VP_CAP_11E } from '../data/mission-deck-11e.ts';

export type ScoreField = keyof Omit<RoundScore, 'round'>;
export type VpKind = 'primary' | 'secondary';

/**
 * 每回合每種任務最多 15 分；主要任務的「戰鬥結束時」得分不受這個限制（只受整場 45 分限制），
 * 所以第 5 輪的主要任務欄可以超過 15。
 */
export function roundVpCap(round: number, field: ScoreField): number {
  return round === 5 && field.endsWith('Primary') ? PRIMARY_VP_CAP_11E : ROUND_VP_CAP_11E;
}

export const clampRoundVp = (round: number, field: ScoreField, value: number): number =>
  Math.max(0, Math.min(roundVpCap(round, field), value));

export function scoreFieldFor(side: 'mine' | 'opponent', kind: VpKind): ScoreField {
  if (side === 'mine') return kind === 'primary' ? 'myPrimary' : 'mySecondary';
  return kind === 'primary' ? 'oppPrimary' : 'oppSecondary';
}

/** 熟手清單的快速加減分：只動玩家選的那一種，不會悄悄把分數塞到另一種。 */
export function planQuickVp(
  battle: ActiveBattleState,
  side: 'mine' | 'opponent',
  kind: VpKind,
  delta: number
): { field: ScoreField; value: number; warnZh?: string } | { warnZh: string } {
  const row = battle.roundScores.find((r) => r.round === battle.round);
  const kindZh = kind === 'primary' ? '主要' : '次要';
  if (!row) return { warnZh: '這一輪沒有計分欄' };
  if (kind === 'primary' && battle.round === 1 && isRound1PrimaryLocked(battle)) {
    return { warnZh: '這副任務牌第 1 輪不計主要分，請改加次要' };
  }
  const field = scoreFieldFor(side, kind);
  const cur = row[field];
  const value = clampRoundVp(battle.round, field, cur + delta);
  if (value === cur) {
    return {
      warnZh:
        delta > 0
          ? `第 ${battle.round} 輪${kindZh}分已滿 ${roundVpCap(battle.round, field)}，沒有再加`
          : `第 ${battle.round} 輪${kindZh}分已經是 0。要改前面幾輪，按比分`,
    };
  }
  return Math.abs(value - cur) < Math.abs(delta)
    ? { field, value, warnZh: `第 ${battle.round} 輪${kindZh}分最多 ${roundVpCap(battle.round, field)}，只加了 ${value - cur}` }
    : { field, value };
}

/**
 * 計分頁要換人時，這一方這一輪主要和次要都還是 0，很可能是忘了記，該問一聲。
 * canScorePrimary：這張主要任務這一輪有沒有得分條件；本來就拿不到分的回合不問。
 */
export function shouldConfirmZeroScore(battle: ActiveBattleState, canScorePrimary: boolean): boolean {
  if (!canScorePrimary || (battle.round === 1 && isRound1PrimaryLocked(battle))) return false;
  const side = battle.activeTurn === 'mine' ? 'mine' : 'opponent';
  const row = battle.roundScores.find((r) => r.round === battle.round);
  return !row?.[scoreFieldFor(side, 'primary')] && !row?.[scoreFieldFor(side, 'secondary')];
}
