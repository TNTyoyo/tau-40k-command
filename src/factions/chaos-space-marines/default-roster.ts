import type { ArmyRoster } from '../../types/schema.ts';

/**
 * 11th Edition Chaos Space Marines 2,000-pt Strike Force Starter Roster (GW MFM v1.7).
 * Total: 1,995 / 2,000 pts (0 errors, 3 / 3 DP: Veterans of the Long War 2DP + Devotees of Destruction 1DP).
 * - Abaddon the Despoiler (Warlord, 300) + Chaos Terminator Squad 5m (185)
 * - Chaos Lord (95 + Warmaster's Gift 15 = 110) + Master of Executions (Support Leader, 65) + Chosen 10m (260)
 * - 2× Legionaries 5m (85×2 = 170) + Chaos Rhino (75) + Cultist Mob 10m (50) + Chaos Bikers 3m (75)
 * - Havocs 5m (125) + Obliterators 2m (150) + Forgefiend (155) + Chaos Vindicator (170) + Raptors 5m (105)
 */
export const DEFAULT_CSM_ROSTER: ArmyRoster = {
  id: 'csm-starter-2000-11e',
  name: '黑色軍團・漫長戰爭打擊團 (11E · 1,995 分)',
  factionId: 'chaos-space-marines',
  battleSize: 'strike-force',
  selectedDetachmentIds: [
    'csm-veterans-of-the-long-war',
    'csm-devotees-of-destruction',
  ],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    {
      instanceId: 'csm-2k-abaddon',
      unitId: 'csm-abaddon-the-despoiler',
      modelCount: 1,
      isWarlord: true,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '掠奪者阿巴頓', choices: {} }],
    },
    {
      instanceId: 'csm-2k-lord',
      unitId: 'csm-chaos-lord',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'csm-enh-warmasters-gift',
      selectedDrones: [],
      unitWideChoices: { 'cl-melee': 'hammer' },
      modelSelections: [{ modelIndex: 1, label: '混沌領主', choices: {} }],
    },
    {
      instanceId: 'csm-2k-moe',
      unitId: 'csm-master-of-executions',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '處決大師（副領袖）', choices: {} }],
    },
    {
      instanceId: 'csm-2k-term',
      unitId: 'csm-chaos-terminator-squad',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '終結者冠軍' : `混沌終結者 #${i + 1}`,
        choices: {
          'term-ranged': i === 4 ? 'reaper' : 'combi',
          'term-melee': i < 3 ? 'fist' : 'accursed',
        },
      })),
    },
    {
      instanceId: 'csm-2k-chosen',
      unitId: 'csm-chosen',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '神選冠軍' : `神選者 #${i + 1}`,
        choices: {
          'chosen-fist': i < 2 ? 'fist' : 'accursed',
        },
      })),
    },
    {
      instanceId: 'csm-2k-leg-1',
      unitId: 'csm-legionaries',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '軍團冠軍' : `軍團戰士 #${i + 1}`,
        choices: {
          'leg-heavy': i < 2 ? 'heavy-melee' : i === 4 ? 'lascannon' : 'chainsword',
        },
      })),
    },
    {
      instanceId: 'csm-2k-leg-2',
      unitId: 'csm-legionaries',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '軍團冠軍' : `軍團戰士 #${i + 1}`,
        choices: {
          'leg-heavy': i < 2 ? 'heavy-melee' : i === 4 ? 'lascannon' : 'chainsword',
        },
      })),
    },
    {
      instanceId: 'csm-2k-cultists',
      unitId: 'csm-cultist-mob',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `邪教徒 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'csm-2k-rhino',
      unitId: 'csm-chaos-rhino',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '混沌犀牛運兵車', choices: {} }],
    },
    {
      instanceId: 'csm-2k-havocs',
      unitId: 'csm-havocs',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: { 'havoc-heavy': 'lascannons' },
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '浩劫冠軍' : `浩劫砲手 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'csm-2k-oblit',
      unitId: 'csm-obliterators',
      modelCount: 2,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [
        { modelIndex: 1, label: '毀滅者 #1', choices: {} },
        { modelIndex: 2, label: '毀滅者 #2', choices: {} },
      ],
    },
    {
      instanceId: 'csm-2k-forgefiend',
      unitId: 'csm-forgefiend',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: { 'ff-guns': 'hades' },
      modelSelections: [{ modelIndex: 1, label: '鍛造魔獸', choices: {} }],
    },
    {
      instanceId: 'csm-2k-vindicator',
      unitId: 'csm-chaos-vindicator',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '混沌維護者', choices: {} }],
    },
    {
      instanceId: 'csm-2k-raptors',
      unitId: 'csm-raptors',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `混沌猛禽 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'csm-2k-bikers',
      unitId: 'csm-chaos-bikers',
      modelCount: 3,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 3 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '混沌摩托冠軍' : `混沌摩托 #${i + 1}`,
        choices: {},
      })),
    },
  ],
};

