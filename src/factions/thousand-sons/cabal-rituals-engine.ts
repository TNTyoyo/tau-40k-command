import type {
  ActiveBattleState,
  CabalRitualsState,
  PendingRitualRoll,
  TsRitualId,
} from '../../types/schema.ts';

export interface TsRitualDef {
  id: TsRitualId;
  nameZh: string;
  nameEn: string;
  normalWc: number;
  enhancedWc: number;
  normalEffectZh: string;
  normalEffectEn: string;
  enhancedEffectZh: string;
  enhancedEffectEn: string;
}

/**
 * All 4 official 11th Edition Warhammer 40,000 Cabal of Sorcerers Rituals
 * (Faction Pack: Thousand Sons — NO 10th Edition Cabal Points pool!).
 * Cast at the start of your Shooting phase via Psychic Test (2D6 + optional 3rd D6 Channel the Warp).
 */
export const TS_RITUALS: TsRitualDef[] = [
  {
    id: 'destinys-ruin',
    nameZh: '命運破滅',
    nameEn: "Destiny's Ruin",
    normalWc: 5,
    enhancedWc: 10,
    normalEffectZh: '24" 內可見敵軍單位：本階段對其攻擊可重擲命中擲骰 1！',
    normalEffectEn: 'Select 1 visible enemy within 24": re-roll Hit rolls of 1 against it this phase.',
    enhancedEffectZh: '強化（10+）：本階段對該敵軍攻擊改為「全部重擲命中（Full Hit re-rolls）」！',
    enhancedEffectEn: 'Enhanced (10+): Re-roll all Hit rolls against that enemy unit this phase.',
  },
  {
    id: 'temporal-surge',
    nameZh: '時間湧動',
    nameEn: 'Temporal Surge',
    normalWc: 6,
    enhancedWc: 10,
    normalEffectZh: '24" 內未接戰千子友軍：立刻額外常規移動 D6"（本回合不可衝鋒）！',
    normalEffectEn: 'Select 1 friendly TS unit within 24" (not in Engagement): Normal move D6" (no charge).',
    enhancedEffectZh: '強化（10+）：移動距離直接固定為 6"（Flat 6"，本回合不可衝鋒）！',
    enhancedEffectEn: 'Enhanced (10+): Move flat 6" instead of D6" (cannot declare a charge this turn).',
  },
  {
    id: 'doombolt',
    nameZh: '末日閃電',
    nameEn: 'Doombolt',
    normalWc: 7,
    enhancedWc: 11,
    normalEffectZh: '24" 內可見敵軍單位：立刻承受 D3 點致命傷（Mortal Wounds）！',
    normalEffectEn: 'Select 1 visible enemy within 24": suffers D3 mortal wounds.',
    enhancedEffectZh: '強化（11+）：立刻承受 D3+3 點致命傷（4～6 點致命傷直接秒殺精英）！',
    enhancedEffectEn: 'Enhanced (11+): Target suffers D3+3 mortal wounds instead.',
  },
  {
    id: 'twist-of-fate',
    nameZh: '命運扭曲',
    nameEn: 'Twist of Fate',
    normalWc: 9,
    enhancedWc: 12,
    normalEffectZh: '24" 內可見敵軍單位：本階段對其攻擊的武器 AP 改善 +1！',
    normalEffectEn: 'Select 1 visible enemy within 24": improve AP of attacks targeting it by 1 this phase.',
    enhancedEffectZh: '強化（12+）：本階段對該敵軍攻擊的武器 AP 改善 +2（熔穿重甲）！',
    enhancedEffectEn: 'Enhanced (12+): Improve AP of attacks targeting that enemy unit by 2 this phase.',
  },
];

export const TS_RITUAL_MAP: Record<TsRitualId, TsRitualDef> = Object.fromEntries(
  TS_RITUALS.map((r) => [r.id, r])
) as Record<TsRitualId, TsRitualDef>;

export type RitualOutcome = 'failed' | 'normal' | 'enhanced';

export function createInitialCabalRitualsState(round = 1): CabalRitualsState {
  return {
    attemptedRituals: [],
    pendingRoll: null,
    modifier: 0,
    lastResetRound: round,
  };
}

