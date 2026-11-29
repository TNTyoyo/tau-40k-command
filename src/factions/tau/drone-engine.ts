import type { DroneType, UnitDatasheet, WeaponProfile } from '../../types/schema.ts';

export interface DroneDefinition {
  type: DroneType;
  nameZh: string;
  nameEn: string;
  shortEffectZh: string;
  weapon?: WeaponProfile;
}

export const TAU_DRONE_CATALOG: Record<DroneType, DroneDefinition> = {
  shield: {
    type: 'shield',
    nameZh: '護盾無人機',
    nameEn: 'Shield Drone',
    shortEffectZh: '持有模型生命值 W +1（可累加）',
  },
  marker: {
    type: 'marker',
    nameZh: '標記無人機',
    nameEn: 'Marker Drone',
    shortEffectZh: '掛載 [MARKERLIGHT] 關鍵字＋突進後仍可擔任 FTGG 觀測單位',
  },
  gun: {
    type: 'gun',
    nameZh: '槍械無人機',
    nameEn: 'Gun Drone',
    shortEffectZh: '遠程清單自動併入雙聯脈衝卡賓槍（[突擊] [雙聯]）',
    weapon: {
      id: 'drone-w-gun',
      nameEn: 'Twin Pulse Carbine (Gun Drone)',
      nameZh: '雙聯脈衝卡賓槍（槍械無人機）',
      type: 'ranged',
      range: '20"',
      attacks: '2',
      skill: '5+',
      strength: 5,
      ap: 0,
      damage: '1',
      keywords: ['ASSAULT', 'TWIN-LINKED'],
      sourceNote: '由槍械無人機自動合成',
    },
  },
  missile: {
    type: 'missile',
    nameZh: '飛彈無人機',
    nameEn: 'Missile Drone',
    shortEffectZh: '遠程清單自動併入飛彈莢艙（30" A2 S7 AP-1 D2）',
    weapon: {
      id: 'drone-w-missile',
      nameEn: 'Missile Pod (Missile Drone)',
      nameZh: '飛彈莢艙（飛彈無人機）',
      type: 'ranged',
      range: '30"',
      attacks: '2',
      skill: '5+',
      strength: 7,
      ap: -1,
      damage: '2',
      keywords: [],
      sourceNote: '由飛彈無人機自動合成',
    },
  },
  guardian: {
    type: 'guardian',
    nameZh: '守護無人機',
    nameEn: 'Guardian Drone',
    shortEffectZh: '單位獲得防禦徽章：被遠程攻擊時敵方致傷 -1',
  },
};

export interface SynthesizedUnitProfile {
  effectiveWounds: number;
  woundsBonus: number;
  woundsSourceNote?: string;
  effectiveKeywords: string[];
  canObserveAfterAdvance: boolean;
  mergedRangedWeapons: WeaponProfile[];
  defenseBadges: string[];
  droneSummaryTags: string[];
  tokenNotice?: string;
}

/**
 * T'au Drone Auto-Synthesis Engine
 * Automatically computes Shield (+1W), Marker (MARKERLIGHT + Advance observe),
 * Gun/Missile (weapon injection), Guardian (-1 to wound ranged badge), and Token reminder.
 */
export function synthesizeUnitWithDrones(
  unit: UnitDatasheet,
  selectedDrones: DroneType[],
  modelCount?: number
): SynthesizedUnitProfile {
  const counts: Record<DroneType, number> = {
    shield: 0,
    marker: 0,
    gun: 0,
    missile: 0,
    guardian: 0,
  };
  for (const d of selectedDrones) counts[d] += 1;

  const effectiveModelCount = modelCount ?? unit.pointsTiers[0]?.models ?? 1;
  const isSingleModelUnit = effectiveModelCount <= 1;

  // Shield Drone only adds +1 W to the single Bearer model, NOT the whole squad's base W stat.
  const woundsBonus = isSingleModelUnit ? counts.shield : 0;
  const effectiveWounds = unit.stats.w + woundsBonus;
  const woundsSourceNote =
    counts.shield > 0
      ? isSingleModelUnit
        ? `基礎 ${unit.stats.w} + ${counts.shield}（護盾無人機）`
        : `含護盾無人機模型 +1 W（僅持有者單一模型，共 ${counts.shield} 架；非全隊 W）`
      : undefined;

  const keywordSet = new Set(unit.keywords);
  const defenseBadges: string[] = [];
  const droneSummaryTags: string[] = [];

  if (counts.shield > 0) {
    droneSummaryTags.push(
      isSingleModelUnit
        ? `護盾無人機 ×${counts.shield} (W +${counts.shield})`
        : `護盾無人機 ×${counts.shield} (僅持有模型 +1 W)`
    );
  }

  let canObserveAfterAdvance = false;
  if (counts.marker > 0) {
    keywordSet.add('MARKERLIGHT');
    canObserveAfterAdvance = true;
    droneSummaryTags.push(`標記無人機 ×${counts.marker} (MARKERLIGHT · 突進可觀測)`);
  }

  const mergedRangedWeapons: WeaponProfile[] = [...unit.rangedWeapons];

  if (counts.gun > 0 && TAU_DRONE_CATALOG.gun.weapon) {
    const baseGun = TAU_DRONE_CATALOG.gun.weapon;
    mergedRangedWeapons.push({
      ...baseGun,
      id: `${unit.id}-drone-gun`,
      attacks: baseGun.attacks, // per-drone A 2, multiplied by equippedCount (fixedCount)
      fixedCount: counts.gun,
    });
    droneSummaryTags.push(`槍械無人機 ×${counts.gun}`);
  }

  if (counts.missile > 0 && TAU_DRONE_CATALOG.missile.weapon) {
    const baseMissile = TAU_DRONE_CATALOG.missile.weapon;
    mergedRangedWeapons.push({
      ...baseMissile,
      id: `${unit.id}-drone-missile`,
      attacks: baseMissile.attacks, // per-drone A 2, multiplied by equippedCount (fixedCount)
      fixedCount: counts.missile,
    });
    droneSummaryTags.push(`飛彈無人機 ×${counts.missile}`);
  }

  if (counts.guardian > 0) {
    defenseBadges.push('守護無人機：被遠程攻擊時致傷 -1');
    droneSummaryTags.push(`守護無人機 ×${counts.guardian} (遠程致傷 -1)`);
  }

  const tokenNotice =
    selectedDrones.length > 0
      ? '無人機 Token：不算模型，不計入爆炸 [BLAST]、距離測量與起始人數'
      : undefined;

  return {
    effectiveWounds,
    woundsBonus,
    woundsSourceNote,
    effectiveKeywords: Array.from(keywordSet),
    canObserveAfterAdvance,
    mergedRangedWeapons,
    defenseBadges,
    droneSummaryTags,
    tokenNotice,
  };
}
