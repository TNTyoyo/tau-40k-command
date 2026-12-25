import type { ArmyRoster, RosterUnit } from '../../types/schema.ts';
import { withStarterLoadouts } from '../../core/starter-loadouts.ts';

function makeUnit(
  instanceId: string,
  unitId: string,
  modelCount: number,
  opts?: { isWarlord?: boolean; enhancementId?: string }
): RosterUnit {
  return {
    instanceId,
    unitId,
    modelCount,
    isWarlord: Boolean(opts?.isWarlord),
    ...(opts?.enhancementId ? { enhancementId: opts.enhancementId } : {}),
    selectedDrones: [],
    unitWideChoices: {},
    modelSelections: [],
  };
}

/**
 * 2,000-pt 11th Edition Strike Force Starter Roster for Aeldari (MFM v1.7: 1,955 / 2,000 pts, 0 errors).
 * Detachments: Warhost (2 DP) + Armoured Warhost (1 DP) = 3 / 3 DP.
 */
export const DEFAULT_AELDARI_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ae-starter-2000-11e',
  name: '艾達靈族・方舟戰幫機動遠征軍 (11E · 1,955 分)',
  factionId: 'aeldari',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['aeldari-warhost', 'aeldari-armoured-warhost'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ae-2k-eldrad', 'ae-eldrad-ulthran', 1, { isWarlord: true }),
    makeUnit('ae-2k-avatar', 'ae-avatar-of-khaine', 1),
    makeUnit('ae-2k-fuegan', 'ae-fuegan', 1),
    makeUnit('ae-2k-lhykhis', 'ae-lhykhis', 1),
    makeUnit('ae-2k-autarch', 'ae-autarch', 1, {
      enhancementId: 'ae-enh-wh-strategist',
    }),
    makeUnit('ae-2k-farseer', 'ae-farseer', 1, {
      enhancementId: 'ae-enh-wh-foresight',
    }),
    makeUnit('ae-2k-gd', 'ae-guardian-defenders', 11),
    makeUnit('ae-2k-sg', 'ae-storm-guardians', 11),
    makeUnit('ae-2k-fd', 'ae-fire-dragons', 5),
    makeUnit('ae-2k-hb', 'ae-howling-banshees', 5),
    makeUnit('ae-2k-wsp', 'ae-warp-spiders', 5),
    makeUnit('ae-2k-sh', 'ae-swooping-hawks', 5),
    makeUnit('ae-2k-ss', 'ae-striking-scorpions', 5),
    makeUnit('ae-2k-rg', 'ae-rangers', 5),
    makeUnit('ae-2k-ws', 'ae-wave-serpent', 1),
    makeUnit('ae-2k-fal', 'ae-falcon', 1),
    makeUnit('ae-2k-fp', 'ae-fire-prism', 1),
    makeUnit('ae-2k-ww', 'ae-war-walkers', 1),
  ],
});

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for Aeldari (MFM v1.7: 995 / 1,000 pts, 0 errors).
 * Detachment: Warhost (2 DP) = 2 / 2 DP; 2 Enhancements (Incursion max = 2).
 */
export const STARTER_1000_AELDARI_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ae-starter-1000-11e',
  name: '艾達靈族・方舟先鋒新手表 (11E · 995 分)',
  factionId: 'aeldari',
  battleSize: 'incursion',
  selectedDetachmentIds: ['aeldari-warhost'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ae1k-farseer', 'ae-farseer', 1, {
      isWarlord: true,
      enhancementId: 'ae-enh-wh-foresight',
    }),
    makeUnit('ae1k-autarch', 'ae-autarch', 1, {
      enhancementId: 'ae-enh-wh-strategist',
    }),
    makeUnit('ae1k-gd', 'ae-guardian-defenders', 11),
    makeUnit('ae1k-fd', 'ae-fire-dragons', 5),
    makeUnit('ae1k-hb', 'ae-howling-banshees', 5),
    makeUnit('ae1k-wsp', 'ae-warp-spiders', 5),
    makeUnit('ae1k-da', 'ae-dire-avengers', 5),
    makeUnit('ae1k-rg', 'ae-rangers', 5),
    makeUnit('ae1k-ws', 'ae-wave-serpent', 1),
    makeUnit('ae1k-wl', 'ae-wraithlord', 1),
    makeUnit('ae1k-ww', 'ae-war-walkers', 1),
  ],
});
