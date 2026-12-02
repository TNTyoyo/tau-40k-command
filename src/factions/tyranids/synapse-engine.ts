import type { ActiveBattleState, TyranidsShadowState } from '../../types/schema.ts';

export function createInitialTyranidsShadowState(): TyranidsShadowState {
  return {
    shadowUsed: false,
    shadowUsedRound: 0,
    shadowUsedTurn: undefined,
  };
}

/**
 * Counts surviving on-board SYNAPSE units in a Tyranids battle state.
 */
export function countBoardSynapseUnits(
  battle: ActiveBattleState,
  synapseUnitIds: Set<string>
): number {
  return battle.liveUnits.filter(
    (lu) => lu.deploymentStatus === 'board' && synapseUnitIds.has(lu.unitId)
  ).length;
}

/**
 * Activates Tyranids' once-per-battle "Shadow in the Warp (亞空間陰影)" in either player's Command phase.
 */
export function unleashShadowInTheWarp(
  battle: ActiveBattleState,
  hasNeurotyrantOnBoard: boolean
): { ok: boolean; nextBattle: ActiveBattleState; error?: string } {
  const cur = battle.tyranidsShadow ?? createInitialTyranidsShadowState();
  if (cur.shadowUsed) {
    return {
      ok: false,
      nextBattle: battle,
      error: `亞空間陰影已於第 ${cur.shadowUsedRound} 回合釋放（每場限 1 次）！`,
    };
  }

  const neuroNote = hasNeurotyrantOnBoard
    ? '（神經暴君在場：全場敵軍額外再 -1！突觸 6" 內敵軍合計 -2！）'
    : '（突觸 6" 內敵軍 -1！）';

  const nextState: TyranidsShadowState = {
    shadowUsed: true,
    shadowUsedRound: battle.round,
    shadowUsedTurn: battle.activeTurn,
  };

  return {
    ok: true,
    nextBattle: {
      ...battle,
      tyranidsShadow: nextState,
      logs: [
        {
          id: `log-tyr-shadow-${Date.now()}`,
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          timestamp: new Date().toISOString(),
          message: `🧠 亞空間陰影釋放！R${battle.round}（${battle.activeTurn === 'mine' ? '我方' : '對手'}回合）全場所有敵方單位立即進行戰鬥震懾測試 ${neuroNote}`,
        },
        ...battle.logs,
      ],
    },
  };
}

/**
 * Resets Shadow in the Warp if the player tapped by mistake.
 */
export function resetShadowInTheWarp(battle: ActiveBattleState): ActiveBattleState {
  return {
    ...battle,
    tyranidsShadow: createInitialTyranidsShadowState(),
  };
}
