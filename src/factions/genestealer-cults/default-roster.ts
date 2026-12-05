import type { ArmyRoster, RosterUnit } from '../../types/schema.ts';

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
 * 2,000-pt 11th Edition Strike Force Starter Roster for Genestealer Cults (2,000 / 2,000 pts, 0 errors).
 * Detachment: Host of Ascension (3 DP) = 3 / 3 DP.
 */
export const DEFAULT_GSC_ROSTER: ArmyRoster = {
  id: 'gsc-starter-2000-11e',
  name: '基因竊取者教派・飛升大軍起義主力 (11E · 2,000 分)',
  factionId: 'genestealer-cults',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['gsc-host-of-ascension'],
  updatedAt: '2026-12-05T00:00:00.000Z',
  units: [
    makeUnit('gsc-2k-pat', 'gsc-patriarch', 1, { isWarlord: true }),
    makeUnit('gsc-2k-pri', 'gsc-primus', 1, { enhancementId: 'gsc-enh-hoa-chink' }),
    makeUnit('gsc-2k-ben', 'gsc-benefictus', 1),
    makeUnit('gsc-2k-abo', 'gsc-abominant', 1, { enhancementId: 'gsc-enh-hoa-our-time' }),
    makeUnit('gsc-2k-ico', 'gsc-acolyte-iconward', 1),
    makeUnit('gsc-2k-bio', 'gsc-biophagus', 1),
    makeUnit('gsc-2k-red', 'gsc-reductus-saboteur', 1),
    makeUnit('gsc-2k-kel', 'gsc-kelermorph', 1),
    makeUnit('gsc-2k-neo1', 'gsc-neophyte-hybrids', 20),
    makeUnit('gsc-2k-neo2', 'gsc-neophyte-hybrids', 20),
    makeUnit('gsc-2k-aca1', 'gsc-acolyte-autopistols', 5),
    makeUnit('gsc-2k-acf1', 'gsc-acolyte-flamers', 10),
    makeUnit('gsc-2k-acf2', 'gsc-acolyte-flamers', 5),
    makeUnit('gsc-2k-met1', 'gsc-hybrid-metamorphs', 10),
    makeUnit('gsc-2k-abe1', 'gsc-aberrants', 5),
    makeUnit('gsc-2k-psg1', 'gsc-purestrain-genestealers', 10),
    makeUnit('gsc-2k-aj1', 'gsc-atalan-jackals', 5),
    makeUnit('gsc-2k-rr1', 'gsc-achilles-ridgerunners', 1),
    makeUnit('gsc-2k-rr2', 'gsc-achilles-ridgerunners', 1),
    makeUnit('gsc-2k-gt1', 'gsc-goliath-truck', 1),
    makeUnit('gsc-2k-gr1', 'gsc-goliath-rockgrinder', 1),
  ],
};

/**
 * 1,000-pt 11th Edition Incursion Starter Roster for Genestealer Cults (995 / 1,000 pts, 0 errors).
 * Detachment: Outlander Claw (2 DP) = 2 / 2 DP; 2 Enhancements (Incursion max = 2).
 */
export const STARTER_1000_GSC_ROSTER: ArmyRoster = {
  id: 'gsc-starter-1000-11e',
  name: '基因竊取者教派・荒野突襲新手表 (11E · 995 分)',
  factionId: 'genestealer-cults',
  battleSize: 'incursion',
  selectedDetachmentIds: ['gsc-outlander-claw'],
  updatedAt: '2026-12-05T00:00:00.000Z',
  units: [
    makeUnit('gsc-1k-pat', 'gsc-patriarch', 1, { isWarlord: true }),
    makeUnit('gsc-1k-pri', 'gsc-primus', 1, { enhancementId: 'gsc-enh-oc-commando' }),
    makeUnit('gsc-1k-ja', 'gsc-jackal-alphus', 1, { enhancementId: 'gsc-enh-oc-serpentine' }),
    makeUnit('gsc-1k-nex', 'gsc-nexos', 1),
    makeUnit('gsc-1k-neo', 'gsc-neophyte-hybrids', 10),
    makeUnit('gsc-1k-aca', 'gsc-acolyte-autopistols', 5),
    makeUnit('gsc-1k-acf', 'gsc-acolyte-flamers', 5),
    makeUnit('gsc-1k-psg', 'gsc-purestrain-genestealers', 5),
    makeUnit('gsc-1k-met', 'gsc-hybrid-metamorphs', 5),
    makeUnit('gsc-1k-aj', 'gsc-atalan-jackals', 5),
    makeUnit('gsc-1k-rr', 'gsc-achilles-ridgerunners', 1),
    makeUnit('gsc-1k-gt', 'gsc-goliath-truck', 1),
    makeUnit('gsc-1k-gr', 'gsc-goliath-rockgrinder', 1),
  ],
};
