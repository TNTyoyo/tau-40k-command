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
 * 2,000-pt 11th Edition Strike Force Starter Roster for World Eaters (MFM v1.7 · 1,990 / 2,000 pts, 0 errors).
 * Detachments: Berzerker Warband (2 DP) + Vessels of Wrath (1 DP) = 3 / 3 DP.
 * Angron is Warlord (satisfies Supreme Commander).
 */
export const DEFAULT_WE_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'we-starter-2000-11e',
  name: '吞世者・狂戰士血神突擊軍 (11E · 1,990 分)',
  factionId: 'world-eaters',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['we-berzerker-warband', 'we-vessels-of-wrath'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('we-u-angron', 'we-angron', 1, { isWarlord: true }),
    makeUnit('we-u-kharn', 'we-kharn-the-betrayer', 1),
    makeUnit('we-u-slaughterbound', 'we-slaughterbound', 1, {
      enhancementId: 'we-enh-bw-berzerker-glaive',
    }),
    makeUnit('we-u-moe', 'we-master-of-executions', 1),
    makeUnit('we-u-berz-1', 'we-khorne-berzerkers', 10),
    makeUnit('we-u-berz-2', 'we-khorne-berzerkers', 10),
    makeUnit('we-u-jakhals-1', 'we-jakhals', 10),
    makeUnit('we-u-goremongers', 'we-goremongers', 8),
    makeUnit('we-u-ex8b', 'we-exalted-eightbound', 6),
    makeUnit('we-u-8b', 'we-eightbound', 3),
    makeUnit('we-u-rhino-1', 'we-chaos-rhino', 1),
    makeUnit('we-u-rhino-2', 'we-chaos-rhino', 1),
    makeUnit('we-u-forgefiend', 'we-forgefiend', 1),
    makeUnit('we-u-maulerfiend', 'we-maulerfiend', 1),
  ],
});

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for World Eaters (MFM v1.7 · 1,000 / 1,000 pts, 0 errors).
 * Detachments: Berzerker Warband (2 DP) = 2 / 2 DP; 2 Enhancements (Incursion max = 2).
 */
export const STARTER_1000_WE_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'we-starter-1000-11e',
  name: '吞世者・血神前鋒新手表 (11E · 1,000 分)',
  factionId: 'world-eaters',
  battleSize: 'incursion',
  selectedDetachmentIds: ['we-berzerker-warband'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('we1k-u-kharn', 'we-kharn-the-betrayer', 1, { isWarlord: true }),
    makeUnit('we1k-u-slaughterbound', 'we-slaughterbound', 1, {
      enhancementId: 'we-enh-bw-berzerker-glaive',
    }),
    makeUnit('we1k-u-moe', 'we-master-of-executions', 1, {
      enhancementId: 'we-enh-bw-favoured-of-khorne',
    }),
    makeUnit('we1k-u-berz', 'we-khorne-berzerkers', 10),
    makeUnit('we1k-u-jakhals', 'we-jakhals', 10),
    makeUnit('we1k-u-ex8b', 'we-exalted-eightbound', 3),
    makeUnit('we1k-u-8b', 'we-eightbound', 3),
    makeUnit('we1k-u-rhino', 'we-chaos-rhino', 1),
    makeUnit('we1k-u-spawn', 'we-chaos-spawn', 2),
  ],
});
