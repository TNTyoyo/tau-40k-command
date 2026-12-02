import type {
  ActiveBattleState,
  BlessingsOfKhorneState,
  KhorneBlessingId,
} from '../../types/schema.ts';

export interface KhorneBlessingDef {
  id: KhorneBlessingId;
  nameZh: string;
  nameEn: string;
  requirementZh: string;
  requirementEn: string;
  effectZh: string;
  effectEn: string;
  /** Minimum value for a Double (2 matching dice) that unlocks this Blessing */
  minDouble: number;
  /** Optional minimum value for a Triple (3 matching dice) that also unlocks this Blessing */
  minTriple?: number;
}

/**
 * All 6 official 11th Edition Warhammer 40,000 Blessings of Khorne (Faction Pack: World Eaters).
 */
export const KHORNE_BLESSINGS: KhorneBlessingDef[] = [
  {
    id: 'unbridled-bloodlust',
    nameZh: '狂野嗜血',
    nameEn: 'Unbridled Bloodlust',
    requirementZh: '任意對子 (Double 1+)',
    requirementEn: 'Any Double',
    effectZh: '本軍單位進行衝鋒擲骰時 +1（+1 to Charge rolls）。',
    effectEn: 'Add 1 to Charge rolls made for units from your army.',
    minDouble: 1,
  },
  {
    id: 'rage-fuelled-invigoration',
    nameZh: '怒火鼓舞',
    nameEn: 'Rage-Fuelled Invigoration',
    requirementZh: '2+ 對子 (Double 2+)',
    requirementEn: 'Double 2+',
    effectZh: '近戰聚攏（Pile-in）與重整（Consolidation）距離增至 6"！',
    effectEn: 'Units can make Pile-in and Consolidation moves up to 6".',
    minDouble: 2,
  },
  {
    id: 'total-carnage',
    nameZh: '徹底屠戮',
    nameEn: 'Total Carnage',
    requirementZh: '3+ 對子 (Double 3+)',
    requirementEn: 'Double 3+',
    effectZh: '近戰階段尚未攻擊就被殲滅的模型：擲 D6，4+ 死前反擊！',
    effectEn: 'Fight phase: models destroyed before fighting roll D6; on 4+ fight on death.',
    minDouble: 3,
  },
  {
    id: 'martial-excellence',
    nameZh: '武藝超群',
    nameEn: 'Martial Excellence',
    requirementZh: '4+ 對子 或 任意三條',
    requirementEn: 'Double 4+ or Any Triple',
    effectZh: '本軍所有近戰武器獲得 [連擊 1] ([SUSTAINED HITS 1])！',
    effectEn: 'Melee weapons equipped by models in your army gain [SUSTAINED HITS 1].',
    minDouble: 4,
    minTriple: 1,
  },
  {
    id: 'warp-blades',
    nameZh: '亞空間之刃',
    nameEn: 'Warp Blades',
    requirementZh: '5+ 對子 或 2+ 三條',
    requirementEn: 'Double 5+ or Triple 2+',
    effectZh: '本軍所有近戰武器獲得 [致命命中] ([LETHAL HITS])！',
    effectEn: 'Melee weapons equipped by models in your army gain [LETHAL HITS].',
    minDouble: 5,
    minTriple: 2,
  },
  {
    id: 'decapitating-strikes',
    nameZh: '斬首打擊',
    nameEn: 'Decapitating Strikes',
    requirementZh: '雙 6 或 3+ 三條',
    requirementEn: 'Double 6 or Triple 3+',
    effectZh: '近戰武器攻擊「步兵 (INFANTRY)」目標時獲得 [毀滅創傷] ([DEVASTATING WOUNDS])！',
    effectEn: 'Melee weapons gain [DEVASTATING WOUNDS] against INFANTRY targets.',
    minDouble: 6,
    minTriple: 3,
  },
];

export const KHORNE_BLESSING_MAP: Record<KhorneBlessingId, KhorneBlessingDef> =
  Object.fromEntries(KHORNE_BLESSINGS.map((b) => [b.id, b])) as Record<
    KhorneBlessingId,
    KhorneBlessingDef
  >;

