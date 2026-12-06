import type {
  ActiveBattleState,
  CombatDoctrineId,
  CombatDoctrinesState,
  FactionBaselineData,
} from '../../types/schema.ts';
import { getFactionCatalogEntry } from '../../core/faction-catalog.ts';

export interface CombatDoctrineMeta {
  id: CombatDoctrineId;
  nameZh: string;
  nameEn: string;
  shortBenefitZh: string;
  detailZh: string;
  highlightPhases: ('command' | 'movement' | 'shooting' | 'charge' | 'fight')[];
  accentColor: string;
}

export const COMBAT_DOCTRINES: CombatDoctrineMeta[] = [
  {
    id: 'assault',
    nameZh: '突擊準則',
    nameEn: 'Assault Doctrine',
    shortBenefitZh: '突進後仍可宣告衝鋒',
    detailZh: '本單位執行「突進 (Advance)」移動後，本回合依然具備宣告衝鋒的資格。',
    highlightPhases: ['movement', 'charge'],
    accentColor: '#EF4444',
  },
  {
    id: 'devastator',
    nameZh: '毀滅準則',
    nameEn: 'Devastator Doctrine',
    shortBenefitZh: '遠程武器獲得 [突擊]',
    detailZh: '本單位所有遠程攻擊獲得 [突擊] (ASSAULT) 關鍵字，突進後依然能全速開火。',
    highlightPhases: ['movement', 'shooting'],
    accentColor: '#F59E0B',
  },
  {
    id: 'tactical',
    nameZh: '戰術準則',
    nameEn: 'Tactical Doctrine',
    shortBenefitZh: '撤退後仍可射擊與衝鋒',
    detailZh: '本單位執行「撤退 (Fall Back)」移動後，本回合依然具備射擊與宣告衝鋒的資格。',
    highlightPhases: ['movement', 'shooting', 'charge'],
    accentColor: '#3B82F6',
  },
];

export const COMBAT_DOCTRINE_MAP: Record<CombatDoctrineId, CombatDoctrineMeta> = {
  assault: COMBAT_DOCTRINES[0],
  devastator: COMBAT_DOCTRINES[1],
  tactical: COMBAT_DOCTRINES[2],
};

/**
 * Returns true for Space Marines and any Chapter sub-faction that extends 'space-marines'.
 */
export function isSpaceMarinesFamily(factionId: string): boolean {
  if (factionId === 'space-marines') return true;
  const entry = getFactionCatalogEntry(factionId);
  return entry?.extends === 'space-marines';
}

export function createInitialCombatDoctrinesState(): CombatDoctrinesState {
  return {
    activeDoctrine: null,
    usedCounts: {
      assault: 0,
      devastator: 0,
      tactical: 0,
    },
    gladiusBonusUsed: false,
    history: [],
  };
}

export interface DoctrineAllowances {
  assault: number;
  devastator: number;
  tactical: number;
  flexibleBonus: number; // Gladius Task Force: +1 reuse of any single Combat Doctrine
}

/**
 * Calculates per-battle Combat Doctrine allowances based on active 11E detachments:
 * - Standard: 1x Assault, 1x Devastator, 1x Tactical
 * - Gladius Task Force: +1 flexible reuse of ANY one doctrine (4 turns total)
 * - Assault / Tactical / Devastator Brethren: +1 reuse of the matching doctrine
 */
export function getCombatDoctrineAllowances(selectedDetachmentIds: string[]): DoctrineAllowances {
  const has = (id: string) => selectedDetachmentIds.includes(id);
  const bladeOfUltramarBonus = has('um-blade-of-ultramar') ? 1 : 0;
  return {
    assault: 1 + (has('sm-assault-brethren') ? 1 : 0) + bladeOfUltramarBonus,
    devastator: 1 + (has('sm-devastator-brethren') ? 1 : 0) + bladeOfUltramarBonus,
    tactical: 1 + (has('sm-tactical-brethren') ? 1 : 0) + bladeOfUltramarBonus,
    flexibleBonus: has('sm-gladius-task-force') ? 1 : 0,
  };
}

