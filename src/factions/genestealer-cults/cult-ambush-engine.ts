import type {
  ActiveBattleState,
  BattleSizeId,
  CultAmbushState,
} from '../../types/schema.ts';

export interface ResurgencePreset {
  id: string;
  labelZh: string;
  cost: number;
  examplesZh: string;
}

/**
 * Official 11th Edition Genestealer Cults Cult Ambush Resurgence Point costs (MFM / Faction Pack).
 */
export const GSC_RESURGENCE_PRESETS: ResurgencePreset[] = [
  {
    id: 'rp-2',
    labelZh: '5 人侍僧／變形／純種／豺狼',
    cost: 2,
    examplesZh: '手槍侍僧(5)、火槍侍僧(5)、變形體(5)、純種(5)、阿塔蘭豺狼(5)',
  },
  {
    id: 'rp-3',
    labelZh: '10 人新兵混血兒',
    cost: 3,
    examplesZh: '新兵混血兒 (10 模)',
  },
  {
    id: 'rp-4',
    labelZh: '10 人侍僧／變形／5 人畸變',
    cost: 4,
    examplesZh: '手槍侍僧(10)、火槍侍僧(10)、變形體(10)、畸變巨力體(5)',
  },
  {
    id: 'rp-6',
    labelZh: '20 人新兵／10 人純種／10 人豺狼',
    cost: 6,
    examplesZh: '新兵混血兒(20)、純種基因竊取者(10)、阿塔蘭豺狼(10)',
  },
  {
    id: 'rp-8',
    labelZh: '10 人畸變巨力體',
    cost: 8,
    examplesZh: '畸變巨力體 (10 模)',
  },
];

/**
 * Computes starting 11E Resurgence Points:
 * - Incursion (1,000 pts): 6
 * - Strike Force (2,000 pts): 10
 * - Onslaught (3,000 pts): 14
 * Plus +2 if `Deeds that Speak to the Masses` enhancement (`gsc-enh-xc-deeds`) is equipped.
 */
export function computeInitialResurgencePoints(
  battleSize: BattleSizeId | undefined = 'strike-force',
  hasDeedsEnhancement = false
): number {
  const base = battleSize === 'incursion' || battleSize === 'practice-500' ? 6 : battleSize === 'onslaught' ? 14 : 10;
  return base + (hasDeedsEnhancement ? 2 : 0);
}

export function createInitialCultAmbushState(
  battleSize: BattleSizeId | undefined = 'strike-force',
  hasDeedsEnhancement = false
): CultAmbushState {
  const initial = computeInitialResurgencePoints(battleSize, hasDeedsEnhancement);
  return {
    initialPoints: initial,
    remainingPoints: initial,
    activeMarkers: 0,
    unitsInAmbush: 0,
    totalSpent: 0,
  };
}

/**
 * Spends Resurgence Points to return a destroyed Cult Ambush unit into Ambush + places 1 Cult Ambush marker (>9" from enemies).
 */
export function spendResurgencePoints(
  battle: ActiveBattleState,
  cost: number,
  unitLabelZh: string,
  placeMarker = true
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.cultAmbush ?? createInitialCultAmbushState('strike-force', false);
  if (cost <= 0) return { ok: false, reason: '無效的復甦點數消耗', nextBattle: battle };
  if (cur.remainingPoints < cost) {
    return {
      ok: false,
      reason: `復甦點數不足（需要 ${cost} 點，僅剩 ${cur.remainingPoints} 點）`,
      nextBattle: battle,
    };
  }

  const nextRemaining = cur.remainingPoints - cost;
  const nextMarkers = cur.activeMarkers + (placeMarker ? 1 : 0);
  const nextUnits = cur.unitsInAmbush + 1;

  return {
    ok: true,
    nextBattle: {
      ...battle,
      cultAmbush: {
        ...cur,
        remainingPoints: nextRemaining,
        activeMarkers: nextMarkers,
        unitsInAmbush: nextUnits,
        totalSpent: cur.totalSpent + cost,
      },
      logs: [
        {
          id: `log-gsc-ca-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `🧬 教派伏擊復活【${unitLabelZh}】（消耗 ${cost} 點復甦 → 剩餘 ${nextRemaining} 點，場上伏擊標記 ${nextMarkers} 枚）`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}

/**
 * Manually adjusts Resurgence Points (+/- 1).
 */
export function adjustResurgencePoints(
  battle: ActiveBattleState,
  delta: number
): ActiveBattleState {
  const cur = battle.cultAmbush ?? createInitialCultAmbushState('strike-force', false);
  const next = Math.max(0, Math.min(30, cur.remainingPoints + delta));
  if (next === cur.remainingPoints) return battle;
  return {
    ...battle,
    cultAmbush: {
      ...cur,
      remainingPoints: next,
    },
  };
}

/**
 * Manually adjusts active Cult Ambush 32mm markers on the battlefield (+/- 1, e.g. enemy moved within 8" and removed marker).
 */
export function adjustAmbushMarkers(
  battle: ActiveBattleState,
  delta: number,
  reasonZh?: string
): ActiveBattleState {
  const cur = battle.cultAmbush ?? createInitialCultAmbushState('strike-force', false);
  const next = Math.max(0, Math.min(20, cur.activeMarkers + delta));
  if (next === cur.activeMarkers) return battle;

  const msg =
    delta > 0
      ? `📍 新增教派伏擊標記（場上現有 ${next} 枚${reasonZh ? `：${reasonZh}` : ''}）`
      : `💨 移除教派伏擊標記（剩餘 ${next} 枚${reasonZh ? `：${reasonZh}` : '：敵進 8" 踩除或進場消耗'}）`;

  return {
    ...battle,
    cultAmbush: {
      ...cur,
      activeMarkers: next,
    },
    logs: [
      {
        id: `log-gsc-mk-${Date.now()}`,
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
 * Deploys 1 unit from Cult Ambush via an active Cult Ambush marker (removes 1 marker & decrements unitsInAmbush; R1 ingress allowed in 11E!).
 */
export function deployFromAmbushMarker(
  battle: ActiveBattleState
): { ok: boolean; reason?: string; nextBattle: ActiveBattleState } {
  const cur = battle.cultAmbush ?? createInitialCultAmbushState('strike-force', false);
  if (cur.activeMarkers <= 0) {
    return {
      ok: false,
      reason: '場上目前無可用的教派伏擊標記！（需先於敵方移動階段末有留存標記）',
      nextBattle: battle,
    };
  }
  const nextMarkers = cur.activeMarkers - 1;
  const nextUnits = Math.max(0, cur.unitsInAmbush - 1);

  return {
    ok: true,
    nextBattle: {
      ...battle,
      cultAmbush: {
        ...cur,
        activeMarkers: nextMarkers,
        unitsInAmbush: nextUnits,
      },
      logs: [
        {
          id: `log-gsc-dep-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
          round: battle.round,
          turn: battle.activeTurn,
          phase: battle.phase,
          message: `⚡ 教派伏擊進場（R${battle.round}）！移除 1 枚伏擊標記並於 3" 內部署 1 隊（剩餘標記 ${nextMarkers} 枚）`,
        },
        ...battle.logs.slice(0, 49),
      ],
    },
  };
}
