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
 * 2,000-pt 11th Edition Strike Force Starter Roster for Drukhari (MFM v1.7: 1,960 / 2,000 pts, 0 errors).
 * Detachments: Skysplinter Assault (2 DP) + Kabalite Agonysts (1 DP) = 3 / 3 DP.
 */
export const DEFAULT_DRUKHARI_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'dr-starter-2000-11e',
  name: '黑暗靈族・破空突擊劫掠艦隊 (11E · 1,960 分)',
  factionId: 'drukhari',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['drukhari-skysplinter-assault', 'drukhari-kabalite-agonysts'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('dr-2k-archon-1', 'dr-archon', 1, {
      isWarlord: true,
      enhancementId: 'dr-enh-sa-shroud',
    }),
    makeUnit('dr-2k-archon-2', 'dr-archon', 1, {
      enhancementId: 'dr-enh-sa-fulcrum',
    }),
    makeUnit('dr-2k-lelith', 'dr-lelith-hesperax', 1),
    makeUnit('dr-2k-drazhar', 'dr-drazhar', 1),
    makeUnit('dr-2k-malys', 'dr-lady-malys', 1),
    makeUnit('dr-2k-haem', 'dr-haemonculus', 1),
    makeUnit('dr-2k-kab-1', 'dr-kabalite-warriors', 10),
    makeUnit('dr-2k-kab-2', 'dr-kabalite-warriors', 10),
    makeUnit('dr-2k-wyches', 'dr-wyches', 10),
    makeUnit('dr-2k-wracks', 'dr-wracks', 5),
    makeUnit('dr-2k-inc-10', 'dr-incubi', 10),
    makeUnit('dr-2k-inc-5', 'dr-incubi', 5),
    makeUnit('dr-2k-mand', 'dr-mandrakes', 5),
    makeUnit('dr-2k-sch-1', 'dr-scourges-heavy', 5),
    makeUnit('dr-2k-sch-2', 'dr-scourges-heavy', 5),
    makeUnit('dr-2k-scc', 'dr-scourges-carbines', 5),
    makeUnit('dr-2k-rai-1', 'dr-raider', 1),
    makeUnit('dr-2k-rai-2', 'dr-raider', 1),
    makeUnit('dr-2k-ven-1', 'dr-venom', 1),
    makeUnit('dr-2k-ven-2', 'dr-venom', 1),
    makeUnit('dr-2k-cronos', 'dr-cronos', 1),
    makeUnit('dr-2k-talos', 'dr-talos', 2),
  ],
});

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for Drukhari (MFM v1.7: 990 / 1,000 pts, 0 errors).
 * Detachment: Realspace Raiders (2 DP) = 2 / 2 DP -> includes ALL 3 Alliance of Agony pairs (+6 Pain Tokens!).
 */
export const STARTER_1000_DRUKHARI_ROSTER: ArmyRoster = withStarterLoadouts({
  id: 'dr-starter-1000-11e',
  name: '黑暗靈族・實空間三派劫掠表 (11E · 990 分)',
  factionId: 'drukhari',
  battleSize: 'incursion',
  selectedDetachmentIds: ['drukhari-realspace-raiders'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    makeUnit('dr1k-archon', 'dr-archon', 1, {
      isWarlord: true,
      enhancementId: 'dr-enh-rr-vitality',
    }),
    makeUnit('dr1k-succubus', 'dr-succubus', 1, {
      enhancementId: 'dr-enh-rr-spite',
    }),
    makeUnit('dr1k-haem', 'dr-haemonculus', 1),
    makeUnit('dr1k-kab', 'dr-kabalite-warriors', 10),
    makeUnit('dr1k-wyches', 'dr-wyches', 10),
    makeUnit('dr1k-wracks', 'dr-wracks', 5),
    makeUnit('dr1k-incubi', 'dr-incubi', 5),
    makeUnit('dr1k-mand', 'dr-mandrakes', 5),
    makeUnit('dr1k-scourges', 'dr-scourges-heavy', 5),
    makeUnit('dr1k-raider', 'dr-raider', 1),
    makeUnit('dr1k-venom', 'dr-venom', 1),
    makeUnit('dr1k-ravager', 'dr-ravager', 1),
  ],
});
