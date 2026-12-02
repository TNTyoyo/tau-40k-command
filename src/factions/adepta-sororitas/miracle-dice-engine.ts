import type {
  ActiveBattleState,
  MiracleDieEntry,
  MiracleDiceState,
} from '../../types/schema.ts';

export function createInitialMiracleDiceState(): MiracleDiceState {
  return {
    pool: [],
    totalGained: 0,
    totalSpent: 0,
  };
}

/**
 * Adds a Miracle die (1..6) into the Adepta Sororitas Miracle Dice pool (sorted high -> low
 * for instant tabletop readability) and appends a Battle Log entry.
 */
export function addMiracleDie(
  battle: ActiveBattleState,
  value: 1 | 2 | 3 | 4 | 5 | 6,
  sourceNote = '手動入池'
): ActiveBattleState {
  const cur = battle.miracleDice ?? createInitialMiracleDiceState();
  const entry: MiracleDieEntry = {
    id: `md-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    value,
    addedRound: battle.round,
  };
  const nextPool = [...cur.pool, entry].sort((a, b) => b.value - a.value);

  return {
    ...battle,
    miracleDice: {
      pool: nextPool,
      totalGained: cur.totalGained + 1,
      totalSpent: cur.totalSpent,
    },
    logs: [
      {
        id: `log-as-md-add-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        message: `✨ 獲得奇蹟骰【${value}】（${sourceNote}；現有池中 ${nextPool.length} 顆）`,
      },
      ...battle.logs,
    ],
  };
}

/**
 * Rolls 1D6 (1..6) and adds the resulting Miracle die into the pool.
 */
export function rollAndAddMiracleDie(
  battle: ActiveBattleState,
  rolledOverride?: 1 | 2 | 3 | 4 | 5 | 6
): { rolled: 1 | 2 | 3 | 4 | 5 | 6; nextBattle: ActiveBattleState } {
  const rolled = (rolledOverride ?? (Math.floor(Math.random() * 6) + 1)) as
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6;
  return {
    rolled,
    nextBattle: addMiracleDie(battle, rolled, '🎲 擲 1D6 入池'),
  };
}

/**
 * Spends/consumes a specific Miracle die from the pool to perform an Act of Faith
 * and writes a timestamped Battle Log entry.
 */
export function spendMiracleDie(
  battle: ActiveBattleState,
  dieId: string
): { ok: boolean; spentValue?: number; nextBattle: ActiveBattleState; error?: string } {
  const cur = battle.miracleDice ?? createInitialMiracleDiceState();
  const target = cur.pool.find((d) => d.id === dieId);
  if (!target) {
    return { ok: false, nextBattle: battle, error: '找不到指定的奇蹟骰' };
  }
  const nextPool = cur.pool.filter((d) => d.id !== dieId);

  return {
    ok: true,
    spentValue: target.value,
    nextBattle: {
      ...battle,
      miracleDice: {
        pool: nextPool,
        totalGained: cur.totalGained,
        totalSpent: cur.totalSpent + 1,
      },
      logs: [
        {
          id: `log-as-md-spend-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          message: `🔥 消耗奇蹟骰【${target.value}】發動信仰奇蹟 (Acts of Faith)！（剩餘 ${nextPool.length} 顆）`,
        },
        ...battle.logs,
      ],
    },
  };
}
