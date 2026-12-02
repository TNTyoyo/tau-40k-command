import type { ArmyRoster, RosterUnit } from '../../types/schema.ts';

function makeUnit(
  instanceId: string,
  unitId: string,
  modelCount: number,
  options?: {
    isWarlord?: boolean;
    enhancementId?: string;
    unitWideChoices?: Record<string, string>;
    leaderChoice?: Record<string, string>;
    perModelChoice?: Record<string, string>;
  }
): RosterUnit {
  const modelSelections = Array.from({ length: modelCount }, (_, idx) => ({
    modelIndex: idx + 1,
    label: idx === 0 && modelCount > 1 ? '小隊長 (Pack Leader)' : `模型 #${idx + 1}`,
    choices: {
      ...(options?.perModelChoice ?? {}),
      ...(idx === 0 && options?.leaderChoice ? options.leaderChoice : {}),
    },
  }));
  return {
    instanceId,
    unitId,
    modelCount,
    isWarlord: options?.isWarlord ?? false,
    enhancementId: options?.enhancementId,
    unitWideChoices: options?.unitWideChoices ? { ...options.unitWideChoices } : {},
    modelSelections,
    selectedDrones: [],
  };
}

/**
 * 0-Error 1,000-pt Novice Starter for Space Wolves (11th Edition · GW MFM v1.6).
 * Detachment: Saga of the Great Wolf (2 DP) = 2 / 2 DP.
 * Total: 100 + 150 + 80(+20) + 170 + 115(+15) + 180 + 160 = 990 / 1,000 pts.
 */
export const STARTER_1000_SW_ROSTER: ArmyRoster = {
  id: 'sw-11e-starter-1000',
  name: '太空野狼・巨狼傳奇新手千分表 (1,000 pts)',
  factionId: 'space-wolves',
  battleSize: 'incursion',
  selectedDetachmentIds: ['sw-saga-of-the-great-wolf'],
  updatedAt: '2026-12-01T20:25:00Z',
  units: [
    makeUnit('sw1k-ragnar', 'sw-ragnar-blackmane', 1, { isWarlord: true }),
    makeUnit('sw1k-bc', 'sw-blood-claws', 10, {
      leaderChoice: { 'opt-bc-pl': 'ch-bc-pw' },
    }),
    makeUnit('sw1k-wgbl', 'sw-wolf-guard-battle-leader', 1, {
      enhancementId: 'enh-sw-skjalds-foretelling',
      unitWideChoices: { 'opt-wgbl-melee': 'ch-wgbl-th' },
    }),
    makeUnit('sw1k-headtakers', 'sw-wolf-guard-headtakers', 6, {
      unitWideChoices: { 'opt-wgh-melee': 'ch-wgh-dual', 'opt-wgh-wolves': 'ch-wgh-no-wolves' },
    }),
    makeUnit('sw1k-twc', 'sw-thunderwolf-cavalry', 3, {
      perModelChoice: { 'opt-twc-shield': 'ch-twc-ss' },
    }),
    makeUnit('sw1k-gh', 'sw-grey-hunters', 10, {
      leaderChoice: { 'opt-gh-pl': 'ch-gh-pf' },
    }),
    makeUnit('sw1k-bjorn', 'sw-bjorn-the-fell-handed', 1, {
      unitWideChoices: { 'opt-bj-arm': 'ch-bj-helfrost' },
    }),
  ],
};

/**
 * 0-Error 2,000-pt Strike Force Starter for Space Wolves (11th Edition · GW MFM v1.6).
 * Detachments: Saga of the Great Wolf (2 DP) + Saga of the Beastslayer (1 DP) = 3 / 3 DP.
 * Total: 150 + 180 + 105 + 180 + 100 + 150 + 80(+20) + 170 + 230(+30) + 125 + 160 + 95 + 65 + 150 = 1,990 / 2,000 pts.
 */
export const DEFAULT_SW_ROSTER: ArmyRoster = {
  id: 'sw-11e-starter-2000',
  name: '太空野狼・芬里斯巨狼狩獵軍團 (2,000 pts)',
  factionId: 'space-wolves',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['sw-saga-of-the-great-wolf', 'sw-saga-of-the-beastslayer'],
  updatedAt: '2026-12-01T20:25:00Z',
  units: [
    makeUnit('sw2k-logan', 'sw-logan-grimnar', 1, { isWarlord: true }),
    makeUnit('sw2k-wgt1', 'sw-wolf-guard-terminators', 5, {
      unitWideChoices: { 'opt-wgt-heavy': 'ch-wgt-ac' },
      leaderChoice: { 'opt-wgt-pl': 'ch-wgt-axe' },
      perModelChoice: { 'opt-wgt-shields': 'ch-wgt-no-ss' },
    }),
    makeUnit('sw2k-arjac', 'sw-arjac-rockfist', 1),
    makeUnit('sw2k-wgt2', 'sw-wolf-guard-terminators', 5, {
      unitWideChoices: { 'opt-wgt-heavy': 'ch-wgt-ac' },
      leaderChoice: { 'opt-wgt-pl': 'ch-wgt-axe' },
      perModelChoice: { 'opt-wgt-shields': 'ch-wgt-no-ss' },
    }),
    makeUnit('sw2k-ragnar', 'sw-ragnar-blackmane', 1),
    makeUnit('sw2k-bc', 'sw-blood-claws', 10, {
      leaderChoice: { 'opt-bc-pl': 'ch-bc-pw' },
    }),
    makeUnit('sw2k-wgbl', 'sw-wolf-guard-battle-leader', 1, {
      enhancementId: 'enh-sw-skjalds-foretelling',
      unitWideChoices: { 'opt-wgbl-melee': 'ch-wgbl-th' },
    }),
    makeUnit('sw2k-headtakers', 'sw-wolf-guard-headtakers', 6, {
      unitWideChoices: { 'opt-wgh-melee': 'ch-wgh-dual', 'opt-wgh-wolves': 'ch-wgh-no-wolves' },
    }),
    makeUnit('sw2k-twc', 'sw-thunderwolf-cavalry', 6, {
      perModelChoice: { 'opt-twc-shield': 'ch-twc-ss' },
    }),
    makeUnit('sw2k-wulfen', 'sw-wulfen-storm-shields', 5),
    makeUnit('sw2k-bjorn', 'sw-bjorn-the-fell-handed', 1, {
      unitWideChoices: { 'opt-bj-arm': 'ch-bj-helfrost' },
    }),
    makeUnit('sw2k-wscouts', 'sw-wolf-scouts', 6),
    makeUnit('sw2k-scouts', 'sm-scout-squad', 5),
    makeUnit('sw2k-ballistus', 'sm-ballistus-dreadnought', 1),
  ],
};