export const MAX_ACTIVE_BLESSINGS = 2;

export function createInitialBlessingsOfKhorneState(round = 1): BlessingsOfKhorneState {
  return {
    bloodshedPoints: 0,
    rolledDice: [],
    usedDiceIndices: [],
    activeBlessings: [],
    angronRebornTriggered: false,
    rolledRound: round,
  };
}

/**
 * Finds the lowest-cost unused dice indices in `rolledDice` that satisfy a Blessing's
 * Double or Triple requirement (preferring the lowest valid Double first so high dice
 * stay free for tougher Blessings, then falling back to the lowest valid Triple).
 */
export function findDiceSubsetForBlessing(
  rolledDice: number[],
  usedDiceIndices: number[],
  blessingId: KhorneBlessingId
): number[] | null {
  const def = KHORNE_BLESSING_MAP[blessingId];
  if (!def) return null;

  const usedSet = new Set(usedDiceIndices);
  const byValue = new Map<number, number[]>();
  for (let i = 0; i < rolledDice.length; i++) {
    if (usedSet.has(i)) continue;
    const val = rolledDice[i];
    const bucket = byValue.get(val) ?? [];
    bucket.push(i);
    byValue.set(val, bucket);
  }

  // 1. Prefer cheapest valid Double (2 dice) over burning 3 dice
  for (let val = def.minDouble; val <= 6; val++) {
    const indices = byValue.get(val);
    if (indices && indices.length >= 2) {
      return indices.slice(0, 2);
    }
  }

  // 2. Fall back to cheapest valid Triple (3 dice) if allowed
  if (def.minTriple !== undefined) {
    for (let val = def.minTriple; val <= 6; val++) {
      const indices = byValue.get(val);
      if (indices && indices.length >= 3) {
        return indices.slice(0, 3);
      }
    }
  }

  return null;
}

/**
 * Checks whether the unused dice contain Triple 6 (used by Angron's Reborn in Blood).
 */
export function findTripleSixIndices(
  rolledDice: number[],
  usedDiceIndices: number[]
): number[] | null {
  const usedSet = new Set(usedDiceIndices);
  const sixIndices: number[] = [];
  for (let i = 0; i < rolledDice.length; i++) {
    if (!usedSet.has(i) && rolledDice[i] === 6) {
      sixIndices.push(i);
    }
  }
  return sixIndices.length >= 3 ? sixIndices.slice(0, 3) : null;
}

/**
 * Evaluates which Blessings are currently legal to activate with remaining unused dice.
 */
export function getAvailableBlessingIds(
  state: BlessingsOfKhorneState
): KhorneBlessingId[] {
  if (state.angronRebornTriggered) return [];
  if (state.activeBlessings.length >= MAX_ACTIVE_BLESSINGS) return [];

  return KHORNE_BLESSINGS.filter(
    (b) =>
      !state.activeBlessings.includes(b.id) &&
      findDiceSubsetForBlessing(state.rolledDice, state.usedDiceIndices, b.id) !== null
  ).map((b) => b.id);
}

/**
 * Adjusts 11th Edition Icon of Khorne Bloodshed points (+1 per unit killed by an Icon unit,
 * clamped to 0..12).
 */
