import type React from 'react';
import type { DroneType, UnitDatasheet, WeaponProfile } from '../types/schema.ts';

export interface FactionUnitSynthesis {
  effectiveWounds: number;
  woundsBonus: number;
  woundsSourceNote?: string;
  effectiveKeywords: string[];
  mergedRangedWeapons: WeaponProfile[];
  defenseBadges: string[];
  canObserveAfterAdvance: boolean;
  droneSummaryTags: string[];
  tokenNotice?: string;
}

/**
 * Standard extension point for faction-specific mechanics (e.g. T'au FTGG & Drone Tokens,
 * Space Marines Oath of Moment, Aeldari Strands of Fate).
 * Core engines (CP, phases, wounds, undo, scoring, roster evaluation) interact with factions
 * exclusively through this interface.
 */
export interface FactionPlugin {
  factionId: string;
  rulesetVersion: string;
  synthesizeUnitExtras?: (
    unit: UnitDatasheet,
    selectedTokens: DroneType[],
    modelCount?: number
  ) => FactionUnitSynthesis;
  getTokenLabel?: (token: DroneType) => string;
  getShootingPhaseWidget?: () => React.ComponentType | null;
}

export function createNeutralUnitSynthesis(unit: UnitDatasheet): FactionUnitSynthesis {
  return {
    effectiveWounds: unit.stats.w,
    woundsBonus: 0,
    effectiveKeywords: [...unit.keywords],
    mergedRangedWeapons: [...unit.rangedWeapons],
    defenseBadges: [],
    canObserveAfterAdvance: false,
    droneSummaryTags: [],
  };
}
