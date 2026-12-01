import type { ArmyRoster, RosterUnit } from '../../types/schema.ts';

function smUnit(
  instanceId: string,
  unitId: string,
  modelCount: number,
  opts?: {
    isWarlord?: boolean;
    enhancementId?: string;
    unitWideChoices?: Record<string, string>;
    perModelChoices?: Record<string, string>;
    leaderChoice?: Record<string, string>;
  }
): RosterUnit {
  const unitWideChoices = opts?.unitWideChoices ?? {};
  const modelSelections = Array.from({ length: modelCount }, (_, idx) => ({
    modelIndex: idx + 1,
    label: idx === 0 && modelCount > 1 ? '軍士 #1' : `模型 #${idx + 1}`,
    choices: {
      ...(opts?.perModelChoices ?? {}),
      ...(idx === 0 ? opts?.leaderChoice ?? {} : {}),
    },
  }));
  return {
    instanceId,
    unitId,
    modelCount,
    isWarlord: Boolean(opts?.isWarlord),
    enhancementId: opts?.enhancementId,
    unitWideChoices,
    modelSelections,
    selectedDrones: [],
  };
}

/**
 * 1,000-pt Incursion Novice Starter (11E MFM v1.6 · 995 / 1,000 pts · 2 / 2 DP · 0 Errors).
 * Detachments: Assault Brethren (1 DP) + Tacticus Firestorm Force (1 DP) = 2 DP (legal for 1,000 pts!).
 * Showcases Leader + Support co-attachment, Battleline, Terminators (Deep Strike), Redemptor, Impulsor, Scouts & Outriders.
 */
