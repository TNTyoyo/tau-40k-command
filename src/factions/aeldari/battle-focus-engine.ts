import type {
  ActiveBattleState,
  AgileManoeuvreId,
  BattleFocusState,
  BattleSizeId,
} from '../../types/schema.ts';

export interface AgileManoeuvreDef {
  id: AgileManoeuvreId;
  nameZh: string;
  nameEn: string;
  shortEffectZh: string;
  triggerZh: string;
  effectZh: string;
  /** Swift as the Wind can be triggered multiple times per phase (different units); all others max once per phase */
  repeatableInPhase: boolean;
  /** True when the manoeuvre involves a D6 roll (+1 bonus in Warhost!) */
  usesD6Roll?: boolean;
}

/**
 * All 6 official 11th Edition Aeldari Agile Manoeuvres (Battle Focus army rule).
 */
export const AGILE_MANOEUVRES: AgileManoeuvreDef[] = [
  {
    id: 'swift-as-the-wind',
    nameZh: '疾風迅步',
    nameEn: 'Swift as the Wind',
    shortEffectZh: '+2" M（可重複）',
    triggerZh: '單位進行常規移動、突進或撤退時（每階段可多次發動，但不同單位各限 1 次）',
    effectZh: '本階段該單位移動力 +2"（方舟戰幫額外 +1" ＝ 總計 +3"）！',
    repeatableInPhase: true,
  },
  {
    id: 'flitting-shadows',
    nameZh: '閃影避擊',
    nameEn: 'Flitting Shadows',
    shortEffectZh: '免疫警戒射擊',
    triggerZh: '單位移動、部署進場或宣告衝鋒時（每階段限 1 次）',
    effectZh: '本回合結束前，敵方單位無法對該單位使用「火力警戒 (Fire Overwatch)」計謀！',
    repeatableInPhase: false,
  },
  {
    id: 'star-engines',
    nameZh: '星光引擎',
    nameEn: 'Star Engines',
    shortEffectZh: '載具移動 +D6+1"',
    triggerZh: '我方 [載具 (VEHICLE)] 單位進行移動或突進時（每階段限 1 次）',
    effectZh: '（v1.7 更新）本階段該艾達載具移動距離額外 +D6+1"（方舟戰幫 +1）！',
    repeatableInPhase: false,
    usesD6Roll: true,
  },
  {
    id: 'sudden-strike',
    nameZh: '突襲迅擊',
    nameEn: 'Sudden Strike',
    shortEffectZh: '6" 聚攏／鞏固',
    triggerZh: '我方單位結束衝鋒移動時（每階段限 1 次）',
    effectZh: '本回合結束前，該單位的近戰聚攏 (Pile-in) 與鞏固 (Consolidation) 距離增至 6"！',
    repeatableInPhase: false,
  },
  {
    id: 'opportunity-seized',
    nameZh: '伺機而動',
    nameEn: 'Opportunity Seized',
    shortEffectZh: '敵撤退移 D6+1"',
    triggerZh: '敵軍單位結束撤退移動時（每階段限 1 次）',
    effectZh: '1 支階段開始位於接戰範圍內的非泰坦友軍立即常規移動最多 D6+1"（方舟戰幫 +1）！',
    repeatableInPhase: false,
    usesD6Roll: true,
  },
  {
    id: 'fade-back',
    nameZh: '隱遁後撤',
    nameEn: 'Fade Back',
    shortEffectZh: '被射後移 D6+1"',
    triggerZh: '對手射擊階段，敵軍單位射擊完成後（每階段限 1 次；防衛者免費！）',
    effectZh: '1 支被命中的非泰坦友軍立即常規移動最多 D6+1"（方舟戰幫 +1）！',
    repeatableInPhase: false,
    usesD6Roll: true,
  },
];

export const AGILE_MANOEUVRE_MAP: Record<AgileManoeuvreId, AgileManoeuvreDef> =
  Object.fromEntries(AGILE_MANOEUVRES.map((m) => [m.id, m])) as Record<
    AgileManoeuvreId,
    AgileManoeuvreDef
  >;

/**
 * Computes official 11E Battle Focus tokens granted at the start of each Battle Round:
 * - Incursion (1,000 pts): 2
 * - Strike Force (2,000 pts): 4
 * - Onslaught (3,000 pts): 6
 * Plus +1 if Warhost detachment is active, and +1 if Timeless Strategist enhancement is present.
 */
export function computeBattleFocusTokensPerRound(
  battleSize: BattleSizeId | undefined,
  selectedDetachmentIds: string[] = [],
  hasTimelessStrategist = false
): number {
  const base =
    battleSize === 'incursion' || battleSize === 'practice-500' ? 2 : battleSize === 'onslaught' ? 6 : 4;
  const warhostBonus = selectedDetachmentIds.includes('aeldari-warhost') ? 1 : 0;
  const enhBonus = hasTimelessStrategist ? 1 : 0;
  return base + warhostBonus + enhBonus;
}

