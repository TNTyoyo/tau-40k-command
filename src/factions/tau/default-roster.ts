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
      {
        instanceId: 'init-enforcer',
        unitId: 'tau-enforcer',
        modelCount: 1,
        isWarlord: false,
        enhancementId: 'enh-precision-patient',
        unitWideChoices: {},
        modelSelections: [
          {
            modelIndex: 1,
            label: '執法者戰鬥服指揮官 #1',
            choices: {
              'opt-enf-hp-1': 'enf-cyclic',
              'opt-enf-hp-2': 'enf-fusion',
              'opt-enf-hp-3': 'enf-fusion',
              'opt-enf-hp-4': 'enf-shield-gen',
            },
          },
        ],
        selectedDrones: ['shield', 'shield'],
      },
      {
        instanceId: 'init-sunforge',
        unitId: 'tau-crisis-sunforge',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: n === 1 ? "隊長 Shas'vre #1" : `危機陽鍛戰鬥服 #${n}`,
          choices: {},
        })),
        selectedDrones: ['shield', 'shield', 'marker'],
      },
      {
        instanceId: 'init-fireblade-2',
        unitId: 'tau-fireblade',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '火刃首領 #2', choices: {} }],
        selectedDrones: ['gun', 'gun'],
      },
      {
        instanceId: 'init-breachers-2',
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
        instanceId: 'init-devilfish-2',
        unitId: 'tau-devilfish',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-df-secondary': 'ch-df-sms', 'opt-df-seekers': 'ch-df-seeker-2' },
        modelSelections: [{ modelIndex: 1, label: '魔鬼魚運輸艇 #2', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'init-stealth-2',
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
        instanceId: 'init-riptide-2',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [{ modelIndex: 1, label: '激流戰鬥服 #2', choices: {} }],
        selectedDrones: ['missile', 'missile'],
      },
      {
        instanceId: 'init-ghostkeel',
        unitId: 'tau-ghostkeel',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {
          'opt-gk-main': 'ch-gk-ion',
          'opt-gk-sec': 'ch-gk-twin-fusion',
          'opt-gk-bss': 'ch-gk-bss-yes',
        },
        modelSelections: [{ modelIndex: 1, label: '鬼船戰鬥服 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'init-broadside',
        unitId: 'tau-broadside',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `舷砲戰鬥服 #${n}`,
          choices: {
            'opt-bs-main': 'ch-bs-rail',
            'opt-bs-sec': 'ch-bs-sms',
            'opt-bs-aux': 'ch-bs-seeker',
          },
        })),
        selectedDrones: ['missile', 'missile', 'missile', 'missile'],
      },
      {
        instanceId: 'init-vespid',
        unitId: 'tau-vespid',
        modelCount: 5,
        isWarlord: false,
        unitWideChoices: { 'opt-vp-drone': 'ch-vp-drone-none' },
        modelSelections: [1, 2, 3, 4, 5].map((n) => ({
          modelIndex: n,
          label: n === 1 ? '蜂群領袖 #1' : `胡蜂刺翼 #${n}`,
          choices: { 'opt-vp-special': 'ch-vp-blaster' },
        })),
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_TAU_ROSTER: ArmyRoster = createDefaultTauRoster();

/**
 * 1,000-pt Incursion novice quick-start roster for T'au Empire:
 * - Detachment: Kauyon (2 / 2 DP)
 * - 100% 11e legal (<= 1,000 pts, 0 errors, balanced Observer + Hammer + Objective units)
 */
export function createStarter1000TauRoster(): ArmyRoster {
  return {
    id: 'tau-starter-1000',
    name: '鈦帝國・1,000 分新手快速開局（考雍）',
    factionId: 'tau',
    battleSize: 'incursion',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        instanceId: 'tau1k-coldstar',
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
        instanceId: 'tau1k-fireblade',
        unitId: 'tau-fireblade',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '火刃首領 #1', choices: {} }],
        selectedDrones: ['gun', 'gun'],
      },
      {
        instanceId: 'tau1k-breachers',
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
        instanceId: 'tau1k-devilfish',
        unitId: 'tau-devilfish',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '魔鬼魚運輸艇 #1', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'tau1k-fireknife',
        unitId: 'tau-crisis-fireknife',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: n === 1 ? "隊長 Shas'vre #1" : `危機炎刃戰鬥服 #${n}`,
          choices: { 'opt-fk-hp-1': 'ch-fk-plasma', 'opt-fk-hp-2': 'ch-fk-plasma' },
        })),
        selectedDrones: ['shield', 'marker', 'gun'],
      },
      {
        instanceId: 'tau1k-stealth',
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
        instanceId: 'tau1k-pathfinders',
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
        instanceId: 'tau1k-riptide',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [{ modelIndex: 1, label: '激流戰鬥服 #1', choices: {} }],
        selectedDrones: ['missile', 'missile'],
      },
      {
        instanceId: 'tau1k-broadside',
        unitId: 'tau-broadside',
        modelCount: 2,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [1, 2].map((n) => ({
          modelIndex: n,
          label: `舷砲戰鬥服 #${n}`,
          choices: {},
        })),
        selectedDrones: ['missile', 'missile'],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Explicit opt-in validation demo roster for T'au Empire (never loaded by default):
 * Demonstrates Farsight + Ethereal mutex conflict and DP limit overflow (5/3 DP).
 */
export function createValidationDemoTauRoster(): ArmyRoster {
  return {
    id: 'tau-validation-demo',
    name: '【防呆測試範例】遠見＋以太互斥＆超 DP 示範',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-montka', 'tau-kauyon'],
    units: [
      {
        instanceId: 'demo-farsight',
        unitId: 'tau-farsight',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '指揮官遠見', choices: {} }],
        selectedDrones: [],
      },
      {
        instanceId: 'demo-ethereal',
        unitId: 'tau-ethereal',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '以太', choices: {} }],
        selectedDrones: [],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export const STARTER_1000_TAU_ROSTER: ArmyRoster = createStarter1000TauRoster();
export const VALIDATION_DEMO_TAU_ROSTER: ArmyRoster = createValidationDemoTauRoster();