export function adjustBloodshedPoints(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  const nextPts = Math.max(0, Math.min(12, cur.bloodshedPoints + delta));
  if (nextPts === cur.bloodshedPoints) return battle;

  const logMsg =
    delta > 0
      ? `🩸 恐虐聖像（流血點數 +${delta}）：目前累積 ${nextPts} 點（下輪賜福多擲 +${nextPts} D6）`
      : `🩸 調整流血點數（${delta}）：目前剩餘 ${nextPts} 點`;

  return {
    ...battle,
    blessingsOfKhorne: {
      ...cur,
      bloodshedPoints: nextPts,
    },
    logs: [
      {
        id: `log-we-bloodshed-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: logMsg,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Computes total Blessings dice count for the current battlefield state:
 * 8 base + Bloodshed points + 1 if Khorne Lord of Skulls is on the board.
 */
export function getBlessingsDiceCount(battle: ActiveBattleState): {
  baseDice: number;
  bloodshedBonus: number;
  lordOfSkullsBonus: number;
  totalDice: number;
} {
  const cur = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  const hasLordOfSkulls = battle.liveUnits.some(
    (u) => u.unitId === 'we-khorne-lord-of-skulls' && u.deploymentStatus === 'board'
  );
  const baseDice = 8;
  const bloodshedBonus = cur.bloodshedPoints;
  const lordOfSkullsBonus = hasLordOfSkulls ? 1 : 0;
  return {
    baseDice,
    bloodshedBonus,
    lordOfSkullsBonus,
    totalDice: baseDice + bloodshedBonus + lordOfSkullsBonus,
  };
}

/**
 * Rolls 8D6 (+ Bloodshed points + optional Lord of Skulls bonus) for Blessings of Khorne,
 * resets Bloodshed points to 0 per 11E rule, and clears prior activations for the round.
 * Optional `forcedDice` supports deterministic unit testing.
 */
export function rollBlessingsOfKhorne(
  battle: ActiveBattleState,
  forcedDice?: number[]
): { nextBattle: ActiveBattleState; rolledDice: number[]; consumedBloodshed: number } {
  const cur = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  const { bloodshedBonus, lordOfSkullsBonus, totalDice } = getBlessingsDiceCount(battle);

  const rawDice =
    forcedDice && forcedDice.length > 0
      ? forcedDice.map((d) => Math.max(1, Math.min(6, Math.round(d))))
      : Array.from({ length: totalDice }, () => Math.floor(Math.random() * 6) + 1);

  const sortedDice = [...rawDice].sort((a, b) => b - a);
  const bonusParts: string[] = [];
  if (bloodshedBonus > 0) bonusParts.push(`流血點 +${bloodshedBonus}`);
  if (lordOfSkullsBonus > 0) bonusParts.push(`血顱領主 +${lordOfSkullsBonus}`);
  const bonusStr = bonusParts.length > 0 ? `（含 ${bonusParts.join('、')}）` : '';

  const nextState: BlessingsOfKhorneState = {
    bloodshedPoints: 0,
    rolledDice: sortedDice,
    usedDiceIndices: [],
    activeBlessings: [],
    angronRebornTriggered: false,
    rolledRound: battle.round,
  };

  return {
    rolledDice: sortedDice,
    consumedBloodshed: bloodshedBonus,
    nextBattle: {
      ...battle,
      blessingsOfKhorne: nextState,
      logs: [
        {
          id: `log-we-roll-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🎲 恐虐賜福擲出 ${sortedDice.length}D6${bonusStr}：[${sortedDice.join(', ')}]`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Activates a Blessing of Khorne (up to 2 per battle round).
 * - If `rolledDice` is non-empty and `manualOverride` is false, consumes the lowest-cost legal subset.
 * - If `manualOverride` is true (or `rolledDice` is empty for physical tabletop dice), allows toggling directly.
 */
export function activateBlessingOfKhorne(
  battle: ActiveBattleState,
  blessingId: KhorneBlessingId,
  manualOverride = false
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  const def = KHORNE_BLESSING_MAP[blessingId];
  if (!def) {
    return { ok: false, reason: '找不到指定賜福項目', nextBattle: battle };
  }
  if (cur.angronRebornTriggered) {
    return {
      ok: false,
      reason: '本輪已發動安格朗「血中重生 (Triple 6)」，無法再啟動其他賜福！',
      nextBattle: battle,
    };
  }
  if (cur.activeBlessings.includes(blessingId)) {
    return { ok: false, reason: '該賜福本輪已啟動', nextBattle: battle };
  }
  if (cur.activeBlessings.length >= MAX_ACTIVE_BLESSINGS) {
    return {
      ok: false,
      reason: `每戰輪最多啟動 ${MAX_ACTIVE_BLESSINGS} 項恐虐賜福`,
      nextBattle: battle,
    };
  }

  let nextUsedIndices = cur.usedDiceIndices;
  let consumedLabel = '實體骰手動啟用';

  if (!manualOverride && cur.rolledDice.length > 0) {
    const subset = findDiceSubsetForBlessing(cur.rolledDice, cur.usedDiceIndices, blessingId);
    if (!subset) {
      return {
        ok: false,
        reason: `剩餘賜福骰不足以滿足「${def.nameZh}」（需 ${def.requirementZh}）`,
        nextBattle: battle,
      };
    }
    nextUsedIndices = [...cur.usedDiceIndices, ...subset];
    consumedLabel = `消耗骰面 [${subset.map((idx) => cur.rolledDice[idx]).join(', ')}]`;
  }

  const nextActive = [...cur.activeBlessings, blessingId];

  return {
    ok: true,
    nextBattle: {
      ...battle,
      blessingsOfKhorne: {
        ...cur,
        usedDiceIndices: nextUsedIndices,
        activeBlessings: nextActive,
        rolledRound: battle.round,
      },
      logs: [
        {
          id: `log-we-bless-${Date.now()}-${blessingId}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🔥 啟動恐虐賜福（${nextActive.length}/${MAX_ACTIVE_BLESSINGS}）：【${def.nameZh} (${def.nameEn})】— ${consumedLabel}`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Triggers Angron's 11E Reborn in Blood (Triple 6 -> revives Angron via Deep Strike with 8W,
 * replacing all Blessings for this battle round).
 */
export function triggerAngronRebornInBlood(
  battle: ActiveBattleState,
  manualOverride = false
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.blessingsOfKhorne ?? createInitialBlessingsOfKhorneState(battle.round);
  if (cur.activeBlessings.length > 0) {
    return {
      ok: false,
      reason: '本輪已啟動其他賜福，無法改為發動安格朗「血中重生」',
      nextBattle: battle,
    };
  }
  let nextUsed = cur.usedDiceIndices;
  if (!manualOverride && cur.rolledDice.length > 0) {
    const tripleSix = findTripleSixIndices(cur.rolledDice, cur.usedDiceIndices);
    if (!tripleSix) {
      return {
        ok: false,
        reason: '需要三個 6（Triple 6）才能觸發安格朗血中重生！',
        nextBattle: battle,
      };
    }
    nextUsed = [...cur.usedDiceIndices, ...tripleSix];
  }

  // Revive destroyed Angron into Deep Strike with 8 wounds if present
  const nextUnits = battle.liveUnits.map((u) => {
    if (u.unitId === 'we-angron' && u.deploymentStatus === 'destroyed') {
      return {
        ...u,
        deploymentStatus: 'deep-strike' as const,
        currentModels: 1,
        currentModelWounds: Math.min(8, u.woundsPerModel),
      };
    }
    return u;
  });

  return {
    ok: true,
    nextBattle: {
      ...battle,
      liveUnits: nextUnits,
      blessingsOfKhorne: {
        ...cur,
        usedDiceIndices: nextUsed,
        activeBlessings: [],
        angronRebornTriggered: true,
        rolledRound: battle.round,
      },
      logs: [
        {
          id: `log-we-angron-reborn-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🩸 血中重生 (Reborn in Blood · Triple 6)：放棄本輪賜福，安格朗以 8W 進入深打預備回歸戰場！`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Resets rolled dice and active Blessings when entering a new Battle Round,
 * while PRESERVING accumulated Bloodshed points so they fuel the new round's roll!
 */
export function resetBlessingsForNewRound(
  state: BlessingsOfKhorneState | undefined,
  nextRound: number
): BlessingsOfKhorneState {
  const base = state ?? createInitialBlessingsOfKhorneState(nextRound);
  return {
    bloodshedPoints: base.bloodshedPoints,
    rolledDice: [],
    usedDiceIndices: [],
    activeBlessings: [],
    angronRebornTriggered: false,
    rolledRound: nextRound,
  };
}
