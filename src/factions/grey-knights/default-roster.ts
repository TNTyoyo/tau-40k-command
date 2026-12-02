import type { ArmyRoster } from '../../types/schema.ts';

/**
 * Default 2,000-pt Strike Force 11E Grey Knights Roster (Warpbane Task Force · 3/3 DP).
 * Exact MFM v1.6 points:
 *   Castellan Crowe (Warlord) = 105
 *   Grand Master Voldus = 130
 *   Grand Master in Nemesis Dreadknight #1 (210 + Heavy Psycannon 15 + Sublimator 15) + Paragon of Sanctity (10) = 250
 *   Grand Master in Nemesis Dreadknight #2 (210 + Heavy Psycannon 15 + Sublimator 15) + Mandulian Reliquary (20) = 260
 *   Brotherhood Librarian (95) + Phial of the Abyss (15) = 110
 *   Purifier Squad #1 (10m) = 290
 *   Purifier Squad #2 (5m) = 145
 *   Brotherhood Terminator Squad (5m=185 + 1x Psycannon +5) = 190
 *   Paladin Squad (5m=230 + 3x Psycannon +15) = 245
 *   Strike Squad (5m) = 125
 *   Interceptor Squad (5m) = 135
 *   Total = 1,985 / 2,000 pts (0 errors, 3/4 Enhancements, 3/3 DP).
 */
export const DEFAULT_GK_ROSTER: ArmyRoster = {
  id: 'roster-gk-default-2000',
  name: '灰騎士・泰坦銀刃災厄特遣隊 (2,000 pts)',
  factionId: 'grey-knights',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['gk-warpbane-task-force'],
  units: [
    {
      instanceId: 'gk-u1-crowe',
      unitId: 'gk-castellan-crowe',
      modelCount: 1,
      isWarlord: true,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '堡主・克羅威', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u2-voldus',
      unitId: 'gk-grand-master-voldus',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '大導師・沃爾杜斯', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u3-gmndk-1',
      unitId: 'gk-grand-master-dreadknight',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'gk-enh-paragon-of-sanctity',
      unitWideChoices: { 'opt-gk-gmndk-melee': 'hammer', 'opt-gk-gmndk-ranged': 'hpsyc-sub' },
      modelSelections: [{ modelIndex: 1, label: '無畏騎士大導師 #1', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u4-gmndk-2',
      unitId: 'gk-grand-master-dreadknight',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'gk-enh-mandulian-reliquary',
      unitWideChoices: { 'opt-gk-gmndk-melee': 'hammer', 'opt-gk-gmndk-ranged': 'hpsyc-sub' },
      modelSelections: [{ modelIndex: 1, label: '無畏騎士大導師 #2', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u5-librarian',
      unitId: 'gk-brotherhood-librarian',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'gk-enh-phial-of-the-abyss',
      unitWideChoices: { 'opt-gk-lib-gun': 'sb' },
      modelSelections: [{ modelIndex: 1, label: '兄弟會智庫館長', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u6-purifiers-10',
      unitId: 'gk-purifier-squad',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '烈焰騎士長' : `淨化者 #${idx + 1}`,
        choices: { 'opt-gk-pur-heavy': idx >= 6 ? 'inc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u7-purifiers-5',
      unitId: 'gk-purifier-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '烈焰騎士長' : `淨化者 #${idx + 1}`,
        choices: { 'opt-gk-pur-heavy': idx >= 3 ? 'inc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u8-terminators',
      unitId: 'gk-brotherhood-terminator-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '終結者正義使' : `兄弟會終結者 #${idx + 1}`,
        choices: { 'opt-gk-bt-heavy': idx === 4 ? 'psyc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u9-paladins',
      unitId: 'gk-paladin-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '聖騎士典範' : `聖騎士 #${idx + 1}`,
        choices: { 'opt-gk-pal-heavy': idx >= 2 ? 'psyc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u10-strike',
      unitId: 'gk-strike-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '正義使' : `突擊灰騎士 #${idx + 1}`,
        choices: { 'opt-gk-str-heavy': 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-u11-interceptors',
      unitId: 'gk-interceptor-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '攔截正義使' : `攔截灰騎士 #${idx + 1}`,
        choices: { 'opt-gk-int-heavy': 'sb' },
      })),
      selectedDrones: [],
    },
  ],
  updatedAt: '2026-12-02T00:00:00.000Z',
};

/**
 * Novice-friendly 1,000-pt Incursion 11E Grey Knights Starter (Warpbane Task Force · single 3 DP legal in 11E).
 * Exact MFM v1.6 points:
 *   Castellan Crowe (Warlord) = 105
 *   Brother-Captain (100) + Radiant Champion (15) = 115
 *   Purifier Squad (10m) = 290
 *   Paladin Squad (5m=230 + 1x Psycannon +5) = 235
 *   Strike Squad (5m) = 125
 *   Venerable Dreadnought = 130
 *   Total = 1,000 / 1,000 pts (0 errors, 1/2 Enhancements).
 */
export const STARTER_1000_GK_ROSTER: ArmyRoster = {
  id: 'roster-gk-starter-1000',
  name: '灰騎士・新手 1,000 分聖化淨化核心',
  factionId: 'grey-knights',
  battleSize: 'incursion',
  selectedDetachmentIds: ['gk-warpbane-task-force'],
  units: [
    {
      instanceId: 'gk-1k-u1-crowe',
      unitId: 'gk-castellan-crowe',
      modelCount: 1,
      isWarlord: true,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '堡主・克羅威', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-1k-u2-captain',
      unitId: 'gk-brother-captain',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'gk-enh-radiant-champion',
      unitWideChoices: { 'opt-gk-bc-ranged': 'psyc' },
      modelSelections: [{ modelIndex: 1, label: '兄弟會連長', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'gk-1k-u3-purifiers',
      unitId: 'gk-purifier-squad',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '烈焰騎士長' : `淨化者 #${idx + 1}`,
        choices: { 'opt-gk-pur-heavy': idx >= 6 ? 'inc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-1k-u4-paladins',
      unitId: 'gk-paladin-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '聖騎士典範' : `聖騎士 #${idx + 1}`,
        choices: { 'opt-gk-pal-heavy': idx === 4 ? 'psyc' : 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-1k-u5-strike',
      unitId: 'gk-strike-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '正義使' : `突擊灰騎士 #${idx + 1}`,
        choices: { 'opt-gk-str-heavy': 'sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'gk-1k-u6-dread',
      unitId: 'gk-venerable-dreadnought',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: { 'opt-gk-vd-main': 'las', 'opt-gk-vd-aux': 'sb' },
      modelSelections: [{ modelIndex: 1, label: '榮耀無畏機甲', choices: {} }],
      selectedDrones: [],
    },
  ],
  updatedAt: '2026-12-02T00:00:00.000Z',
};
