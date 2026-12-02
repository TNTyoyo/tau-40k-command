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
    label: idx === 0 && modelCount > 1 ? '小隊長 (Sword Brother)' : `模型 #${idx + 1}`,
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
 * 0-Error 1,000-pt Novice Starter for Black Templars (11th Edition · GW MFM v1.6).
 * Detachment: Vow-Sworn Crusaders (2 DP) = 2 / 2 DP.
 * Total: 100 + 160 + 80(+25) + 140 + 160 + 70(+10) + 90 + 165 = 1,000 / 1,000 pts.
 */
export const STARTER_1000_BT_ROSTER: ArmyRoster = {
  id: 'bt-11e-starter-1000',
  name: '黑色聖殿・誓言十字軍新手千分表 (1,000 pts)',
  factionId: 'black-templars',
  battleSize: 'incursion',
  selectedDetachmentIds: ['bt-vow-sworn-crusaders'],
  updatedAt: '2026-12-01T20:25:00Z',
  units: [
    makeUnit('bt1k-ec', 'bt-emperors-champion', 1, { isWarlord: true }),
    makeUnit('bt1k-cs1', 'bt-crusader-squad', 10, {
      unitWideChoices: { 'opt-cs-loadout': 'ch-cs-pf' },
    }),
    makeUnit('bt1k-marshal', 'bt-marshal', 1, {
      enhancementId: 'enh-bt-zealous-vanguard',
      unitWideChoices: { 'opt-mar-ranged': 'ch-mar-pp' },
    }),
    makeUnit('bt1k-sb', 'bt-sword-brethren-squad', 5, {
      leaderChoice: { 'opt-sb-spec': 'ch-sb-th' },
    }),
    makeUnit('bt1k-cs2', 'bt-crusader-squad', 10, {
      unitWideChoices: { 'opt-cs-loadout': 'ch-cs-pf' },
    }),
    makeUnit('bt1k-imp', 'bt-impulsor', 1, {
      unitWideChoices: { 'opt-bti-roof': 'ch-bti-shield', 'opt-bti-pintle': 'ch-bti-mm' },
    }),
    makeUnit('bt1k-bgv', 'sm-bladeguard-veteran-squad', 3),
    makeUnit('bt1k-lancer', 'bt-gladiator-lancer', 1, {
      unitWideChoices: { 'opt-btgl-mm': 'ch-btgl-no-mm' },
    }),
  ],
};

/**
 * 0-Error 2,000-pt Strike Force Starter for Black Templars (11th Edition · GW MFM v1.6).
 * Detachments: Vow-Sworn Crusaders (2 DP) + Marshal's Household (1 DP) = 3 / 3 DP.
 * Total: 125 + 75 + 275 + 120 + 305 + 100 + 140 + 80(+25) + 160 + 70(+10) + 245 + 165(+10) + 85 = 1,990 / 2,000 pts.
 */
export const DEFAULT_BT_ROSTER: ArmyRoster = {
  id: 'bt-11e-starter-2000',
  name: '黑色聖殿・永恆遠征十字軍團 (2,000 pts)',
  factionId: 'black-templars',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['bt-vow-sworn-crusaders', 'bt-marshals-household'],
  updatedAt: '2026-12-01T20:25:00Z',
  units: [
    makeUnit('bt2k-helbrecht', 'bt-high-marshal-helbrecht', 1, { isWarlord: true }),
    makeUnit('bt2k-castellan', 'bt-castellan', 1, {
      unitWideChoices: { 'opt-cast-ranged': 'ch-cast-combi', 'opt-cast-melee': 'ch-cast-pw' },
    }),
    makeUnit('bt2k-sb10', 'bt-sword-brethren-squad', 10, {
      leaderChoice: { 'opt-sb-spec': 'ch-sb-th' },
    }),
    makeUnit('bt2k-grimaldus', 'bt-chaplain-grimaldus', 4),
    makeUnit('bt2k-cs20', 'bt-crusader-squad', 20, {
      unitWideChoices: { 'opt-cs-loadout': 'ch-cs-pf' },
    }),
    makeUnit('bt2k-ec', 'bt-emperors-champion', 1),
    makeUnit('bt2k-sb5', 'bt-sword-brethren-squad', 5, {
      leaderChoice: { 'opt-sb-spec': 'ch-sb-th' },
    }),
    makeUnit('bt2k-marshal', 'bt-marshal', 1, {
      enhancementId: 'enh-bt-zealous-vanguard',
      unitWideChoices: { 'opt-mar-ranged': 'ch-mar-pp' },
    }),
    makeUnit('bt2k-cs10', 'bt-crusader-squad', 10, {
      unitWideChoices: { 'opt-cs-loadout': 'ch-cs-pf' },
    }),
    makeUnit('bt2k-imp', 'bt-impulsor', 1, {
      unitWideChoices: { 'opt-bti-roof': 'ch-bti-shield', 'opt-bti-pintle': 'ch-bti-mm' },
    }),
    makeUnit('bt2k-lrr', 'sm-land-raider-redeemer', 1),
    makeUnit('bt2k-lancer', 'bt-gladiator-lancer', 1, {
      unitWideChoices: { 'opt-btgl-mm': 'ch-btgl-mm' },
    }),
    makeUnit('bt2k-infil', 'sm-infiltrator-squad', 5),
  ],
};
