import type { ActiveBattleState, PowerFromPainState } from '../../types/schema.ts';

/**
 * Computes starting Pain Tokens for Drukhari:
 * - Realspace Raiders (Alliance of Agony): +2 per pair present:
 *   (Archon + Kabalites), (Succubus/Lelith + Wyches), (Haemonculus + Wracks) -> up to +6!
 * - Other detachments start at 0 (gaining +1 at start of your Command phase).
 */
export function computeStartingPainTokens(
  selectedDetachmentIds: string[],
  unitIds: string[]
): number {
  if (!selectedDetachmentIds.includes('drukhari-realspace-raiders')) {
    return 0;
  }
  const set = new Set(unitIds);
  let pairs = 0;
  if ((set.has('dr-archon') || set.has('dr-lady-malys')) && set.has('dr-kabalite-warriors')) {
    pairs += 1;
  }
  if ((set.has('dr-succubus') || set.has('dr-lelith-hesperax')) && set.has('dr-wyches')) {
    pairs += 1;
  }
  if (set.has('dr-haemonculus') && set.has('dr-wracks')) {
    pairs += 1;
  }
  return pairs * 2;
}

export function createInitialPowerFromPainState(
  selectedDetachmentIds: string[] = [],
  unitIds: string[] = []
): PowerFromPainState {
  const starting = computeStartingPainTokens(selectedDetachmentIds, unitIds);
  return {
    painTokens: starting,
    empoweredUnitIds: [],
    totalGained: starting,
    totalSpent: 0,
  };
}

/**
 * Adjusts Pain Token pool (+1 on Command phase / enemy destroyed / enemy failed Battle-shock, or -1 spend).
 */
export function adjustPainTokens(
  battle: ActiveBattleState,
  delta: number,
  reasonZh?: string
): ActiveBattleState {
  const cur =
    battle.powerFromPain ??
    createInitialPowerFromPainState(
      battle.selectedDetachmentIds,
      battle.liveUnits.map((u) => u.unitId)
    );
  const nextTokens = Math.max(0, Math.min(30, cur.painTokens + delta));
  const actualDelta = nextTokens - cur.painTokens;
  if (actualDelta === 0) return battle;

  const msg =
    actualDelta > 0
      ? `🩸 痛苦之力（+${actualDelta} 痛苦標記${reasonZh ? `：${reasonZh}` : ''}）→ 池中現有 ${nextTokens} 枚`
      : `⚡ 消耗痛苦標記（${actualDelta}${reasonZh ? `：${reasonZh}` : ''}）→ 剩餘 ${nextTokens} 枚`;

  return {
    ...battle,
    powerFromPain: {
      ...cur,
      painTokens: nextTokens,
      totalGained: cur.totalGained + (actualDelta > 0 ? actualDelta : 0),
      totalSpent: cur.totalSpent + (actualDelta < 0 ? Math.abs(actualDelta) : 0),
    },
    logs: [
      {
        id: `log-dr-pain-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: msg,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Sets starting Pain Tokens directly (quick pre-game setup button).
 */
export function setStartingPainTokens(
  battle: ActiveBattleState,
  count: number
): ActiveBattleState {
  const clamped = Math.max(0, Math.min(20, Math.round(count)));
  const cur = battle.powerFromPain ?? createInitialPowerFromPainState();
  return {
    ...battle,
    powerFromPain: {
      ...cur,
      painTokens: clamped,
      totalGained: Math.max(cur.totalGained, clamped),
    },
    logs: [
      {
        id: `log-dr-pain-set-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `🩸 設定痛苦標記池為 ${clamped} 枚`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Empowers a friendly Drukhari unit for the current phase (costs 1 Pain token unless `freeOverride` is true,
 * e.g. Dark Vitality enhancement). Also removes Empowered flag if toggled off (refunding 1 token on undo-style toggle).
 */
export function toggleUnitEmpowered(
  battle: ActiveBattleState,
  instanceId: string,
  freeOverride = false
): { ok: boolean; empowered: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.powerFromPain ?? createInitialPowerFromPainState();
  const unit = battle.liveUnits.find((u) => u.instanceId === instanceId);
  if (!unit) {
    return { ok: false, empowered: false, reason: '找不到指定單位', nextBattle: battle };
  }

  const already = cur.empoweredUnitIds.includes(instanceId);
  if (already) {
    return {
      ok: true,
      empowered: false,
      nextBattle: {
        ...battle,
        powerFromPain: {
          ...cur,
          empoweredUnitIds: cur.empoweredUnitIds.filter((id) => id !== instanceId),
        },
        logs: [
          {
            id: `log-dr-unemp-${Date.now()}-${instanceId}`,
            timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
            round: battle.round,
            turn: battle.activeTurn,
            phase: battle.phase,
            message: `解除「${unit.nameZh}」本階段已賦能 (Empowered) 標記`,
          },
          ...battle.logs.slice(0, 49),
        ],
      },
    };
  }

  if (!freeOverride && cur.painTokens <= 0) {
    return {
      ok: false,
      empowered: false,
      reason: '痛苦標記不足！請先點「+1 獲得」補充標記，或為黑暗活力單位勾選免費賦能。',
      nextBattle: battle,
    };
  }

  const nextTokens = freeOverride ? cur.painTokens : cur.painTokens - 1;
  return {
    ok: true,
    empowered: true,
    nextBattle: {
      ...battle,
      powerFromPain: {
        ...cur,
        painTokens: nextTokens,
        empoweredUnitIds: [...cur.empoweredUnitIds, instanceId],
        totalSpent: cur.totalSpent + (freeOverride ? 0 : 1),
      },
      logs: [
        {
          id: `log-dr-emp-${Date.now()}-${instanceId}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `⚡ 痛苦賦能 (Empowered)：【${unit.nameZh}】啟動專屬 Pain 能力至本階段結束！（${
            freeOverride ? '黑暗活力免費' : `剩餘 ${nextTokens} 枚痛苦標記`
          }）`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Checks whether a given LiveUnit (or its attached Bodyguard/Leader) is currently Empowered this phase.
 */
export function isUnitEmpowered(
  battle: ActiveBattleState | null | undefined,
  instanceId: string
): boolean {
  if (!battle || battle.factionId !== 'drukhari') return false;
  const set = new Set(battle.powerFromPain?.empoweredUnitIds ?? []);
  if (set.has(instanceId)) return true;
  const unit = battle.liveUnits.find((u) => u.instanceId === instanceId);
  if (unit?.attachedToInstanceId && set.has(unit.attachedToInstanceId)) return true;
  return false;
}

/**
 * Clears all Empowered unit flags when transitioning to a new phase (11E: Empowered lasts until end of phase!).
 */
export function clearEmpoweredUnitsOnPhaseChange(
  state: PowerFromPainState | undefined
): PowerFromPainState | undefined {
  if (!state) return undefined;
  return {
    ...state,
    empoweredUnitIds: [],
  };
}
