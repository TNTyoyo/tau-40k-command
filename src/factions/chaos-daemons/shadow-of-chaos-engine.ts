import type { ActiveBattleState, ShadowOfChaosState } from '../../types/schema.ts';

export type ShadowZoneId = 'no-mans-land' | 'opponent-deployment';

export function createInitialShadowOfChaosState(): ShadowOfChaosState {
  return {
    noMansLandActive: false,
    opponentDeploymentActive: false,
    myFluxTokens: 3,
    oppFluxTokens: 0,
  };
}

/**
 * Toggles No Man's Land or Opponent Deployment Zone Shadow of Chaos status and appends a battle log.
 * (Your own deployment zone is always passively within The Shadow of Chaos.)
 */
export function toggleShadowZone(
  battle: ActiveBattleState,
  zone: ShadowZoneId
): ActiveBattleState {
  const cur = battle.shadowOfChaos ?? createInitialShadowOfChaosState();
  const next: ShadowOfChaosState =
    zone === 'no-mans-land'
      ? { ...cur, noMansLandActive: !cur.noMansLandActive }
      : { ...cur, opponentDeploymentActive: !cur.opponentDeploymentActive };

  const activeNow =
    zone === 'no-mans-land' ? next.noMansLandActive : next.opponentDeploymentActive;
  const zoneLabel =
    zone === 'no-mans-land'
      ? '無主之地 (No Man’s Land)'
      : '敵方部署區 (Opponent Deployment)';

  return {
    ...battle,
    shadowOfChaos: next,
    logs: [
      {
        id: `log-cd-shadow-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `🌑 混沌之影 (The Shadow of Chaos)：${zoneLabel} 已切換為【${
          activeNow ? '開啟 ON（掌控 ≥ 半數據點）' : '關閉 OFF'
        }】`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Adjusts Scintillating Legion Flux tokens (player or opponent pool).
 */
export function adjustFluxTokens(
  battle: ActiveBattleState,
  side: 'mine' | 'opponent',
  delta: number
): ActiveBattleState {
  const cur = battle.shadowOfChaos ?? createInitialShadowOfChaosState();
  const nextVal = Math.max(0, (side === 'mine' ? cur.myFluxTokens : cur.oppFluxTokens) + delta);
  const next: ShadowOfChaosState =
    side === 'mine' ? { ...cur, myFluxTokens: nextVal } : { ...cur, oppFluxTokens: nextVal };

  return {
    ...battle,
    shadowOfChaos: next,
    logs: [
      {
        id: `log-cd-flux-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `✨ 幻變軍團流變標記 (Flux)：${
          side === 'mine' ? '我方' : '敵方'
        }標記調整為 ${nextVal} 枚`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}
