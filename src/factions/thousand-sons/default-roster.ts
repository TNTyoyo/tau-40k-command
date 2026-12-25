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
 * 2,000-pt 11th Edition Strike Force Starter Roster for Thousand Sons (MFM v1.7 · 1,980 / 2,000 pts, 0 errors).
 * Detachment: Grand Coven (3 DP) = 3 / 3 DP.
 * Magnus the Red is Warlord (satisfies Supreme Commander).
 */
export const DEFAULT_TS_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ts-starter-2000-11e',
  name: '千子・大議會秘術軍團 (11E · 1,980 分)',
  factionId: 'thousand-sons',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['ts-grand-coven'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ts-u-magnus', 'ts-magnus-the-red', 1, { isWarlord: true }),
    makeUnit('ts-u-ahriman', 'ts-ahriman', 1),
    makeUnit('ts-u-exalted', 'ts-exalted-sorcerer', 1, {
      enhancementId: 'ts-enh-gc-crystal',
    }),
    makeUnit('ts-u-infernal', 'ts-infernal-master', 1, {
      enhancementId: 'ts-enh-gc-vortex',
    }),
    makeUnit('ts-u-sorc-term', 'ts-sorcerer-terminator', 1, {
      enhancementId: 'ts-enh-gc-lore',
    }),
    makeUnit('ts-u-rubric-10', 'ts-rubric-marines', 10),
    makeUnit('ts-u-rubric-5a', 'ts-rubric-marines', 5),
    makeUnit('ts-u-rubric-5b', 'ts-rubric-marines', 5),
    makeUnit('ts-u-sot', 'ts-scarab-occult-terminators', 5),
    makeUnit('ts-u-tzaangors', 'ts-tzaangors', 10),
    makeUnit('ts-u-mutalith', 'ts-mutalith-vortex-beast', 1),
    makeUnit('ts-u-sekhetar', 'ts-sekhetar-robots', 2),
    makeUnit('ts-u-enlightened', 'ts-tzaangor-enlightened-greatbows', 3),
    makeUnit('ts-u-rhino', 'ts-chaos-rhino', 1),
  ],
});

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for Thousand Sons (MFM v1.7 · 995 / 1,000 pts, 0 errors).
 * Detachments: Ritual of Regeneration (1 DP) + Sekhetar Cohort (1 DP) = 2 / 2 DP; 2 Enhancements (Incursion max = 2).
 */
export const STARTER_1000_TS_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'ts-starter-1000-11e',
  name: '千子・再生儀式先鋒新手表 (11E · 995 分)',
  factionId: 'thousand-sons',
  battleSize: 'incursion',
  selectedDetachmentIds: ['ts-ritual-of-regeneration', 'ts-sekhetar-cohort'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('ts1k-u-exalted', 'ts-exalted-sorcerer', 1, {
      isWarlord: true,
      enhancementId: 'ts-enh-sc-occulus',
    }),
    makeUnit('ts1k-u-infernal', 'ts-infernal-master', 1, {
      enhancementId: 'ts-enh-ror-curse',
    }),
    makeUnit('ts1k-u-rubric-1', 'ts-rubric-marines', 5),
    makeUnit('ts1k-u-rubric-2', 'ts-rubric-marines', 5),
    makeUnit('ts1k-u-sot', 'ts-scarab-occult-terminators', 5),
    makeUnit('ts1k-u-sekhetar', 'ts-sekhetar-robots', 2),
    makeUnit('ts1k-u-tzaangors', 'ts-tzaangors', 10),
    makeUnit('ts1k-u-enl-melee', 'ts-tzaangor-enlightened', 3),
    makeUnit('ts1k-u-enlightened', 'ts-tzaangor-enlightened-greatbows', 3),
    makeUnit('ts1k-u-rhino', 'ts-chaos-rhino', 1),
  ],
});
