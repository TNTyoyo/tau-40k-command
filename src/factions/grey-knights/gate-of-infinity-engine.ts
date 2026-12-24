import type {
  ActiveBattleState,
  BattleSizeId,
  FactionBaselineData,
  GateOfInfinityState,
  LiveUnitState,
} from '../../types/schema.ts';

export function createInitialGateOfInfinityState(): GateOfInfinityState {
  return {
    inGateUnitIds: [],
    pickedUpCountThisRound: 0,
    lastPickupRound: 0,
    history: [],
  };
}

/**
 * Returns the 11E Gate of Infinity per-turn pickup limit based on Battle Size:
 * - Incursion (1,000 pts): up to 2 units
 * - Strike Force (2,000 pts): up to 3 units
 * - Onslaught (3,000 pts): up to 4 units
 * Plus +1 if any surviving unit (on board or in reserves) bears Tome of Forbidden Ways.
 */
export function getGateOfInfinityLimit(
  battleSize: BattleSizeId | undefined,
  battle?: ActiveBattleState
): { baseLimit: number; bonusFromTome: number; totalLimit: number; sizeLabelZh: string } {
  const effectiveSize: BattleSizeId =
    battleSize ??
    (battle?.players
      ? battle.players[battle.viewingPlayer ?? 'A'].battleSize
      : 'strike-force');

  let baseLimit = 3;
  let sizeLabelZh = '打擊部隊 2,000 分';
  if (effectiveSize === 'incursion' || effectiveSize === 'practice-500') {
    baseLimit = 2;
    sizeLabelZh = effectiveSize === 'practice-500' ? '500 分入門練習局' : '突襲規模 1,000 分';
  } else if (effectiveSize === 'onslaught') {
    baseLimit = 4;
    sizeLabelZh = '猛攻規模 3,000 分';
  }

  let bonusFromTome = 0;
  if (battle) {
    const activeSlot = battle.players ? battle.players[battle.viewingPlayer ?? 'A'] : undefined;
    const rosterUnits = activeSlot?.rosterSnapshot.units ?? [];
    const tomeInstanceIds = new Set(
      rosterUnits
        .filter((u) => u.enhancementId === 'gk-enh-tome-of-forbidden-ways')
        .map((u) => u.instanceId)
    );
    if (tomeInstanceIds.size > 0) {
      const aliveTome = battle.liveUnits.some(
        (lu) => tomeInstanceIds.has(lu.instanceId) && lu.deploymentStatus !== 'destroyed'
      );
      if (aliveTome) bonusFromTome = 1;
    }
  }

  return {
    baseLimit,
    bonusFromTome,
    totalLimit: baseLimit + bonusFromTome,
    sizeLabelZh,
  };
}

/**
 * Checks whether a live unit has the Gate of Infinity faction ability on its datasheet.
 */
export function unitHasGateOfInfinity(
  lu: LiveUnitState,
  faction: FactionBaselineData
): boolean {
  const ds = faction.units.find((u) => u.id === lu.unitId);
  if (!ds) return false;
  return ds.abilities.some((a) => a.nameEn.toLowerCase() === 'gate of infinity');
}

/**
 * Returns eligible on-board, non-destroyed units that have Gate of Infinity and are not embarked.
 */
export function getGatePickupEligibleUnits(
  battle: ActiveBattleState,
  faction: FactionBaselineData
): LiveUnitState[] {
  return battle.liveUnits.filter(
    (lu) =>
      lu.deploymentStatus === 'board' &&
      !lu.embarkedInInstanceId &&
      unitHasGateOfInfinity(lu, faction)
  );
}

/**
 * Picks up an eligible Grey Knights unit via Gate of Infinity into Strategic Reserves.
 * Syncs `liveUnits[].deploymentStatus = 'strategic-reserves'` and appends a battle log entry.
 */