export function getDoctrineAvailability(
  state: CombatDoctrinesState,
  doctrine: CombatDoctrineId,
  selectedDetachmentIds: string[]
): {
  canUse: boolean;
  used: number;
  baseMax: number;
  usesFlexibleBonus: boolean;
  flexibleRemaining: number;
  reasonZh?: string;
} {
  const allowances = getCombatDoctrineAllowances(selectedDetachmentIds);
  const used = state.usedCounts[doctrine] ?? 0;
  const baseMax = allowances[doctrine];
  const flexibleRemaining = Math.max(0, allowances.flexibleBonus - (state.gladiusBonusUsed ? 1 : 0));

  if (used < baseMax) {
    return {
      canUse: true,
      used,
      baseMax,
      usesFlexibleBonus: false,
      flexibleRemaining,
    };
  }
  if (flexibleRemaining > 0) {
    return {
      canUse: true,
      used,
      baseMax,
      usesFlexibleBonus: true,
      flexibleRemaining,
    };
  }
  return {
    canUse: false,
    used,
    baseMax,
    usesFlexibleBonus: false,
    flexibleRemaining: 0,
    reasonZh: `「${COMBAT_DOCTRINE_MAP[doctrine].nameZh}」本場可用次數已用盡（${used}/${baseMax}）。`,
  };
}

/**
 * Checks whether the surviving Warlord has the 11E "Transhuman Strategist" army rule (+1 CP at start of battle round).
 */
export function hasTranshumanStrategistWarlord(
  battle: ActiveBattleState,
  faction: FactionBaselineData
): boolean {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  for (const lu of battle.liveUnits) {
    if (!lu.isWarlord || lu.deploymentStatus === 'destroyed') continue;
    const ds = unitMap.get(lu.unitId);
    if (!ds) continue;
    if (ds.abilities.some((ab) => ab.nameEn.toLowerCase().includes('transhuman strategist'))) {
      return true;
    }
  }
  return false;
}

/**
 * Activates a Combat Doctrine for the current turn (until the start of your next Command phase).
 */
export function activateCombatDoctrine(
  battle: ActiveBattleState,
  doctrine: CombatDoctrineId
): {
  ok: boolean;
  error?: string;
  nextBattle: ActiveBattleState;
} {
  const cur = battle.combatDoctrines ?? createInitialCombatDoctrinesState();
  const avail = getDoctrineAvailability(cur, doctrine, battle.selectedDetachmentIds);
  if (!avail.canUse) {
    return {
      ok: false,
      error: avail.reasonZh ?? '該戰術準則本場次數已用盡',
      nextBattle: battle,
    };
  }

  const meta = COMBAT_DOCTRINE_MAP[doctrine];
  const nextState: CombatDoctrinesState = {
    activeDoctrine: doctrine,
    activatedRound: battle.round,
    usedCounts: {
      ...cur.usedCounts,
      [doctrine]: (cur.usedCounts[doctrine] ?? 0) + 1,
    },
    gladiusBonusUsed: cur.gladiusBonusUsed || avail.usesFlexibleBonus,
    history: [...cur.history, { round: battle.round, doctrine }],
  };

  const bonusTag = avail.usesFlexibleBonus ? '（消耗短劍聖典紀律額外 1 次）' : '';
  const nextBattle: ActiveBattleState = {
    ...battle,
    combatDoctrines: nextState,
    logs: [
      {
        id: `log-sm-doc-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `啟動戰術準則：${meta.nameZh} (${meta.nameEn}) — ${meta.shortBenefitZh}${bonusTag}`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  return { ok: true, nextBattle };
}

/**
 * Clears the active Combat Doctrine when entering a new friendly Command phase
 * ("until the start of your next Command phase").
 */
export function expireCombatDoctrineOnMyCommandStart(
  battle: ActiveBattleState
): ActiveBattleState {
  if (!isSpaceMarinesFamily(battle.factionId)) return battle;
  const cur = battle.combatDoctrines;
  if (!cur || !cur.activeDoctrine) return battle;

  const prevMeta = COMBAT_DOCTRINE_MAP[cur.activeDoctrine];
  return {
    ...battle,
    combatDoctrines: {
      ...cur,
      activeDoctrine: null,
    },
    logs: [
      {
        id: `log-sm-doc-end-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: `上回合「${prevMeta.nameZh}」結束，本指揮階段可選擇新的戰術準則。`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/**
 * Resets Combat Doctrines state manually (for misclick recovery).
 */
export function resetCombatDoctrinesState(battle: ActiveBattleState): ActiveBattleState {
  return {
    ...battle,
    combatDoctrines: createInitialCombatDoctrinesState(),
    logs: [
      {
        id: `log-sm-doc-reset-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: '已手動重設「戰術準則 (Combat Doctrines)」全場使用狀態。',
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}