/**
 * Checks whether any two dice in `dice` share the same face value (double or triple).
 * Per 11E Channel the Warp: if rolling the 3rd D6 results in ANY double or triple among the 3 dice,
 * the caster's unit suffers D3 mortal wounds!
 */
export function hasDoubleOrTriple(dice: number[]): boolean {
  const seen = new Set<number>();
  for (const d of dice) {
    if (seen.has(d)) return true;
    seen.add(d);
  }
  return false;
}

/**
 * Evaluates a pending Ritual Psychic Test roll against its normal / enhanced Warp Charge thresholds.
 */
export function evaluateRitualRoll(roll: PendingRitualRoll): {
  rawSum: number;
  total: number;
  outcome: RitualOutcome;
} {
  const def = TS_RITUAL_MAP[roll.ritualId];
  const rawSum = roll.dice.reduce((acc, d) => acc + d, 0);
  const total = rawSum + roll.modifier;
  if (!def) return { rawSum, total, outcome: 'failed' };
  if (total >= def.enhancedWc) return { rawSum, total, outcome: 'enhanced' };
  if (total >= def.normalWc) return { rawSum, total, outcome: 'normal' };
  return { rawSum, total, outcome: 'failed' };
}

/**
 * Updates the active Psychic Test modifier (+0 normal, +1 Ahriman / Mutalith, +2 Magnus).
 */
export function setCabalRitualModifier(
  battle: ActiveBattleState,
  modifier: number
): ActiveBattleState {
  const cur = battle.cabalRituals ?? createInitialCabalRitualsState(battle.round);
  const clamped = Math.max(-2, Math.min(3, Math.round(modifier)));
  return {
    ...battle,
    cabalRituals: {
      ...cur,
      modifier: clamped,
      pendingRoll: cur.pendingRoll ? { ...cur.pendingRoll, modifier: clamped } : null,
    },
  };
}

/**
 * Starts a Psychic Test (2D6) for a specific Ritual.
 * Optional `forcedDice` ([d1, d2]) supports deterministic unit testing.
 */
export function rollRitual2D6(
  battle: ActiveBattleState,
  ritualId: TsRitualId,
  forcedDice?: [number, number]
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState; roll?: PendingRitualRoll } {
  const cur = battle.cabalRituals ?? createInitialCabalRitualsState(battle.round);
  if (cur.attemptedRituals.includes(ritualId)) {
    return {
      ok: false,
      reason: `「${TS_RITUAL_MAP[ritualId].nameZh}」本回合已嘗試施放（11 版每項儀式每回合限 1 次）`,
      nextBattle: battle,
    };
  }

  const d1 = forcedDice ? Math.max(1, Math.min(6, forcedDice[0])) : Math.floor(Math.random() * 6) + 1;
  const d2 = forcedDice ? Math.max(1, Math.min(6, forcedDice[1])) : Math.floor(Math.random() * 6) + 1;

  const pendingRoll: PendingRitualRoll = {
    ritualId,
    dice: [d1, d2],
    modifier: cur.modifier,
    channeledWarp: false,
    mortalWoundsTriggered: false,
  };

  return {
    ok: true,
    roll: pendingRoll,
    nextBattle: {
      ...battle,
      cabalRituals: {
        ...cur,
        pendingRoll,
      },
    },
  };
}

/**
 * Channels the Warp (+1D6) on the current pending 2D6 Ritual roll.
 * Automatically checks all 3 dice for ANY double or triple -> flags `mortalWoundsTriggered = true` (D3 MW!).
 */