/**
 * 11th Edition Chaos Space Marines 1,000-pt Incursion Novice Starter Roster (GW MFM v1.7).
 * Total: 980 / 1,000 pts (0 errors, 2 / 3 DP: Veterans of the Long War).
 * - Chaos Lord (Warlord, 95 + Warmaster's Gift 15 = 110) + Chosen 5m (130)
 * - 2× Legionaries 5m (85×2 = 170) + Chaos Rhino (75) + Cultist Mob 10m (50)
 * - Chaos Terminator Squad 5m (185) + Forgefiend (155) + Nemesis Claw 5m (105)
 */
export const STARTER_1000_CSM_ROSTER: ArmyRoster = {
  id: 'csm-starter-1000-11e',
  name: '混沌星際戰士・新手突襲戰幫 (11E · 980 分)',
  factionId: 'chaos-space-marines',
  battleSize: 'incursion',
  selectedDetachmentIds: ['csm-veterans-of-the-long-war'],
  updatedAt: '2026-12-09T00:00:00.000Z',
  units: [
    {
      instanceId: 'csm-1k-lord',
      unitId: 'csm-chaos-lord',
      modelCount: 1,
      isWarlord: true,
      enhancementId: 'csm-enh-warmasters-gift',
      selectedDrones: [],
      unitWideChoices: { 'cl-melee': 'hammer' },
      modelSelections: [{ modelIndex: 1, label: '混沌領主（戰帥）', choices: {} }],
    },
    {
      instanceId: 'csm-1k-chosen',
      unitId: 'csm-chosen',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: i === 0 ? '神選冠軍' : `神選者 #${i + 1}`,
        choices: { 'chosen-fist': i === 0 ? 'fist' : 'accursed' },
      })),
    },
    {
      instanceId: 'csm-1k-leg-1',
      unitId: 'csm-legionaries',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `軍團戰士 #${i + 1}`,
        choices: { 'leg-heavy': i < 2 ? 'heavy-melee' : 'chainsword' },
      })),
    },
    {
      instanceId: 'csm-1k-leg-2',
      unitId: 'csm-legionaries',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `軍團戰士 #${i + 1}`,
        choices: { 'leg-heavy': i < 2 ? 'heavy-melee' : 'chainsword' },
      })),
    },
    {
      instanceId: 'csm-1k-cultists',
      unitId: 'csm-cultist-mob',
      modelCount: 10,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `邪教徒 #${i + 1}`,
        choices: {},
      })),
    },
    {
      instanceId: 'csm-1k-rhino',
      unitId: 'csm-chaos-rhino',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '混沌犀牛運兵車', choices: {} }],
    },
    {
      instanceId: 'csm-1k-term',
      unitId: 'csm-chaos-terminator-squad',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `混沌終結者 #${i + 1}`,
        choices: {
          'term-ranged': i === 4 ? 'reaper' : 'combi',
          'term-melee': i < 3 ? 'fist' : 'accursed',
        },
      })),
    },
    {
      instanceId: 'csm-1k-forgefiend',
      unitId: 'csm-forgefiend',
      modelCount: 1,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: { 'ff-guns': 'hades' },
      modelSelections: [{ modelIndex: 1, label: '鍛造魔獸', choices: {} }],
    },
    {
      instanceId: 'csm-1k-nemesis',
      unitId: 'csm-nemesis-claw',
      modelCount: 5,
      isWarlord: false,
      selectedDrones: [],
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, i) => ({
        modelIndex: i + 1,
        label: `復仇之爪 #${i + 1}`,
        choices: {},
      })),
    },
  ],
};
