import type { ActiveBattleState, LiveUnitState } from '../../types/schema.ts';
import { applyWoundDelta } from '../../core/battle-engine.ts';

/**
 * Computes total remaining wounds across all surviving models in a LiveUnitState.
 */
export function getUnitTotalCurrentWounds(u: LiveUnitState): number {
  if (u.deploymentStatus === 'destroyed' || u.currentModels <= 0) return 0;
  return (u.currentModels - 1) * u.woundsPerModel + u.currentModelWounds;
}

/**
 * Returns surviving on-board Necrons units that are currently below their starting strength
 * (missing at least 1 wound or 1 model) and therefore eligible to activate Reanimation Protocols
 * at the end of the Necrons Command phase.
 */
export function getDamagedBoardUnits(battle: ActiveBattleState): LiveUnitState[] {
  return battle.liveUnits.filter((u) => {
    if (u.deploymentStatus !== 'board') return false;
    if (u.currentModels <= 0) return false;
    return getUnitTotalCurrentWounds(u) < u.totalMaxWounds;
  });
}

/**
 * Applies Reanimation Protocols healing (+1 / +2 / +3 or rolled D3) to a single surviving Necrons unit.
 * Uses `applyWoundDelta` which heals wounded models first and resurrects destroyed models cleanly
 * up to `totalMaxWounds`, and appends a clear Battle Log entry.
 */
export function applyReanimationHealing(
  battle: ActiveBattleState,
  instanceId: string,
  amount: number,
  isRolledD3 = false
): {
  ok: boolean;
  nextBattle: ActiveBattleState;
  healedWounds: number;
  resurrectedModels: number;
  rolledValue: number;
  unitNameZh?: string;
  error?: string;
} {
  const target = battle.liveUnits.find((u) => u.instanceId === instanceId);
  if (!target) {
    return {
      ok: false,
      nextBattle: battle,
      healedWounds: 0,
      resurrectedModels: 0,
      rolledValue: amount,
      error: '找不到對應的復生目標單位',
    };
  }
  if (target.deploymentStatus !== 'board' || target.currentModels <= 0) {
    return {
      ok: false,
      nextBattle: battle,
      healedWounds: 0,
      resurrectedModels: 0,
      rolledValue: amount,
      error: '已全滅或未上場的單位無法觸發復生協議！',
    };
  }

  const beforeWounds = getUnitTotalCurrentWounds(target);
  if (beforeWounds >= target.totalMaxWounds) {
    return {
      ok: false,
      nextBattle: battle,
      healedWounds: 0,
      resurrectedModels: 0,
      rolledValue: amount,
      error: `${target.nameZh} 目前已滿員滿血`,
    };
  }

  const updatedUnit = applyWoundDelta(target, Math.max(1, amount));
  const afterWounds = getUnitTotalCurrentWounds(updatedUnit);
  const healedWounds = Math.max(0, afterWounds - beforeWounds);
  const resurrectedModels = Math.max(0, updatedUnit.currentModels - target.currentModels);

  const rollTag = isRolledD3 ? `擲 D3 = ${amount} → ` : `+${amount} → `;
  const resTag = resurrectedModels > 0 ? `（復活 ${resurrectedModels} 名模型！）` : '';

  const nextUnits = battle.liveUnits.map((u) => (u.instanceId === instanceId ? updatedUnit : u));

  return {
    ok: true,
    healedWounds,
    resurrectedModels,
    rolledValue: amount,
    unitNameZh: target.nameZh,
    nextBattle: {
      ...battle,
      liveUnits: nextUnits,
      logs: [
        {
          id: `log-nec-reanim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          message: `⚡ 復生協議：${target.nameZh} ${rollTag}回復 ${healedWounds} 點血量${resTag}（現況 ${updatedUnit.currentModels}/${updatedUnit.maxModels} 模型）`,
        },
        ...battle.logs,
      ],
    },
  };
}