export function channelWarpThirdDie(
  battle: ActiveBattleState,
  forcedThirdDie?: number
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState; roll?: PendingRitualRoll } {
  const cur = battle.cabalRituals ?? createInitialCabalRitualsState(battle.round);
  const pending = cur.pendingRoll;
  if (!pending) {
    return { ok: false, reason: '請先為一項儀式擲出 2D6 靈能檢定', nextBattle: battle };
  }
  if (pending.channeledWarp) {
    return { ok: false, reason: '本次靈能檢定已導引過亞空間（最多加擲 1 顆 D6）', nextBattle: battle };
  }

  const d3 =
    forcedThirdDie !== undefined
      ? Math.max(1, Math.min(6, forcedThirdDie))
      : Math.floor(Math.random() * 6) + 1;
  const nextDice = [...pending.dice, d3];
  const mwTriggered = hasDoubleOrTriple(nextDice);

  const nextRoll: PendingRitualRoll = {
    ...pending,
    dice: nextDice,
    channeledWarp: true,
    mortalWoundsTriggered: mwTriggered,
  };

  return {
    ok: true,
    roll: nextRoll,
    nextBattle: {
      ...battle,
      cabalRituals: {
        ...cur,
        pendingRoll: nextRoll,
      },
    },
  };
}

/**
 * Commits the current pending Ritual roll (or manually toggles a Ritual for physical tabletop dice),
 * marking it attempted this turn and logging the result + any Channel the Warp D3 MW warning to Battle Events.
 */
export function commitRitualAttempt(
  battle: ActiveBattleState,
  ritualId: TsRitualId,
  manualOutcome?: RitualOutcome
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.cabalRituals ?? createInitialCabalRitualsState(battle.round);
  const def = TS_RITUAL_MAP[ritualId];
  if (!def) return { ok: false, reason: '找不到指定儀式', nextBattle: battle };

  if (cur.attemptedRituals.includes(ritualId)) {
    return { ok: false, reason: `「${def.nameZh}」本回合已施放過`, nextBattle: battle };
  }

  const matchingPending =
    cur.pendingRoll && cur.pendingRoll.ritualId === ritualId ? cur.pendingRoll : null;

  let logMessage: string;
  if (matchingPending) {
    const { total, outcome } = evaluateRitualRoll(matchingPending);
    const modStr =
      matchingPending.modifier > 0
        ? ` +${matchingPending.modifier}`
        : matchingPending.modifier < 0
          ? ` ${matchingPending.modifier}`
          : '';
    const diceStr = `[${matchingPending.dice.join('+')}]${modStr} = ${total}`;
    const outcomeStr =
      outcome === 'enhanced'
        ? `✨ 強化成功（${def.enhancedWc}+）`
        : outcome === 'normal'
          ? `✓ 一般成功（${def.normalWc}+）`
          : `✗ 施放失敗（需 ${def.normalWc}+）`;
    const mwStr = matchingPending.mortalWoundsTriggered
      ? ' ⚠️ 導引亞空間擲出對子／三條：施法單位承受 D3 致命傷！'
      : matchingPending.channeledWarp
        ? '（已導引亞空間，未觸發反噬）'
        : '';
    logMessage = `🔮 巫師秘會【${def.nameZh} (${def.nameEn})】：${diceStr} → ${outcomeStr}${mwStr}`;
  } else {
    const label =
      manualOutcome === 'enhanced'
        ? '✨ 實體骰標記：強化施放'
        : manualOutcome === 'failed'
          ? '✗ 實體骰標記：施放失敗（已消耗次數）'
          : '✓ 實體骰標記：施放完成';
    logMessage = `🔮 巫師秘會【${def.nameZh} (${def.nameEn})】：${label}`;
  }

  return {
    ok: true,
    nextBattle: {
      ...battle,
      cabalRituals: {
        ...cur,
        attemptedRituals: [...cur.attemptedRituals, ritualId],
        pendingRoll: matchingPending ? null : cur.pendingRoll,
        lastResetRound: battle.round,
      },
      logs: [
        {
          id: `log-ts-ritual-${Date.now()}-${ritualId}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: logMessage,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Resets attempted Rituals and any pending roll at the start of the Thousand Sons player's next turn.
 */
export function resetCabalRitualsForNewTurn(
  state: CabalRitualsState | undefined,
  nextRound: number
): CabalRitualsState {
  const base = state ?? createInitialCabalRitualsState(nextRound);
  return {
    attemptedRituals: [],
    pendingRoll: null,
    modifier: base.modifier,
    lastResetRound: nextRound,
  };
}
