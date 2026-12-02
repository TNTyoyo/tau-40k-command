import type { ActiveBattleState, NurglesGiftPlagueId, NurglesGiftState } from '../../types/schema.ts';

export interface NurglesPlagueDefinition {
  id: NurglesGiftPlagueId;
  nameEn: string;
  nameZh: string;
  shortTagZh: string;
  effectZh: string;
  effectEn: string;
  recommendedVsZh: string;
}

/**
 * Official 11th Edition Death Guard Nurgle's Gift (納垢之賜) 3 Plagues.
 * Always stacks with the base Afflicted effect: -1 Toughness!
 */
export const NURGLES_GIFT_PLAGUES: NurglesPlagueDefinition[] = [
  {
    id: 'rattlejoint-ague',
    nameEn: 'Rattlejoint Ague',
    nameZh: '碎骨寒熱',
    shortTagZh: '護甲 Sv 惡化 1（與 AP 疊加！）',
    effectZh: '受染敵軍護甲豁免 (Sv) 直接惡化 1（例如 3+ → 4+），且可與武器 AP 完整疊加！',
    effectEn: 'Worsen the Save characteristic of models in this unit by 1.',
    recommendedVsZh: '萬用首選・剋星際戰士／高甲菁英',
  },
  {
    id: 'skullsquirm-blight',
    nameEn: 'Skullsquirm Blight',
    nameZh: '噬顱枯萎',
    shortTagZh: '敵遠程送我掩體 · 敵近戰命中 -1',
    effectZh: '受染敵軍遠程射擊時目標一律獲得掩體優勢；受染敵軍近戰攻擊命中擲骰 -1！',
    effectEn: 'Ranged attacks give targets Benefit of Cover; Melee attacks suffer -1 to Hit.',
    recommendedVsZh: '剋近戰猛男（如禁軍／聖血／歐克）',
  },
  {
    id: 'scabrous-soulrot',
    nameEn: 'Scabrous Soulrot',
    nameZh: '腐魂瘡痍',
    shortTagZh: '敵 M / Ld / OC 各 -1（OC 最低 1）',
    effectZh: '受染敵軍移動力 M、領導力 Ld、目標控制力 OC 全部 -1（OC 最低降至 1）！',
    effectEn: 'Worsen Move, Leadership, and Objective Control by 1 (min OC 1).',
    recommendedVsZh: '剋搶點軍／低領導人海與震撼流',
  },
];

export function createInitialNurglesGiftState(): NurglesGiftState {
  return {
    selectedPlague: 'rattlejoint-ague',
    plaguesurgeBonusRound: 0,
  };
}

/**
 * Calculates 11th Edition Death Guard Contagion Range automatically by Battle Round:
 * - Round 1: 3"
 * - Round 2: 6"
 * - Round 3+: 9"
 * Plus optional +3" bonus (e.g., Plaguesurge Stratagem / Paragons of Putrescence Characters), capped at 12".
 */
export function getContagionRangeInches(
  round: number,
  extraBonusInches = 0
): { baseInches: number; totalInches: number; isCapped: boolean } {
  const safeRound = Math.max(1, Math.floor(round || 1));
  const baseInches = safeRound === 1 ? 3 : safeRound === 2 ? 6 : 9;
  const rawTotal = baseInches + Math.max(0, extraBonusInches);
  const totalInches = Math.min(12, rawTotal);
  return {
    baseInches,
    totalInches,
    isCapped: rawTotal >= 12,
  };
}

export function getPlagueDefinition(plagueId: NurglesGiftPlagueId): NurglesPlagueDefinition {
  return (
    NURGLES_GIFT_PLAGUES.find((p) => p.id === plagueId) ?? NURGLES_GIFT_PLAGUES[0]
  );
}

/**
 * Selects the active Nurgle's Gift Plague and appends a Battle Log record.
 */
export function selectNurglesGiftPlague(
  battle: ActiveBattleState,
  plagueId: NurglesGiftPlagueId
): ActiveBattleState {
  const prev = battle.nurglesGift ?? createInitialNurglesGiftState();
  const def = getPlagueDefinition(plagueId);
  const { totalInches } = getContagionRangeInches(
    battle.round,
    prev.plaguesurgeBonusRound === battle.round ? 3 : 0
  );

  return {
    ...battle,
    nurglesGift: {
      ...prev,
      selectedPlague: plagueId,
    },
    logs: [
      {
        id: `log-dg-plague-${Date.now()}-${plagueId}`,
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        timestamp: new Date().toISOString(),
        message: `☣️ 納垢之賜瘟疫切換：${def.nameZh} (${def.nameEn})｜R${battle.round} 光環 ${totalInches}"（固定 -1T ＋ ${def.shortTagZh}）`,
      },
      ...battle.logs,
    ],
  };
}

/**
 * Toggles the +3" Plaguesurge (or similar round-scoped Contagion Range boost, capped at 12").
 */
export function togglePlaguesurgeForRound(battle: ActiveBattleState): ActiveBattleState {
  const prev = battle.nurglesGift ?? createInitialNurglesGiftState();
  const nextActive = prev.plaguesurgeBonusRound !== battle.round;
  const { totalInches } = getContagionRangeInches(battle.round, nextActive ? 3 : 0);

  return {
    ...battle,
    nurglesGift: {
      ...prev,
      plaguesurgeBonusRound: nextActive ? battle.round : 0,
    },
    logs: [
      {
        id: `log-dg-surge-${Date.now()}`,
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        timestamp: new Date().toISOString(),
        message: nextActive
          ? `☣️ 瘟疫湧動 (+3") 已啟動：R${battle.round} 納垢光環擴張至 ${totalInches}"（上限 12"）！`
          : `☣️ 已關閉 R${battle.round} 瘟疫湧動 (+3")，光環恢復為 ${totalInches}"。`,
      },
      ...battle.logs,
    ],
  };
}
