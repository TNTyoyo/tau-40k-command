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
 * 2,000-pt 11th Edition Strike Force Starter Roster for Leagues of Votann (MFM v1.7: 1,980 / 2,000 pts, 0 errors).
 * Detachments: Needgaârd Oathband (2 DP) + Farseekers (1 DP) = 3 / 3 DP.
 */
export const DEFAULT_VOTANN_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'lov-starter-2000-11e',
  name: '沃坦聯盟・需求守衛誓約遠征軍 (11E · 1,980 分)',
  factionId: 'leagues-of-votann',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['lov-needgaard-oathband', 'lov-farseekers'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('lov-2k-uthar', 'lov-uthar-the-destined', 1, { isWarlord: true }),
    makeUnit('lov-2k-kahl', 'lov-kahl', 1, { enhancementId: 'lov-enh-no-speculator' }),
    makeUnit('lov-2k-champ', 'lov-einhyr-champion', 1, { enhancementId: 'lov-enh-no-reckoning' }),
    makeUnit('lov-2k-im', 'lov-brokhyr-iron-master', 5),
    makeUnit('lov-2k-mem', 'lov-memnyr-strategist', 1),
    makeUnit('lov-2k-eval', 'lov-arkanyst-evaluator', 1),
    makeUnit('lov-2k-hw1', 'lov-hearthkyn-warriors', 10),
    makeUnit('lov-2k-hw2', 'lov-hearthkyn-warriors', 10),
    makeUnit('lov-2k-hg1', 'lov-einhyr-hearthguard', 5),
    makeUnit('lov-2k-hg2', 'lov-einhyr-hearthguard', 5),
    makeUnit('lov-2k-tk1', 'lov-brokhyr-thunderkyn', 6),
    makeUnit('lov-2k-sj1', 'lov-ironkin-steeljacks-volkanite', 6),
    makeUnit('lov-2k-bsk1', 'lov-cthonian-beserks', 5),
    makeUnit('lov-2k-yg1', 'lov-hernkyn-yaegirs', 10),
    makeUnit('lov-2k-pio1', 'lov-hernkyn-pioneers', 3),
    makeUnit('lov-2k-pio2', 'lov-hernkyn-pioneers', 3),
    makeUnit('lov-2k-sag1', 'lov-sagitaur', 1),
    makeUnit('lov-2k-kc1', 'lov-kapricus-carrier', 1),
    makeUnit('lov-2k-hlf1', 'lov-hekaton-land-fortress', 1),
  ],
});

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for Leagues of Votann (MFM v1.7: 1,000 / 1,000 pts, 0 errors).
 * Detachment: Needgaârd Oathband (2 DP) = 2 / 2 DP.
 */
export const STARTER_1000_VOTANN_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'lov-starter-1000-11e',
  name: '沃坦聯盟・星際礦業先鋒新手表 (11E · 1,000 分)',
  factionId: 'leagues-of-votann',
  battleSize: 'incursion',
  selectedDetachmentIds: ['lov-needgaard-oathband'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('lov-1k-kahl', 'lov-kahl', 1, {
      isWarlord: true,
      enhancementId: 'lov-enh-no-speculator',
    }),
    makeUnit('lov-1k-champ', 'lov-einhyr-champion', 1),
    makeUnit('lov-1k-mem', 'lov-memnyr-strategist', 1),
    makeUnit('lov-1k-hw', 'lov-hearthkyn-warriors', 10),
    makeUnit('lov-1k-hg', 'lov-einhyr-hearthguard', 5),
    makeUnit('lov-1k-tk', 'lov-brokhyr-thunderkyn', 3),
    makeUnit('lov-1k-sj', 'lov-ironkin-steeljacks-volkanite', 3),
    makeUnit('lov-1k-yg', 'lov-hernkyn-yaegirs', 10),
    makeUnit('lov-1k-pio', 'lov-hernkyn-pioneers', 3),
    makeUnit('lov-1k-sag', 'lov-sagitaur', 1),
    makeUnit('lov-1k-kc', 'lov-kapricus-carrier', 1),
    makeUnit('lov-1k-kd', 'lov-kapricus-defenders', 1),
  ],
});
