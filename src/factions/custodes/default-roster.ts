import type { ArmyRoster } from '../../types/schema.ts';

/**
 * Exact 2,000 / 2,000 pts Adeptus Custodes 11th Edition Starter Roster:
 * - Detachment: Guardians of the Throne (3 / 3 DP)
 * - 11 Units (8 ADEPTUS CUSTODES + 3 ANATHEMA PSYKANA)
 * - 2 / 4 Enhancements (Castellan's Mark +25, Bane of Abominations +20)
 * - Warlord: Trajann Valoris (SUPREME COMMANDER)
 * - 0 validation errors
 */
export function createDefaultCustodesRoster(): ArmyRoster {
  return {
    id: 'custodes-starter-2000',
    name: '帝皇禁軍・王座守護者 2,000 分範本',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-guardians-of-the-throne'],
    units: [
      {
        instanceId: 'cust-init-trajann',
        unitId: 'cust-trajann-valoris',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '圖拉真・瓦洛里斯', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-bc',
        unitId: 'cust-blade-champion',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-cust-castellans-mark',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '劍刃冠軍 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-sca',
        unitId: 'cust-shield-captain-allarus',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-cust-bane-abominations',
        unitWideChoices: { 'opt-cust-sca-weapon': 'ch-sca-spear' },
        modelSelections: [{ modelIndex: 1, label: '阿拉魯斯盾牌連長 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-cg',
        unitId: 'cust-custodian-guard',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-cg-vexilla': 'ch-cg-vex-yes' },
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `禁軍衛隊 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-sg',
        unitId: 'cust-sentinel-guard',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-sg-vexilla': 'ch-sg-vex-yes' },
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `哨兵衛隊 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-wardens',
        unitId: 'cust-wardens',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-wd-vexilla': 'ch-wd-vex-yes' },
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `禁軍看守者 #${n}`,
          choices: { 'opt-cust-wd-weapon': 'ch-wd-spear' },
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-allarus',
        unitId: 'cust-allarus',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-al-vexilla': 'ch-al-vex-yes' },
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `阿拉魯斯終結者 #${n}`,
          choices: { 'opt-cust-al-weapon': 'ch-al-spear' },
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-praetors',
        unitId: 'cust-vertus-praetors',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `維圖斯禁衛騎士 #${n}`,
          choices: { 'opt-cust-vp-ranged': 'ch-vp-salvo' },
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-pros-5',
        unitId: 'cust-prosecutors',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: `檢察官 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-pros-4',
        unitId: 'cust-prosecutors',
        modelCount: 4,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4].map((n) => ({
          modelIndex: n,
          label: `檢察官 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-witch-5',
        unitId: 'cust-witchseekers',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: `獵巫者 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_CUSTODES_ROSTER: ArmyRoster = createDefaultCustodesRoster();

/**
 * 1,000-pt Incursion novice quick-start roster for Adeptus Custodes:
 * - Detachment: Emperor's Chosen (1 / 2 DP, [Shield Host])
 * - 7 Units (4 ADEPTUS CUSTODES + 3 ANATHEMA PSYKANA)
 * - 990 / 1,000 pts, 1 / 2 Enhancements (Radiant Mantle +40), 0 errors
 */
export function createStarter1000CustodesRoster(): ArmyRoster {
  return {
    id: 'custodes-starter-1000',
    name: '帝皇禁軍・1,000 分新手快速開局（帝皇選民）',
    factionId: 'adeptus-custodes',
    battleSize: 'incursion',
    selectedDetachmentIds: ['cust-emperors-chosen'],
    units: [
      {
        instanceId: 'cust1k-bc',
        unitId: 'cust-blade-champion',
        modelCount: 1,
        isWarlord: true,
        enhancementId: 'enh-cust-radiant-mantle',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '劍刃冠軍 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-cg',
        unitId: 'cust-custodian-guard',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-cg-vexilla': 'ch-cg-vex-yes' },
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `禁軍衛隊 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-wardens',
        unitId: 'cust-wardens',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-wd-vexilla': 'ch-wd-vex-yes' },
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `禁軍看守者 #${n}`,
          choices: { 'opt-cust-wd-weapon': 'ch-wd-spear' },
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-allarus',
        unitId: 'cust-allarus',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: { 'opt-cust-al-vexilla': 'ch-al-vex-yes' },
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `阿拉魯斯終結者 #${n}`,
          choices: { 'opt-cust-al-weapon': 'ch-al-spear' },
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-pros-5',
        unitId: 'cust-prosecutors',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: `檢察官 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-pros-4',
        unitId: 'cust-prosecutors',
        modelCount: 4,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4].map((n) => ({
          modelIndex: n,
          label: `檢察官 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust1k-witch-5',
        unitId: 'cust-witchseekers',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: `獵巫者 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Explicit opt-in validation demo roster for Adeptus Custodes (never loaded by default):
 * Demonstrates Unique: [Shield Host] mutex conflict and Trajann Supreme Commander Warlord requirement.
 */
export function createValidationDemoCustodesRoster(): ArmyRoster {
  return {
    id: 'custodes-validation-demo',
    name: '【防呆測試範例】雙盾衛互斥＆圖拉真非戰帥示範',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-aquilan-shield', 'cust-dread-host'],
    units: [
      {
        instanceId: 'demo-trajann',
        unitId: 'cust-trajann-valoris',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '圖拉真・瓦洛里斯', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'demo-bc',
        unitId: 'cust-blade-champion',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '劍刃冠軍 #1', choices: {} }],
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const STARTER_1000_CUSTODES_ROSTER: ArmyRoster = createStarter1000CustodesRoster();
export const VALIDATION_DEMO_CUSTODES_ROSTER: ArmyRoster = createValidationDemoCustodesRoster();
