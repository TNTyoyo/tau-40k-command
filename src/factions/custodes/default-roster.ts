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
