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
 * 0-Error 1,000-pt Novice Starter for Blood Angels (11th Edition · GW MFM v1.6).
 * Detachments: Encarmine Speartip (1 DP) + Assault Brethren (1 DP) = 2 / 2 DP.
 * Total: 140 + 275 + 90(+20) + 95 + 85 + 135 + 150 = 990 / 1,000 pts.
 */
export const STARTER_1000_BA_ROSTER: ArmyRoster = {
  id: 'ba-11e-starter-1000',
  name: '聖血天使・緋紅突擊新手千分表 (1,000 pts)',
  factionId: 'blood-angels',
  battleSize: 'incursion',
  selectedDetachmentIds: ['ba-encarmine-speartip', 'sm-assault-brethren'],
  updatedAt: '2026-12-01T20:00:00Z',
  units: [
    makeUnit('ba1k-dante', 'ba-dante', 1, { isWarlord: true }),
    makeUnit('ba1k-sg', 'ba-sanguinary-guard', 6, {
      unitWideChoices: { 'opt-sg-melee': 'ch-sg-blade' },
      leaderChoice: { 'opt-sg-pistol': 'ch-sg-inf' },
    }),
    makeUnit('ba1k-capj', 'sm-captain-jump-pack', 1, {
      enhancementId: 'enh-ba-angelic-executioner',
      unitWideChoices: { 'opt-capj-melee': 'ch-capj-pf' },
    }),
    makeUnit('ba1k-jpai', 'sm-assault-intercessors-jump-packs', 5),
    makeUnit('ba1k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }),
    makeUnit('ba1k-baal', 'ba-baal-predator', 1, {
      unitWideChoices: { 'opt-baal-turret': 'ch-baal-flamer', 'opt-baal-sponsons': 'ch-baal-hf' },
    }),
    makeUnit('ba1k-ballistus', 'sm-ballistus-dreadnought', 1),
  ],
};

/**
 * 0-Error 2,000-pt Strike Force Starter for Blood Angels (11th Edition · GW MFM v1.6).
 * Detachment: Angelic Inheritors (3 DP) = 3 / 3 DP.
 * Total: 140 + 275 + 110 + 260 + 90(+20) + 60 + 85 + 70 + 120 + 175 + 85 + 65 + 135 + 150 + 160 = 2,000 / 2,000 pts.
 */
export const DEFAULT_BA_ROSTER: ArmyRoster = {
  id: 'ba-11e-starter-2000',
  name: '聖血天使・天使繼承者黃金軍團 (2,000 pts)',
  factionId: 'blood-angels',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['ba-angelic-inheritors'],
  updatedAt: '2026-12-01T20:00:00Z',
  units: [
    makeUnit('ba2k-dante', 'ba-dante', 1, { isWarlord: true }),
    makeUnit('ba2k-sg', 'ba-sanguinary-guard', 6, {
      unitWideChoices: { 'opt-sg-melee': 'ch-sg-blade' },
      leaderChoice: { 'opt-sg-pistol': 'ch-sg-inf' },
    }),
    makeUnit('ba2k-lemartes', 'ba-lemartes', 1),
    makeUnit('ba2k-dcjp', 'ba-death-company-jump-packs', 10, {
      leaderChoice: { 'opt-dcj-spec': 'ch-dcj-pf' },
    }),
    makeUnit('ba2k-cap', 'ba-captain', 1, {
      enhancementId: 'enh-ba-blazing-icon',
      unitWideChoices: { 'opt-bacap-ranged': 'ch-bacap-inf', 'opt-bacap-melee': 'ch-bacap-pf' },
    }),
    makeUnit('ba2k-spriest', 'ba-sanguinary-priest', 1),
    makeUnit('ba2k-ai', 'sm-assault-intercessor-squad', 5, {
      leaderChoice: { 'opt-aint-sgt': 'ch-aint-pf' },
    }),
    makeUnit('ba2k-impulsor', 'sm-impulsor', 1, {
      unitWideChoices: { 'opt-imp-roof': 'ch-imp-shield' },
    }),
    makeUnit('ba2k-sanguinor', 'ba-the-sanguinor', 1),
    makeUnit('ba2k-mephiston', 'ba-mephiston', 1),
    makeUnit('ba2k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }),
    makeUnit('ba2k-scouts', 'sm-scout-squad', 5),
    makeUnit('ba2k-baal', 'ba-baal-predator', 1, {
      unitWideChoices: { 'opt-baal-turret': 'ch-baal-flamer', 'opt-baal-sponsons': 'ch-baal-hf' },
    }),
    makeUnit('ba2k-ballistus', 'sm-ballistus-dreadnought', 1),
    makeUnit('ba2k-lancer', 'sm-gladiator-lancer', 1),
  ],
};
