import type { ArmyRoster } from '../../types/schema.ts';

/**
 * 11th Edition Death Guard 2,000-pt Strike Force Starter Roster (GW MFM v1.6).
 * Total: 2,000 / 2,000 pts (0 errors, 3 / 3 DP: Virulent Vectorium).
 * - Mortarion (Warlord, 375) + Typhus (90)
 * - Lord of Contagion (110 + Furnace of Plagues 25 = 135) + Lord of Virulence (90)
 * - Biologus Putrifier (60) + Malignant Plaguecaster (60) [Dual Leaders on 10m Plague Marines!]
 * - Plague Marines 10m (175) + Plague Marines 5m (90) + Chaos Rhino (75)
 * - 2× Deathshroud Terminators 3m (150×2 = 300) + 2× Poxwalkers 10m (65×2 = 130)
 * - 2× Foetid Bloat-Drone w/ Heavy Blight Launcher (125×2 = 250) + Plagueburst Crawler (170)
 */
export const DEFAULT_DG_ROSTER: ArmyRoster = {
  id: 'dg-starter-2000-11e',
  name: '死亡守衛・劇毒病媒主力軍 (11E · 2,000 分)',
  factionId: 'death-guard',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['dg-virulent-vectorium'],
  updatedAt: '2026-12-01T00:00:00.000Z',
  units: [
    {
      instanceId: 'dg-2k-mortarion',
      unitId: 'dg-mortarion',
      modelCount: 1,
      isWarlord: true,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '莫塔里安（戰帥）', choices: {} }],
    },
    {
      instanceId: 'dg-2k-typhus',
      unitId: 'dg-typhus',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '泰法斯', choices: {} }],
    },
    {
      instanceId: 'dg-2k-loc',
      unitId: 'dg-lord-of-contagion',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'dg-enh-furnace-of-plagues',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '瘟疫領主', choices: {} }],
    },
    {
      instanceId: 'dg-2k-lov',
      unitId: 'dg-lord-of-virulence',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '劇毒領主', choices: {} }],
    },
    {
      instanceId: 'dg-2k-putrifier',
      unitId: 'dg-biologus-putrifier',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '生物腐化師', choices: {} }],
    },
    {
      instanceId: 'dg-2k-plaguecaster',
      unitId: 'dg-malignant-plaguecaster',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '惡毒瘟疫法師', choices: {} }],
    },
    {
      instanceId: 'dg-2k-pm-10',
      unitId: 'dg-plague-marines',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '瘟疫冠軍' : `瘟疫陸戰隊 #${i + 1}`,
        choices: {
          'pm-special':
            i < 4
              ? 'heavy-plague'
              : i < 6
                ? 'spewer'
                : i < 8
                  ? 'blight-launcher'
                  : 'plasma',
        },
      })),
    },
    {
      instanceId: 'dg-2k-pm-5',
      unitId: 'dg-plague-marines',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '瘟疫冠軍' : `瘟疫陸戰隊 #${i + 1}`,
        choices: {
          'pm-special': i < 2 ? 'heavy-plague' : i === 2 ? 'spewer' : i === 3 ? 'blight-launcher' : 'bolter',
        },
      })),
    },
    {
      instanceId: 'dg-2k-rhino',
      unitId: 'dg-chaos-rhino',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '死亡守衛犀牛', choices: {} }],
    },
    {
      instanceId: 'dg-2k-ds-1',
      unitId: 'dg-deathshroud-terminators',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '裹屍布冠軍' : `死亡裹屍布 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-2k-ds-2',
      unitId: 'dg-deathshroud-terminators',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '裹屍布冠軍' : `死亡裹屍布 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-2k-pox-1',
      unitId: 'dg-poxwalkers',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `瘟疫行屍 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-2k-pox-2',
      unitId: 'dg-poxwalkers',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `瘟疫行屍 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-2k-hbl-1',
      unitId: 'dg-foetid-bloat-drone-heavy-blight-launcher',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '重疫砲無人機 #1', choices: {} }],
    },
    {
      instanceId: 'dg-2k-hbl-2',
      unitId: 'dg-foetid-bloat-drone-heavy-blight-launcher',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '重疫砲無人機 #2', choices: {} }],
    },
    {
      instanceId: 'dg-2k-pbc',
      unitId: 'dg-plagueburst-crawler',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: { 'pbc-sponsons': 'entropy' },
      modelSelections: [{ modelIndex: 1, label: '瘟疫爆裂爬行車', choices: {} }],
    },
  ],
};

/**
 * 11th Edition Death Guard 1,000-pt Incursion Novice Starter Roster (GW MFM v1.6).
 * Total: 990 / 1,000 pts (0 errors, 3 / 3 DP: Virulent Vectorium).
 * - Typhus (Warlord, 90) + Lord of Contagion (110 + Daemon Weapon of Nurgle 10 = 120)
 * - Biologus Putrifier (60) + Foul Blightspawn (60) [Dual Leaders on 10m Plague Marines!]
 * - Plague Marines 10m (175) + Chaos Rhino (75) + Deathshroud Terminators 3m (150)
 * - Poxwalkers 10m (65) + Foetid Bloat-Drone (100) + Myphitic Blight-haulers 1m (95)
 */
export const STARTER_1000_DG_ROSTER: ArmyRoster = {
  id: 'dg-starter-1000-11e',
  name: '死亡守衛・新手瘟疫先遣隊 (11E · 1,000 分)',
  factionId: 'death-guard',
  battleSize: 'incursion',
  selectedDetachmentIds: ['dg-virulent-vectorium'],
  updatedAt: '2026-12-01T00:00:00.000Z',
  units: [
    {
      instanceId: 'dg-1k-typhus',
      unitId: 'dg-typhus',
      modelCount: 1,
      isWarlord: true,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '泰法斯（戰帥）', choices: {} }],
    },
    {
      instanceId: 'dg-1k-loc',
      unitId: 'dg-lord-of-contagion',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'dg-enh-daemon-weapon-of-nurgle',
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '瘟疫領主', choices: {} }],
    },
    {
      instanceId: 'dg-1k-putrifier',
      unitId: 'dg-biologus-putrifier',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '生物腐化師', choices: {} }],
    },
    {
      instanceId: 'dg-1k-blightspawn',
      unitId: 'dg-foul-blightspawn',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '污穢瘟疫使', choices: {} }],
    },
    {
      instanceId: 'dg-1k-pm',
      unitId: 'dg-plague-marines',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '瘟疫冠軍' : `瘟疫陸戰隊 #${i + 1}`,
        choices: {
          'pm-special': i < 4 ? 'heavy-plague' : i < 6 ? 'spewer' : i < 8 ? 'blight-launcher' : 'plasma',
        },
      })),
    },
    {
      instanceId: 'dg-1k-rhino',
      unitId: 'dg-chaos-rhino',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '死亡守衛犀牛', choices: {} }],
    },
    {
      instanceId: 'dg-1k-ds',
      unitId: 'dg-deathshroud-terminators',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: `死亡裹屍布 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-1k-pox',
      unitId: 'dg-poxwalkers',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `瘟疫行屍 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'dg-1k-fbd',
      unitId: 'dg-foetid-bloat-drone',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: { 'fbd-loadout': 'spitters' },
      modelSelections: [{ modelIndex: 1, label: '腐臭膨脹無人機', choices: {} }],
    },
    {
      instanceId: 'dg-1k-mbh',
      unitId: 'dg-myphitic-blight-haulers',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '疫病拖車', choices: {} }],
    },
  ],
};
