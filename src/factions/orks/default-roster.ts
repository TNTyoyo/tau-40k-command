import type { ArmyRoster } from '../../types/schema.ts';

function makeModels(count: number, leaderLabel: string, memberPrefix: string, choices: Record<string, string> = {}) {
  return Array.from({ length: count }, (_, i) => ({
    modelIndex: i + 1,
    label: i === 0 && count > 1 ? leaderLabel : `${memberPrefix} #${i + 1}`,
    choices: { ...choices },
  }));
}

/**
 * 2,000-pt Strike Force default starter roster for Orks (11th Edition Codex, MFM v1.6):
 * - Detachment: War Horde (3 / 3 DP)
 * - Exact total: 1,990 / 2,000 pts, 0 errors, 0 repetition tax penalties, Ghazghkull Thraka as Warlord
 */
export function createDefaultOrksRoster(): ArmyRoster {
  return {
    id: 'orks-starter-2000',
    name: '歐克蠻人・加茲庫爾戰爭部落（2,000 分範本）',
    factionId: 'orks',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['orks-war-horde'],
    units: [
      {
        instanceId: 'ork2k-ghaz',
        unitId: 'ork-ghazghkull-thraka',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '加茲庫爾・斯拉卡 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-warboss',
        unitId: 'ork-warboss',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-ork-follow-me',
        unitWideChoices: {},
        modelSelections: [
          {
            modelIndex: 1,
            label: '戰爭老大 #1',
            choices: { 'opt-wb-ranged': 'ch-wb-kshoota', 'opt-wb-melee': 'ch-wb-pklaw' },
          },
        ],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-wbma',
        unitId: 'ork-warboss-mega-armour',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-ork-kunnin-brutal',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '兆甲戰爭老大 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-painboy',
        unitId: 'ork-painboy',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '痛醫小子 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-boyz-1',
        unitId: 'ork-boyz',
        modelCount: 20,
        isWarlord: false,
        unitWideChoices: { 'opt-boyz-loadout': 'ch-boyz-choppa', 'opt-boyz-nob': 'ch-boyz-nob-pklaw' },
        modelSelections: makeModels(20, '小隊老大 #1', '歐克小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-boyz-2',
        unitId: 'ork-boyz',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: { 'opt-boyz-loadout': 'ch-boyz-choppa', 'opt-boyz-nob': 'ch-boyz-nob-pklaw' },
        modelSelections: makeModels(10, '小隊老大 #1', '歐克小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-boyz-3',
        unitId: 'ork-boyz',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: { 'opt-boyz-loadout': 'ch-boyz-choppa', 'opt-boyz-nob': 'ch-boyz-nob-pklaw' },
        modelSelections: makeModels(10, '小隊老大 #1', '歐克小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-meganobz',
        unitId: 'ork-meganobz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '兆甲隊長 #1', '兆甲老大', { 'opt-mnobz-loadout': 'ch-mnobz-pklaw' }),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-nobz',
        unitId: 'ork-nobz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '老大隊長 #1', '大隻佬', { 'opt-nobz-melee': 'ch-nobz-pklaw' }),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-breaka',
        unitId: 'ork-breaka-boyz',
        modelCount: 6,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(6, '爆破老大 #1', '爆破小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-flashgitz',
        unitId: 'ork-flash-gitz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '船長 #1', '閃耀闊佬'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-gretchin',
        unitId: 'ork-gretchin',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(10, '屁精頭頭 #1', '屁精'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-stormboyz',
        unitId: 'ork-stormboyz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '風暴老大 #1', '風暴小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-trukk-1',
        unitId: 'ork-trukk',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克卡車 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-trukk-2',
        unitId: 'ork-trukk',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克卡車 #2', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-trukk-3',
        unitId: 'ork-trukk',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克卡車 #3', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-battlewagon',
        unitId: 'ork-battlewagon',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克戰鬥戰車 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork2k-deffkoptas',
        unitId: 'ork-deffkoptas',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(3, '領航員 #1', '死亡直升機'),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * 1,000-pt Incursion novice quick-start roster for Orks:
 * - Showcases 11e Incursion single 3-DP detachment exemption (War Horde solo = 0 errors!)
 * - Exact total: 975 / 1,000 pts, 0 errors, balanced Boyz + Trukks + Nobz + Meganobz + Scoring
 */
export function createStarter1000OrksRoster(): ArmyRoster {
  return {
    id: 'orks-starter-1000',
    name: '歐克蠻人・1,000 分新手快速開局（戰爭部落）',
    factionId: 'orks',
    battleSize: 'incursion',
    selectedDetachmentIds: ['orks-war-horde'],
    units: [
      {
        instanceId: 'ork1k-warboss',
        unitId: 'ork-warboss',
        modelCount: 1,
        isWarlord: true,
        enhancementId: 'enh-ork-follow-me',
        unitWideChoices: {},
        modelSelections: [
          {
            modelIndex: 1,
            label: '戰爭老大 #1',
            choices: { 'opt-wb-ranged': 'ch-wb-kshoota', 'opt-wb-melee': 'ch-wb-pklaw' },
          },
        ],
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-painboy',
        unitId: 'ork-painboy',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-ork-headwoppa',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '痛醫小子 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-boyz-1',
        unitId: 'ork-boyz',
        modelCount: 20,
        isWarlord: false,
        unitWideChoices: { 'opt-boyz-loadout': 'ch-boyz-choppa', 'opt-boyz-nob': 'ch-boyz-nob-pklaw' },
        modelSelections: makeModels(20, '小隊老大 #1', '歐克小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-boyz-2',
        unitId: 'ork-boyz',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: { 'opt-boyz-loadout': 'ch-boyz-choppa', 'opt-boyz-nob': 'ch-boyz-nob-pklaw' },
        modelSelections: makeModels(10, '小隊老大 #1', '歐克小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-nobz',
        unitId: 'ork-nobz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '老大隊長 #1', '大隻佬', { 'opt-nobz-melee': 'ch-nobz-pklaw' }),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-meganobz',
        unitId: 'ork-meganobz',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(3, '兆甲隊長 #1', '兆甲老大', { 'opt-mnobz-loadout': 'ch-mnobz-pklaw' }),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-trukk-1',
        unitId: 'ork-trukk',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克卡車 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-trukk-2',
        unitId: 'ork-trukk',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '歐克卡車 #2', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-gretchin',
        unitId: 'ork-gretchin',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(10, '屁精頭頭 #1', '屁精'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-stormboyz',
        unitId: 'ork-stormboyz',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(5, '風暴老大 #1', '風暴小子'),
        selectedDrones: [],
      },
      {
        instanceId: 'ork1k-deffkoptas',
        unitId: 'ork-deffkoptas',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: makeModels(3, '領航員 #1', '死亡直升機'),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Explicit opt-in validation demo roster for Orks (never loaded by default):
 * Demonstrates Ghazghkull Thraka Supreme Commander Warlord rule + Incursion 3DP+1DP overflow.
 */
export function createValidationDemoOrksRoster(): ArmyRoster {
  return {
    id: 'orks-validation-demo',
    name: '【防呆測試範例】加茲庫爾戰帥必選＆1000分超DP示範',
    factionId: 'orks',
    battleSize: 'incursion',
    selectedDetachmentIds: ['orks-war-horde', 'orks-green-tide'],
    units: [
      {
        instanceId: 'orkdemo-ghaz',
        unitId: 'ork-ghazghkull-thraka',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '加茲庫爾・斯拉卡 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'orkdemo-warboss',
        unitId: 'ork-warboss',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [
          {
            modelIndex: 1,
            label: '戰爭老大 #1',
            choices: { 'opt-wb-ranged': 'ch-wb-kshoota', 'opt-wb-melee': 'ch-wb-pklaw' },
          },
        ],
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_ORKS_ROSTER: ArmyRoster = createDefaultOrksRoster();
export const STARTER_1000_ORKS_ROSTER: ArmyRoster = createStarter1000OrksRoster();
export const VALIDATION_DEMO_ORKS_ROSTER: ArmyRoster = createValidationDemoOrksRoster();
