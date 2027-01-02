import type { ActiveBattleState, Stratagem } from '../types/schema.ts';
import { switchBattleViewingPlayer } from './battle-engine.ts';
import { getFactionConfig } from './faction-registry.ts';
import { getStratagemBlockZh, spentKey } from './reaction-bar.ts';

/** 誰用計謀：畫面上這一方，或另一方（共用手機時的防守方）。 */
export type StratagemUser = 'mine' | 'opponent';

/** 用另一位玩家的角度看同一場對戰；沒有對手資料時回傳 null。 */
export function viewAsOtherPlayer(battle: ActiveBattleState): ActiveBattleState | null {
  return battle.players ? switchBattleViewingPlayer(battle, (battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A') : null;
}

export function viewFor(battle: ActiveBattleState, by: StratagemUser): ActiveBattleState | null {
  return by === 'mine' ? battle : viewAsOtherPlayer(battle);
}

/** 「指揮重擲」等計謀一定要指定一個部隊：同一隊同階段只能受一個計謀影響（15.01），震懾中不能指定（01.07）。 */
function getTargetBlockZh(battle: ActiveBattleState, targetInstanceId?: string): string | undefined {
  const target = battle.liveUnits.find((u) => u.instanceId === targetInstanceId);
  if (target?.stratagemLockedThisPhase) return `「${target.nameZh}」這個階段已經用過別的計謀，同一隊不能再用`;
  if (target?.isBattleShocked) return `「${target.nameZh}」在震懾中，不能對它用計謀`;
  return undefined;
}

/** 這位玩家現在能不能用這個計謀；不能就回傳原因。 */
export function getCastBlockZh(
  battle: ActiveBattleState,
  strat: Stratagem,
  by: StratagemUser,
  targetInstanceId?: string
): string | undefined {
  const view = viewFor(battle, by);
  if (!view) return '沒有對手的資料';
  return (
    getStratagemBlockZh(view, getFactionConfig(view.factionId).baseline, strat) ??
    getTargetBlockZh(view, targetInstanceId)
  );
}

function payAndLog(cur: ActiveBattleState, strat: Stratagem, targetInstanceId?: string): ActiveBattleState {
  const nextCp = cur.myCp - strat.cp;
  const targetUnit = targetInstanceId ? cur.liveUnits.find((u) => u.instanceId === targetInstanceId) : undefined;
  const reason = `發動「${strat.nameZh ?? strat.nameEn}」${targetUnit ? ` → ${targetUnit.nameZh}` : ''}`;
  const timestamp = new Date().toLocaleTimeString('zh-TW', { hour12: false });
  return {
    ...cur,
    myCp: nextCp,
    ...(strat.oncePerBattle ? { spentStratagems: [...(cur.spentStratagems ?? []), spentKey(cur, strat)] } : {}),
    liveUnits: cur.liveUnits.map((u) =>
      u.instanceId === targetInstanceId ? { ...u, stratagemLockedThisPhase: true } : u
    ),
    cpLedger: [
      {
        id: `cp-${Date.now()}`,
        timestamp,
        round: cur.round,
        phase: cur.phase,
        delta: -strat.cp,
        reason,
        balanceAfter: nextCp,
      },
      ...cur.cpLedger,
    ],
    logs: [
      {
        id: `log-st-${Date.now()}`,
        timestamp,
        round: cur.round,
        turn: cur.activeTurn,
        phase: cur.phase,
        message: `${reason} (-${strat.cp} CP)`,
        by: cur.viewingPlayer ?? 'A',
      },
      ...cur.logs.slice(0, 49),
    ],
  };
}

/** 扣指揮點、鎖住目標、寫紀錄。先用 getCastBlockZh 檢查過才能呼叫。 */
export function applyStratagem(
  battle: ActiveBattleState,
  strat: Stratagem,
  by: StratagemUser,
  targetInstanceId?: string
): ActiveBattleState {
  if (by === 'opponent') {
    const view = viewAsOtherPlayer(battle);
    if (!view) return battle;
    // 換到對方那邊扣，再換回來：畫面和使用模式都不變
    const back = viewAsOtherPlayer(payAndLog(view, strat, targetInstanceId));
    return back ? { ...back, dualViewMode: battle.dualViewMode } : battle;
  }
  const paid = payAndLog(battle, strat, targetInstanceId);
  const analytics = battle.analytics ?? {
    roundsPlayed: battle.round,
    cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    observerCasualties: [],
    finalMyCp: paid.myCp,
  };
  return {
    ...paid,
    analytics: {
      ...analytics,
      roundsPlayed: Math.max(analytics.roundsPlayed, battle.round),
      cpSpentByRound: {
        ...analytics.cpSpentByRound,
        [battle.round]: (analytics.cpSpentByRound[battle.round] ?? 0) + strat.cp,
      },
      finalMyCp: paid.myCp,
    },
  };
}
