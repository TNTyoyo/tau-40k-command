import type {
  ActiveBattleState,
  ThrillSeekersState,
} from '../../types/schema.ts';

export interface CoteriePactTier {
  threshold: number;
  labelZh: string;
  effectZh: string;
}

/**
 * Official 11th Edition Coterie of the Conceited cumulative Pact Points tiers.
 */
export const COTERIE_PACT_TIERS: CoteriePactTier[] = [
  { threshold: 1, labelZh: '1+ 點', effectZh: '全軍所有攻擊重擲命中 1！' },
  { threshold: 3, labelZh: '3+ 點', effectZh: '全軍所有攻擊重擲致傷 1！' },
  { threshold: 5, labelZh: '5+ 點', effectZh: '全軍近戰武器獲 [致命命中] ＋ [連擊 1]！' },
  { threshold: 7, labelZh: '7+ 點', effectZh: '全軍所有攻擊未修正 5+ 即暴擊命中！' },
];

export function createInitialThrillSeekersState(): ThrillSeekersState {
  return {
    targetedEnemiesThisPhase: [],
    coteriePledge: 0,
    coterieDestroyedThisRound: 0,
    coteriePactPoints: 0,
  };
}

/**
 * Records an enemy unit name already attacked or charged by an Emperor's Children unit this phase
 * (to guard against violating Thrill Seekers restriction #2).
 */
export function addTargetedEnemyThisPhase(
  battle: ActiveBattleState,
  enemyLabel: string
): ActiveBattleState {
  const clean = enemyLabel.trim();
  if (!clean) return battle;
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  if (cur.targetedEnemiesThisPhase.includes(clean)) return battle;
  return {
    ...battle,
    thrillSeekers: {
      ...cur,
      targetedEnemiesThisPhase: [...cur.targetedEnemiesThisPhase, clean],
    },
  };
}

export function removeTargetedEnemyThisPhase(
  battle: ActiveBattleState,
  enemyLabel: string
): ActiveBattleState {
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  return {
    ...battle,
    thrillSeekers: {
      ...cur,
      targetedEnemiesThisPhase: cur.targetedEnemiesThisPhase.filter((t) => t !== enemyLabel),
    },
  };
}

export function clearTargetedEnemiesThisPhase(
  state: ThrillSeekersState | undefined
): ThrillSeekersState | undefined {
  if (!state) return undefined;
  if (state.targetedEnemiesThisPhase.length === 0) return state;
  return {
    ...state,
    targetedEnemiesThisPhase: [],
  };
}

export function setCoteriePledge(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  const next = Math.max(0, Math.min(12, cur.coteriePledge + delta));
  if (next === cur.coteriePledge) return battle;
  return {
    ...battle,
    thrillSeekers: {
      ...cur,
      coteriePledge: next,
    },
  };
}

export function adjustCoterieDestroyed(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  const next = Math.max(0, Math.min(20, cur.coterieDestroyedThisRound + delta));
  if (next === cur.coterieDestroyedThisRound) return battle;
  return {
    ...battle,
    thrillSeekers: {
      ...cur,
      coterieDestroyedThisRound: next,
    },
  };
}

export function adjustCoteriePactPoints(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  const next = Math.max(0, Math.min(20, cur.coteriePactPoints + delta));
  if (next === cur.coteriePactPoints) return battle;
  return {
    ...battle,
    thrillSeekers: {
      ...cur,
      coteriePactPoints: next,
    },
  };
}

/**
 * Settles the Coterie of the Conceited Pledge at the end of a Battle Round:
 * - If destroyed >= pledge (and pledge > 0): grants +pledge Pact Points!
 * - Otherwise (pledge > 0 && destroyed < pledge): 0 Pact Points & Warlord suffers D3 mortal wounds!
 */
export function settleCoterieRound(
  battle: ActiveBattleState
): { met: boolean; gained: number; nextBattle: ActiveBattleState } {
  const cur = battle.thrillSeekers ?? createInitialThrillSeekersState();
  const met = cur.coteriePledge > 0 && cur.coterieDestroyedThisRound >= cur.coteriePledge;
  const gained = met ? cur.coteriePledge : 0;
  const nextPact = Math.min(20, cur.coteriePactPoints + gained);

  const msg =
    cur.coteriePledge <= 0
      ? `💜 R${battle.round} 傲慢秘會本輪未立誓（契約點維持 ${cur.coteriePactPoints} 點）`
      : met
      ? `💜 R${battle.round} 色孽誓約達成（殲敵 ${cur.coterieDestroyedThisRound} ≥ 誓約 ${cur.coteriePledge}）！獲得 +${gained} 契約點 → 累計 ${nextPact} 點！`
      : `💀 R${battle.round} 色孽誓約失敗（殲敵 ${cur.coterieDestroyedThisRound} < 誓約 ${cur.coteriePledge}）！未獲契約點，戰帥承受 D3 致命傷！`;

  return {
    met,
    gained,
    nextBattle: {
      ...battle,
      thrillSeekers: {
        ...cur,
        coteriePactPoints: nextPact,
        coteriePledge: 0,
        coterieDestroyedThisRound: 0,
        lastSettledRound: battle.round,
      },
      logs: [
        {
          id: `log-ec-cot-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: msg,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