export const STARTER_1000_SM_ROSTER: ArmyRoster = {
  id: 'sm-11e-starter-1000',
  name: '星際戰士・1,000 分新手入門編制 (突擊兄弟會＋戰術火網)',
  factionId: 'space-marines',
  battleSize: 'incursion',
  selectedDetachmentIds: ['sm-assault-brethren', 'sm-tacticus-firestorm-force'],
  selectedDisposition: 'take-and-hold',
  units: [
    smUnit('sm1k-cap', 'sm-captain', 1, {
      isWarlord: true,
      enhancementId: 'enh-sm-imperiums-sword',
      unitWideChoices: { 'opt-cap-melee': 'ch-cap-pfist' },
    }), // 90 + 20 = 110
    smUnit('sm1k-lt', 'sm-lieutenant', 1, {
      unitWideChoices: { 'opt-lt-melee': 'ch-lt-mcpw' },
    }), // 50
    smUnit('sm1k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }), // 85
    smUnit('sm1k-aint', 'sm-assault-intercessor-squad', 5, {
      leaderChoice: { 'opt-aint-sgt': 'ch-aint-pf' },
    }), // 85
    smUnit('sm1k-bgv', 'sm-bladeguard-veteran-squad', 3), // 90
    smUnit('sm1k-term', 'sm-terminator-squad', 5, {
      unitWideChoices: { 'opt-term-heavy': 'ch-term-ac' },
    }), // 190
    smUnit('sm1k-red', 'sm-redemptor-dreadnought', 1, {
      unitWideChoices: { 'opt-red-main': 'ch-red-hogc' },
    }), // 170
    smUnit('sm1k-imp', 'sm-impulsor', 1, {
      unitWideChoices: { 'opt-imp-roof': 'ch-imp-shield' },
    }), // 70
    smUnit('sm1k-sct', 'sm-scout-squad', 5), // 65
    smUnit('sm1k-out', 'sm-outrider-squad', 3, {
      leaderChoice: { 'opt-out-sgt': 'ch-out-th' },
    }), // 80
  ],
  updatedAt: '2026-12-01T15:20:00Z',
};

/**
 * 2,000-pt Strike Force Default Roster (11E MFM v1.6 · 1,995 / 2,000 pts · 3 / 3 DP · 0 Errors).
 * Detachment: Gladius Task Force (3 DP) — balanced all-rounder ideal for learning 11E Space Marines.
 * Showcases Captain + Lieutenant (Support), Gravis Captain + Eradicators, Terminators + Land Raider,
 * Impulsor, Redemptor (Macro Plasma +10), Ballistus, Gladiator Lancer, Infiltrators & Scouts.
 */
export const DEFAULT_SM_ROSTER: ArmyRoster = {
  id: 'sm-11e-gladius-2000',
  name: '星際戰士・短劍特遣隊 2,000 分標準編制',
  factionId: 'space-marines',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['sm-gladius-task-force'],
  selectedDisposition: 'take-and-hold',
  units: [
    smUnit('sm2k-cap', 'sm-captain', 1, {
      isWarlord: true,
      enhancementId: 'enh-sm-adept-of-the-codex',
      unitWideChoices: { 'opt-cap-melee': 'ch-cap-pfist' },
    }), // 90 + 20 = 110
    smUnit('sm2k-capg', 'sm-captain-gravis', 1, {
      enhancementId: 'enh-sm-artificer-armour',
    }), // 90 + 15 = 105
    smUnit('sm2k-lt', 'sm-lieutenant', 1, {
      enhancementId: 'enh-sm-laurels-of-triumph',
      unitWideChoices: { 'opt-lt-melee': 'ch-lt-mcpw' },
    }), // 50 + 20 = 70
    smUnit('sm2k-int', 'sm-intercessor-squad', 5, {
      leaderChoice: { 'opt-int-sgt': 'ch-int-sgt-pf' },
    }), // 85
    smUnit('sm2k-aint', 'sm-assault-intercessor-squad', 5, {
      leaderChoice: { 'opt-aint-sgt': 'ch-aint-pf' },
    }), // 85
    smUnit('sm2k-bgv', 'sm-bladeguard-veteran-squad', 6), // 180
    smUnit('sm2k-hb', 'sm-hellblaster-squad', 5), // 115
    smUnit('sm2k-erad', 'sm-eradicator-squad-melta-rifles', 3), // 100
    smUnit('sm2k-term', 'sm-terminator-squad', 5, {
      unitWideChoices: { 'opt-term-heavy': 'ch-term-ac' },
    }), // 190
    smUnit('sm2k-infil', 'sm-infiltrator-squad', 5), // 85
    smUnit('sm2k-sct', 'sm-scout-squad', 5), // 65
    smUnit('sm2k-red', 'sm-redemptor-dreadnought', 1, {
      unitWideChoices: { 'opt-red-main': 'ch-red-mpi' },
    }), // 170 + 10 = 180
    smUnit('sm2k-bal', 'sm-ballistus-dreadnought', 1), // 150
    smUnit('sm2k-lan', 'sm-gladiator-lancer', 1), // 160
    smUnit('sm2k-lr', 'sm-land-raider', 1), // 245
    smUnit('sm2k-imp', 'sm-impulsor', 1, {
      unitWideChoices: { 'opt-imp-roof': 'ch-imp-shield' },
    }), // 70
  ],
  updatedAt: '2026-12-01T15:20:00Z',
};

/**
 * Intentionally invalid demo roster (tests Doctrines Unique Tag conflict + Mixed Chapters guard).
 */
export const VALIDATION_DEMO_SM_ROSTER: ArmyRoster = {
  id: 'sm-11e-validation-demo',
  name: '星際戰士・防呆檢核示範（互斥分遣隊＋混搭戰團）',
  factionId: 'space-marines',
  battleSize: 'strike-force',
  selectedDetachmentIds: ['sm-assault-brethren', 'sm-tactical-brethren'],
  units: [
    smUnit('smval-cal', 'sm-marneus-calgar', 1, { isWarlord: true }),
    smUnit('smval-vulk', 'sm-vulkan-hestan', 1),
    smUnit('smval-int', 'sm-intercessor-squad', 5),
  ],
  updatedAt: '2026-12-01T15:20:00Z',
};
