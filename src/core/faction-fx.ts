/**
 * Modular Warhammer 40K 11E Faction Ritual FX engine definitions.
 * Pure CSS keyframe primitives + palette lookup for all 29 factions.
 */

export type FxPrimitive =
  | 'impact-shake'
  | 'warp-ripple'
  | 'target-lock'
  | 'gauss-scan'
  | 'tactical-sweep'
  | 'gold-flare'
  | 'plague-aura'
  | 'electric-surge';

export interface FactionFxEvent {
  id: number;
  primitive: FxPrimitive;
  primary: string;
  secondary: string;
  titleZh: string;
  subtitleEn?: string;
  durationMs: number;
  variant?: 'default' | 'backlash';
  targetUnitInstanceId?: string;
}

export interface FactionFxPalette {
  primary: string;
  secondary: string;
}

export const FX_MIN_DURATION_MS = 700;
export const FX_MAX_DURATION_MS = 1400;

export const FX_DEFAULT_DURATION_MS: Record<FxPrimitive, number> = {
  'impact-shake': 1050,
  'warp-ripple': 1150,
  'target-lock': 950,
  'gauss-scan': 1050,
  'tactical-sweep': 920,
  'gold-flare': 1100,
  'plague-aura': 1120,
  'electric-surge': 980,
};

export function clampFxDuration(ms: number): number {
  return Math.min(FX_MAX_DURATION_MS, Math.max(FX_MIN_DURATION_MS, Math.round(ms)));
}

export const FACTION_FX_PALETTES: Record<string, FactionFxPalette> = {
  // Imperium
  'grey-knights': { primary: '#38BDF8', secondary: '#A855F7' },
  'adeptus-custodes': { primary: '#F59E0B', secondary: '#DC2626' },
  'adepta-sororitas': { primary: '#F59E0B', secondary: '#E11D48' },
  'astra-militarum': { primary: '#84CC16', secondary: '#D97706' },
  'imperial-knights': { primary: '#F59E0B', secondary: '#3B82F6' },
  'adeptus-mechanicus': { primary: '#DC2626', secondary: '#D97706' },
  'imperial-agents': { primary: '#DC2626', secondary: '#EAB308' },

  // Space Marines & 6 Chapters
  'ultramarines': { primary: '#3B82F6', secondary: '#F59E0B' },
  'blood-angels': { primary: '#DC2626', secondary: '#F59E0B' },
  'dark-angels': { primary: '#16A34A', secondary: '#E7DFC8' },
  'space-wolves': { primary: '#38BDF8', secondary: '#F59E0B' },
  'black-templars': { primary: '#E2E8F0', secondary: '#EF4444' },
  'deathwatch': { primary: '#CBD5E1', secondary: '#DC2626' },
  'space-marines': { primary: '#3B82F6', secondary: '#94A3B8' },

  // Chaos
  'chaos-space-marines': { primary: '#DC2626', secondary: '#F59E0B' },
  'death-guard': { primary: '#84CC16', secondary: '#65A30D' },
  'thousand-sons': { primary: '#3B82F6', secondary: '#F59E0B' },
  'world-eaters': { primary: '#DC2626', secondary: '#F59E0B' },
  'emperors-children': { primary: '#D946EF', secondary: '#F59E0B' },
  'chaos-daemons': { primary: '#8B5CF6', secondary: '#EC4899' },
  'chaos-knights': { primary: '#7C3AED', secondary: '#DC2626' },

  // Xenos
  'aeldari': { primary: '#0EA5E9', secondary: '#EAB308' },
  'drukhari': { primary: '#A855F7', secondary: '#10B981' },
  'tyranids': { primary: '#C026D3', secondary: '#A855F7' },
  'orks': { primary: '#F97316', secondary: '#22C55E' },
  'necrons': { primary: '#10B981', secondary: '#6EE7B7' },
  'tau': { primary: '#2DD4BF', secondary: '#E8872A' },
  'genestealer-cults': { primary: '#EA580C', secondary: '#A855F7' },
  'leagues-of-votann': { primary: '#F59E0B', secondary: '#0EA5E9' },
};

const DEFAULT_FX_PALETTE: FactionFxPalette = { primary: '#E8872A', secondary: '#2DD4BF' };

export function getFactionFxPalette(factionId: string): FactionFxPalette {
  return FACTION_FX_PALETTES[factionId] ?? DEFAULT_FX_PALETTE;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
