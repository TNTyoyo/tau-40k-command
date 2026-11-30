import type { ArmyRoster } from '../../types/schema.ts';

export function createDefaultTauRoster(): ArmyRoster {
  return {
    id: 'tau-starter-2000',
    name: '鈦帝國・考雍聯合特遣隊',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon', 'tau-advanced-acquisition'],
    units: [
      {
        instanceId: 'init-coldstar',
        unitId: 'tau-coldstar',
        modelCount: 1,
        isWarlord: true,
        enhancementId: 'enh-exemplar-kauyon',
        unitWideChoices: {},
        modelSelections: [
          {
            modelIndex: 1,
            label: '冷星戰鬥服指揮官 #1',
            choices: {
              'opt-cs-hp-1': 'cs-ho-burst',
              'opt-cs-hp-2': 'cs-cyclic',
              'opt-cs-hp-3': 'cs-missile',
              'opt-cs-hp-4': 'cs-shield-gen',
            },
          },
        ],
        selectedDrones: ['shield', 'shield'],
      },
      {
        instanceId: 'init-fireblade',
        unitId: 'tau-fireblade',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-solid-image',
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '火刃首領 #1', choices: {} }],
        selectedDrones: ['gun', 'gun'],
      },
      {
        instanceId: 'init-breachers',
        unitId: 'tau-breachers',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: Array.from({ length: 10 }, (_, i) => ({
          modelIndex: i + 1,
          label: i === 0 ? "隊長 Shas'ui #1" : `攻堅小隊 #${i + 1}`,
          choices: {},
        })),
        selectedDrones: ['guardian', 'gun'],
      },
      {
        instanceId: 'init-devilfish',
        unitId: 'tau-devilfish',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '魔鬼魚運輸艇 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'init-fireknife',
        unitId: 'tau-crisis-fireknife',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: n === 1 ? "隊長 Shas'vre #1" : `危機炎刃戰鬥服 #${n}`,
          choices: { 'opt-fk-hp-1': 'ch-fk-missile', 'opt-fk-hp-2': 'ch-fk-missile' },
        })),
        selectedDrones: ['shield', 'marker', 'gun'],
      },
      {
        instanceId: 'init-stealth',
        unitId: 'tau-stealth',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: n === 1 ? "隊長 Shas'vre #1" : `隱形戰鬥服 #${n}`,
          choices: { 'opt-sb-weapon': n === 1 ? 'ch-sb-fusion' : 'ch-sb-burst' },
        })),
        selectedDrones: ['marker', 'gun'],
      },
      {
        instanceId: 'init-pathfinders',
        unitId: 'tau-pathfinders',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: { 'opt-pf-spec-drone': 'ch-pf-recon' },
        modelSelections: Array.from({ length: 10 }, (_, i) => ({
          modelIndex: i + 1,
          label: i === 0 ? "隊長 Shas'ui #1" : `探路者 #${i + 1}`,
          choices: {
            'opt-pf-special': i >= 7 ? 'ch-pf-rail' : 'ch-pf-carbine',
            'opt-pf-gl': i === 1 ? 'ch-pf-gl-yes' : 'ch-pf-gl-none',
          },
        })),
        selectedDrones: ['gun', 'shield'],
      },
      {
        instanceId: 'init-riptide',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [{ modelIndex: 1, label: '激流戰鬥服 #1', choices: {} }],
        selectedDrones: ['missile', 'missile'],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_TAU_ROSTER: ArmyRoster = createDefaultTauRoster();
