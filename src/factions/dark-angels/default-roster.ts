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
  }
): RosterUnit {
  const modelSelections = Array.from({ length: modelCount }, (_, idx) => ({
    modelIndex: idx + 1,
    label: idx === 0 && modelCount > 1 ? '小隊長 (Sergeant)' : `模型 #${idx + 1}`,
    choices: idx === 0 && options?.leaderChoice ? { ...options.leaderChoice } : {},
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
 * 0-Error 1,000-pt Novice Starter for Dark Angels (11th Edition · GW MFM v1.6).
 * Detachment: Wrath of the Rock (2 DP, UNIQUE: TERMINATOR) = 2 / 2 DP.
 * Total: 150 + 180 + 255 + 75(+15) + 85 + 80 + 160 = 1,000 / 1,000 pts.
 */
export const STARTER_1000_DA_ROSTER: ArmyRoster = {
  id: 'da-11e-starter-1000',
  name: '暗黑天使・巨石之怒新手千分表 (1,000 pts)',
  factionId: 'dark-angels',
  battleSize: 'incursion',
  selectedDetachmentIds: ['da-wrath-of-the-rock'],
  updatedAt: '2026-12-01T20:00:00Z',
  units: [
    makeUnit('da1k-azrael', 'da-azrael', 1, { isWarlord: true }),
    makeUnit('da1k-icc', 'da-inner-circle-companions', 6),
    makeUnit('da1k-dwk', 'da-deathwing-knights', 5, {
      unitWideChoices: { 'opt-dwk-weapons': 'ch-dwk-mace' },
      leaderChoice: { 'opt-dwk-master': 'ch-dwk-gw' },
    }),
    makeUnit('da1k-chapt', 'sm-chaplain-terminator', 1, {
      enhancementId: 'enh-da-deathwing-assault',
    }),
    makeUnit('da1k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }),
    makeUnit('da1k-darkshroud', 'da-ravenwing-darkshroud', 1, {
      unitWideChoices: { 'opt-ds-gun': 'ch-ds-ac' },
    }),
    makeUnit('da1k-lancer', 'sm-gladiator-lancer', 1),
  ],
};

/**
 * 0-Error 2,000-pt Strike Force Starter for Dark Angels (11th Edition · GW MFM v1.6).
 * Detachments: Wrath of the Rock (2 DP, UNIQUE: TERMINATOR) + Inner Circle Task Force (1 DP) = 3 / 3 DP.
 * Total: 415 + 150 + 180 + 255 + 255 + 75(+15) + 85 + 80 + 85 + 85 + 150 + 160 = 1,990 / 2,000 pts.
 */
export const DEFAULT_DA_ROSTER: ArmyRoster = {
  id: 'da-11e-starter-2000',
  name: '暗黑天使・雄獅與死翼巨石軍團 (2,000 pts)',
  factionId: 'dark-angels',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['da-wrath-of-the-rock', 'da-inner-circle-task-force'],
  updatedAt: '2026-12-01T20:00:00Z',
  units: [
    makeUnit('da2k-lion', 'da-lion-eljonson', 1, { isWarlord: true }),
    makeUnit('da2k-azrael', 'da-azrael', 1),
    makeUnit('da2k-icc', 'da-inner-circle-companions', 6),
    makeUnit('da2k-dwk1', 'da-deathwing-knights', 5, {
      unitWideChoices: { 'opt-dwk-weapons': 'ch-dwk-mace' },
      leaderChoice: { 'opt-dwk-master': 'ch-dwk-gw' },
    }),
    makeUnit('da2k-dwk2', 'da-deathwing-knights', 5, {
      unitWideChoices: { 'opt-dwk-weapons': 'ch-dwk-mace' },
      leaderChoice: { 'opt-dwk-master': 'ch-dwk-gw' },
    }),
    makeUnit('da2k-chapt', 'sm-chaplain-terminator', 1, {
      enhancementId: 'enh-da-deathwing-assault',
    }),
    makeUnit('da2k-rbk', 'da-ravenwing-black-knights', 3),
    makeUnit('da2k-darkshroud', 'da-ravenwing-darkshroud', 1, {
      unitWideChoices: { 'opt-ds-gun': 'ch-ds-ac' },
    }),
    makeUnit('da2k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }),
    makeUnit('da2k-infil', 'sm-infiltrator-squad', 5),
    makeUnit('da2k-ballistus', 'sm-ballistus-dreadnought', 1),
    makeUnit('da2k-lancer', 'sm-gladiator-lancer', 1),
  ],
};
