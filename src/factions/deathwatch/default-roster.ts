import type { ArmyRoster } from '../../types/schema.ts';

/**
 * Default 2,000-pt Strike Force 11E Deathwatch Roster (Black Spear Task Force · 3/3 DP).
 * Exact MFM v1.6 points:
 *   Watch Master (105) + Tome of Ectoclades (15) = 120
 *   Watch Captain Artemis = 75
 *   Captain in Gravis Armour (90) + Beacon Angelis (25) = 115
 *   Captain in Terminator Armour (90) + Thief of Secrets (10) = 100
 *   Deathwatch Veterans (10m) = 220
 *   Decimus Kill Team (5m) = 110
 *   Fortis Kill Team (10m) = 210
 *   Indomitor Kill Team (10m) = 280
 *   Spectrus Kill Team (10m) = 185
 *   Deathwatch Terminator Squad (5m=190 + 3x Cyclone +30 + 3x Storm Shield +15) = 235
 *   Corvus Blackstar = 180
 *   Gladiator Lancer = 160
 *   Total = 1,990 / 2,000 pts (0 errors, 3/4 Enhancements, 3/3 DP).
 */
export const DEFAULT_DW_ROSTER: ArmyRoster = {
  id: 'roster-dw-default-2000',
  name: '死亡守望・黑矛異形獵殺特遣隊 (2,000 pts)',
  factionId: 'deathwatch',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['dw-black-spear-task-force'],
  units: [
    {
      instanceId: 'dw-u1-watch-master',
      unitId: 'dw-watch-master',
      modelCount: 1,
      isWarlord: true,
      enhancementId: 'enh-dw-tome-of-ectoclades',
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '守望大師', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u2-artemis',
      unitId: 'dw-watch-captain-artemis',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '守望連長・阿爾忒彌斯', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u3-gravis-cap',
      unitId: 'sm-captain-gravis',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'enh-dw-beacon-angelis',
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '重甲連長', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u4-term-cap',
      unitId: 'sm-captain-terminator',
      modelCount: 1,
      isWarlord: false,
      enhancementId: 'enh-dw-thief-of-secrets',
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '終結者連長', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u5-veterans',
      unitId: 'dw-deathwatch-veterans',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: {
        'opt-dw-vet-sgt-melee': 'xeno',
        'opt-dw-vet-heavy': 'frag-hth',
      },
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '守望軍士' : `死亡守望老兵 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u6-decimus',
      unitId: 'dw-decimus-kill-team',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: {
        'opt-dw-dec-gravis': 'ihb',
        'opt-dw-dec-plasma': 'stalker',
      },
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '殺戮小隊軍士' : `德西姆斯隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u7-fortis',
      unitId: 'dw-fortis-kill-team',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: `堅盾隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u8-indomitor',
      unitId: 'dw-indomitor-kill-team',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-ind-gauntlets': 'bolt' },
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: `不屈重甲隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u9-spectrus',
      unitId: 'dw-spectrus-kill-team',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-spec-elim': 'las' },
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: `幽影偵察隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u10-terminators',
      unitId: 'dw-terminator-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-term-heavy': 'cml-3' },
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '終結者軍士' : `死亡守望終結者 #${idx + 1}`,
        choices: { 'opt-dw-term-shield': idx < 3 ? 'th-ss' : 'pf-sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u11-corvus',
      unitId: 'dw-corvus-blackstar',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-cb-main': 'las', 'opt-dw-cb-wing': 'rocket' },
      modelSelections: [{ modelIndex: 1, label: '渡鴉黑星戰機', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-u12-lancer',
      unitId: 'sm-gladiator-lancer',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '角鬥士槍騎兵', choices: {} }],
      selectedDrones: [],
    },
  ],
  updatedAt: '2026-12-02T00:00:00.000Z',
};

/**
 * Novice-friendly 1,000-pt Incursion 11E Deathwatch Starter (Black Spear Task Force · single 3 DP legal in 11E).
 * Exact MFM v1.6 points:
 *   Watch Master (105) + Tome of Ectoclades (15) = 120
 *   Watch Captain Artemis = 75
 *   Deathwatch Veterans (5m) = 115
 *   Decimus Kill Team (5m) = 110
 *   Deathwatch Terminator Squad (5m=190 + 3x Cyclone +30) = 220
 *   Indomitor Kill Team (10m) = 280
 *   Impulsor = 70
 *   Total = 990 / 1,000 pts (0 errors, 1/2 Enhancements).
 */
export const STARTER_1000_DW_ROSTER: ArmyRoster = {
  id: 'roster-dw-starter-1000',
  name: '死亡守望・新手 1,000 分黑矛精銳編隊',
  factionId: 'deathwatch',
  battleSize: 'incursion',
  selectedDetachmentIds: ['dw-black-spear-task-force'],
  units: [
    {
      instanceId: 'dw-1k-u1-watch-master',
      unitId: 'dw-watch-master',
      modelCount: 1,
      isWarlord: true,
      enhancementId: 'enh-dw-tome-of-ectoclades',
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '守望大師', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u2-artemis',
      unitId: 'dw-watch-captain-artemis',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '守望連長・阿爾忒彌斯', choices: {} }],
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u3-veterans',
      unitId: 'dw-deathwatch-veterans',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-vet-sgt-melee': 'xeno', 'opt-dw-vet-heavy': 'frag-hth' },
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '守望軍士' : `死亡守望老兵 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u4-decimus',
      unitId: 'dw-decimus-kill-team',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-dec-gravis': 'ihb', 'opt-dw-dec-plasma': 'stalker' },
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '殺戮小隊軍士' : `德西姆斯隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u5-terminators',
      unitId: 'dw-terminator-squad',
      modelCount: 5,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-term-heavy': 'cml-3' },
      modelSelections: Array.from({ length: 5 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: idx === 0 ? '終結者軍士' : `死亡守望終結者 #${idx + 1}`,
        choices: { 'opt-dw-term-shield': 'pf-sb' },
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u6-indomitor',
      unitId: 'dw-indomitor-kill-team',
      modelCount: 10,
      isWarlord: false,
      unitWideChoices: { 'opt-dw-ind-gauntlets': 'bolt' },
      modelSelections: Array.from({ length: 10 }, (_, idx) => ({
        modelIndex: idx + 1,
        label: `不屈重甲隊員 #${idx + 1}`,
        choices: {},
      })),
      selectedDrones: [],
    },
    {
      instanceId: 'dw-1k-u7-impulsor',
      unitId: 'sm-impulsor',
      modelCount: 1,
      isWarlord: false,
      unitWideChoices: {},
      modelSelections: [{ modelIndex: 1, label: '衝擊者運輸車', choices: {} }],
      selectedDrones: [],
    },
  ],
  updatedAt: '2026-12-02T00:00:00.000Z',
};