export function pickupUnitViaGateOfInfinity(
  battle: ActiveBattleState,
  instanceId: string,
  faction: FactionBaselineData,
  battleSize?: BattleSizeId
): { ok: boolean; nextBattle: ActiveBattleState; error?: string } {
  const gate = battle.gateOfInfinity ?? createInitialGateOfInfinityState();
  const countThisRound = gate.lastPickupRound === battle.round ? gate.pickedUpCountThisRound : 0;
  const { totalLimit } = getGateOfInfinityLimit(battleSize, battle);

  const target = battle.liveUnits.find((lu) => lu.instanceId === instanceId);
  if (!target) {
    return { ok: false, nextBattle: battle, error: '找不到指定單位' };
  }
  if (target.deploymentStatus !== 'board') {
    return { ok: false, nextBattle: battle, error: '該單位目前不在戰場上' };
  }
  if (!unitHasGateOfInfinity(target, faction)) {
    return { ok: false, nextBattle: battle, error: '該單位不具備「無限之門 (Gate of Infinity)」能力' };
  }
  if (countThisRound >= totalLimit) {
    return {
      ok: false,
      nextBattle: battle,
      error: `本回合無限之門已達上限（${countThisRound}/${totalLimit} 隊）！`,
    };
  }

  const nextLiveUnits = battle.liveUnits.map((lu) =>
    lu.instanceId === instanceId
      ? {
          ...lu,
          deploymentStatus: 'strategic-reserves' as const,
        }
      : lu
  );

  const nextGate: GateOfInfinityState = {
    inGateUnitIds: Array.from(new Set([...gate.inGateUnitIds, instanceId])),
    pickedUpCountThisRound: countThisRound + 1,
    lastPickupRound: battle.round,
    history: [
      ...gate.history,
      {
        round: battle.round,
        action: 'pickup',
        unitNameZh: target.nameZh,
        instanceId,
      },
    ],
  };

  const logEntry = {
    id: `log-gate-pickup-${Date.now()}-${instanceId}`,
    round: battle.round,
    turn: battle.activeTurn,
    phase: battle.phase,
    timestamp: new Date().toISOString(),
    message: `🌀 無限之門收起：「${target.nameZh}」已進入戰略預備隊（R${battle.round} 第 ${countThisRound + 1}/${totalLimit} 隊），下個我方移動階段可空降！`,
  };

  return {
    ok: true,
    nextBattle: {
      ...battle,
      liveUnits: nextLiveUnits,
      gateOfInfinity: nextGate,
      logs: [logEntry, ...battle.logs],
    },
  };
}

/**
 * Deploys a unit from Gate of Infinity Strategic Reserves back onto the battlefield.
 */
export function deployUnitFromGateOfInfinity(
  battle: ActiveBattleState,
  instanceId: string
): { ok: boolean; nextBattle: ActiveBattleState; error?: string } {
  const gate = battle.gateOfInfinity ?? createInitialGateOfInfinityState();
  const target = battle.liveUnits.find((lu) => lu.instanceId === instanceId);
  if (!target) {
    return { ok: false, nextBattle: battle, error: '找不到指定單位' };
  }

  const nextLiveUnits = battle.liveUnits.map((lu) =>
    lu.instanceId === instanceId
      ? {
          ...lu,
          deploymentStatus: 'board' as const,
        }
      : lu
  );

  const nextGate: GateOfInfinityState = {
    ...gate,
    inGateUnitIds: gate.inGateUnitIds.filter((id) => id !== instanceId),
    history: [
      ...gate.history,
      {
        round: battle.round,
        action: 'deploy',
        unitNameZh: target.nameZh,
        instanceId,
      },
    ],
  };

  const logEntry = {
    id: `log-gate-deploy-${Date.now()}-${instanceId}`,
    round: battle.round,
    turn: battle.activeTurn,
    phase: battle.phase,
    timestamp: new Date().toISOString(),
    message: `✨ 無限之門降落：「${target.nameZh}」已於 R${battle.round} 增援步驟重返戰場！`,
  };

  return {
    ok: true,
    nextBattle: {
      ...battle,
      liveUnits: nextLiveUnits,
      gateOfInfinity: nextGate,
      logs: [logEntry, ...battle.logs],
    },
  };
}

/**
 * Resets current round pickup count if the user tapped by mistake.
 */
export function resetGateOfInfinityRoundCount(battle: ActiveBattleState): ActiveBattleState {
  const gate = battle.gateOfInfinity ?? createInitialGateOfInfinityState();
  return {
    ...battle,
    gateOfInfinity: {
      ...gate,
      pickedUpCountThisRound: 0,
      lastPickupRound: battle.round,
    },
  };
}