export function createInitialBattleFocusState(
  battleSize: BattleSizeId | undefined = 'strike-force',
  selectedDetachmentIds: string[] = [],
  hasTimelessStrategist = false,
  round = 1
): BattleFocusState {
  const tokensPerRound = computeBattleFocusTokensPerRound(
    battleSize,
    selectedDetachmentIds,
    hasTimelessStrategist
  );
  return {
    tokensPerRound,
    remainingTokens: tokensPerRound,
    usedThisPhase: [],
    lastResetRound: round,
  };
}

/**
 * Triggers one of the 6 Agile Manoeuvres:
 * - Deducts 1 Battle Focus token (unless `freeOverride` is true, e.g. Guardian Defenders' free Fade Back).
 * - Locks the manoeuvre for the remainder of the current phase (except Swift as the Wind).
 * - Logs to Battle Events.
 */
export function triggerAgileManoeuvre(
  battle: ActiveBattleState,
  manoeuvreId: AgileManoeuvreId,
  freeOverride = false
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const def = AGILE_MANOEUVRE_MAP[manoeuvreId];
  if (!def) return { ok: false, reason: '找不到指定靈敏機動', nextBattle: battle };

  const cur =
    battle.battleFocus ??
    createInitialBattleFocusState('strike-force', battle.selectedDetachmentIds, false, battle.round);

  if (!def.repeatableInPhase && !freeOverride && cur.usedThisPhase.includes(manoeuvreId)) {
    return {
      ok: false,
      reason: `「${def.nameZh}」本階段已使用過（除疾風迅步外，每項靈敏機動每階段限用 1 次）`,
      nextBattle: battle,
    };
  }

  if (!freeOverride && cur.remainingTokens <= 0) {
    return {
      ok: false,
      reason: '本戰輪戰鬥專注標記已耗盡！（新戰輪開始自動補充）',
      nextBattle: battle,
    };
  }

  const nextRemaining = freeOverride ? cur.remainingTokens : cur.remainingTokens - 1;
  const nextUsed =
    def.repeatableInPhase || freeOverride
      ? cur.usedThisPhase
      : [...cur.usedThisPhase, manoeuvreId];

  const isWarhost = battle.selectedDetachmentIds.includes('aeldari-warhost');
  const warhostNote =
    isWarhost && manoeuvreId === 'swift-as-the-wind'
      ? '（方舟戰幫 +3" M！）'
      : isWarhost && def.usesD6Roll
        ? '（方舟戰幫 D6 結果 +1！）'
        : '';

  return {
    ok: true,
    nextBattle: {
      ...battle,
      battleFocus: {
        ...cur,
        remainingTokens: nextRemaining,
        usedThisPhase: nextUsed,
      },
      logs: [
        {
          id: `log-ae-bf-${Date.now()}-${manoeuvreId}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `✨ 戰鬥專注【${def.nameZh} (${def.nameEn})】：${def.shortEffectZh}${warhostNote}（${
            freeOverride ? '免費觸發' : `剩餘 ${nextRemaining}/${cur.tokensPerRound} 枚`
          }）`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Manually adjusts remaining Battle Focus tokens (+1 for Pirate Prince / Timeless Strategist, or -1).
 */
export function adjustBattleFocusTokens(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur =
    battle.battleFocus ??
    createInitialBattleFocusState('strike-force', battle.selectedDetachmentIds, false, battle.round);
  const next = Math.max(0, Math.min(12, cur.remainingTokens + delta));
  if (next === cur.remainingTokens) return battle;
  return {
    ...battle,
    battleFocus: {
      ...cur,
      remainingTokens: next,
    },
  };
}

/**
 * Clears per-phase Agile Manoeuvre locks when transitioning phases within a turn.
 */
export function clearBattleFocusPhaseLocks(
  state: BattleFocusState | undefined
): BattleFocusState | undefined {
  if (!state) return undefined;
  return {
    ...state,
    usedThisPhase: [],
  };
}

/**
 * Resets Battle Focus token pool to `tokensPerRound` and clears per-phase locks at the start of a new Battle Round
 * (per 11E rule: unspent tokens are lost at end of round and refreshed by battle size).
 */
export function resetBattleFocusForNewRound(
  state: BattleFocusState | undefined,
  nextRound: number
): BattleFocusState {
  const base = state ?? createInitialBattleFocusState('strike-force', [], false, nextRound);
  return {
    ...base,
    remainingTokens: base.tokensPerRound,
    usedThisPhase: [],
    lastResetRound: nextRound,
  };
}
