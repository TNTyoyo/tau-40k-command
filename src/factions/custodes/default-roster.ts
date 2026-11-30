import type { ArmyRoster } from '../../types/schema.ts';

export function createDefaultCustodesRoster(): ArmyRoster {
  return {
    id: 'custodes-starter-2000',
    name: '帝皇禁軍・王座守護者先鋒',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-guardians-of-the-throne'],
    units: [
      {
        instanceId: 'cust-init-sc',
        unitId: 'cust-shield-captain',
        modelCount: 1,
        isWarlord: true,
        enhancementId: 'enh-cust-castellans-mark',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '盾衛隊長 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-cg-1',
        unitId: 'cust-custodian-guard',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: `禁軍衛隊 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
      {
        instanceId: 'cust-init-cg-2',
        unitId: 'cust-custodian-guard',
        modelCount: 4,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4].map((n) => ({
          modelIndex: n,
          label: `禁軍衛隊 #${n}`,
          choices: {},
        })),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_CUSTODES_ROSTER: ArmyRoster = createDefaultCustodesRoster();
