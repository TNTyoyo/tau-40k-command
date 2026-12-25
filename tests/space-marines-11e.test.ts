import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBattlePhase,
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import type { FactionConfig } from '../src/core/faction-config.ts';
import {
  FACTION_CONFIG_REGISTRY,
  FACTION_PLUGIN_REGISTRY,
  FACTION_REGISTRY,
  getFactionConfig,
  registerFactionConfig,
  resolveFactionConfig,
} from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  applyUnitEmbarkChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  activateCombatDoctrine,
  getCombatDoctrineAllowances,
  hasTranshumanStrategistWarlord,
} from '../src/factions/space-marines/combat-doctrines-engine.ts';
import {
  DEFAULT_SM_ROSTER,
  STARTER_1000_SM_ROSTER,
  VALIDATION_DEMO_SM_ROSTER,
} from '../src/factions/space-marines/default-roster.ts';
import { DEFAULT_ORKS_ROSTER } from '../src/factions/orks/default-roster.ts';
import type { ArmyRoster, UnitDatasheet } from '../src/types/schema.ts';

const smConfig = getFactionConfig('space-marines');
const sm = smConfig.baseline;
const smUnitMap = new Map(sm.units.map((u) => [u.id, u]));

test('Space Marines 11E #1: 87 non-Legends units (0 Legends like Tactical Squad/Razorback), 15 core detachments, 0-error 1k & 2k starters', () => {
  assert.equal(sm.units.length, 87);
  assert.equal(sm.detachments.length, 15);
  assert.equal(sm.units.filter((u) => u.isLegends).length, 0);

  // Confirm 11E retired Legends units are NOT in regular Space Marines pool
  const unitNames = new Set(sm.units.map((u) => u.nameEn.toLowerCase()));
  assert.equal(unitNames.has('tactical squad'), false);
  assert.equal(unitNames.has('razorback'), false);
  assert.equal(unitNames.has('devastator squad'), false);
  assert.equal(unitNames.has('suppressor squad'), false);

  // Confirm 11E Army Rule is Combat Doctrines (NOT 10E Oath of Moment)
  assert.match(sm.armyRuleNameEn, /Combat Doctrines/i);
  assert.ok(sm.armyRules?.some((r) => r.nameEn === 'Combat Doctrines'));
  assert.ok(sm.armyRules?.some((r) => r.nameEn === 'Transhuman Strategist'));

  // 1,000-pt Novice Starter & 2,000-pt Gladius Strike Force must both pass with 0 errors
  const eval1k = evaluateRoster(STARTER_1000_SM_ROSTER, sm, smConfig.validators);
  assert.equal(eval1k.isValid, true);
  assert.equal(eval1k.totalPoints, 990);
  assert.equal(eval1k.dpUsed, 2);

  const eval2k = evaluateRoster(DEFAULT_SM_ROSTER, sm, smConfig.validators);
  assert.equal(eval2k.isValid, true);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(eval2k.dpUsed, 3);

  // Validation demo roster triggers both Unique: Doctrines conflict AND Mixed Chapters guard
  const evalDemo = evaluateRoster(VALIDATION_DEMO_SM_ROSTER, sm, smConfig.validators);
  assert.equal(evalDemo.isValid, false);
  assert.ok(evalDemo.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'));
  assert.ok(evalDemo.issues.some((i) => i.code === 'SM_MIXED_CHAPTERS'));
});

test('Space Marines 11E #2: MFM v1.7 progressive repetition tax & wargear points (Redemptor, Terminator, Impulsor)', () => {
  const redDs = smUnitMap.get('sm-redemptor-dreadnought')!;
  const red1 = createDefaultRosterUnit(redDs);
  const red2 = { ...createDefaultRosterUnit(redDs), instanceId: 'red-2' };
  const red3 = {
    ...createDefaultRosterUnit(redDs),
    instanceId: 'red-3',
    unitWideChoices: { 'sm-redemptor-dreadnought-opt4': 'sm-redemptor-dreadnought-opt4-1' }, // +10 Macro Plasma
  };
  const cap = { ...createDefaultRosterUnit(smUnitMap.get('sm-captain')!), isWarlord: true };
  const roster: ArmyRoster = {
    id: 'sm-tax-test',
    name: 'Tax Test',
    factionId: 'space-marines',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['sm-gladius-task-force'],
    units: [cap, red1, red2, red3],
    updatedAt: '2026-12-09T00:00:00Z',
  };
  const summary = evaluateRoster(roster, sm, smConfig.validators);
  assert.equal(summary.unitPricing[red1.instanceId].totalPoints, 180);
  assert.equal(summary.unitPricing[red2.instanceId].totalPoints, 180);
  assert.equal(summary.unitPricing[red3.instanceId].basePoints, 180);
  assert.equal(summary.unitPricing[red3.instanceId].repetitionTax, 20); // 3rd+ copy = 200
  assert.equal(summary.unitPricing[red3.instanceId].wargearPoints, 10); // Macro Plasma +10
  assert.equal(summary.unitPricing[red3.instanceId].totalPoints, 210);
});

test('Space Marines 11E #3: Step 4 formation guardrails (Gravis Captain targets, Leader+Support, Terminator vs Impulsor/Land Raider, Deep Strike)', () => {
  const battle = createBattleFromRoster(DEFAULT_SM_ROSTER, sm);
  const byUnitId = (uid: string) => battle.liveUnits.find((u) => u.unitId === uid)!;

  // 1. Gravis Captain can ONLY attach to Gravis units (Eradicators), NEVER Intercessors / Bladeguard / Terminators
  const gravisCap = byUnitId('sm-captain-gravis');
  const gravisTargets = getEligibleBodyguardOptions(gravisCap, battle.liveUnits, smUnitMap);
  assert.deepEqual(
    gravisTargets.map((o) => o.bodyguard.unitId),
    ['sm-eradicator-squad-melta-rifles']
  );

  // 2. Captain (Leader) + Lieutenant (Support) can BOTH co-attach to Bladeguard Veteran Squad!
  const captain = byUnitId('sm-captain');
  const lt = byUnitId('sm-lieutenant');
  const bgv = byUnitId('sm-bladeguard-veteran-squad');
  const afterCap = applyLeaderAttachmentChange(battle.liveUnits, captain.instanceId, bgv.instanceId, smUnitMap, sm, DEFAULT_SM_ROSTER);
  const afterBoth = applyLeaderAttachmentChange(afterCap.units, lt.instanceId, bgv.instanceId, smUnitMap, sm, DEFAULT_SM_ROSTER);
  assert.equal(
    afterBoth.units.find((u) => u.instanceId === captain.instanceId)?.attachedToInstanceId,
    bgv.instanceId
  );
  assert.equal(
    afterBoth.units.find((u) => u.instanceId === lt.instanceId)?.attachedToInstanceId,
    bgv.instanceId
  );

  // 3. Terminator Squad (5m) CANNOT embark Impulsor, CAN embark Land Raider (occupying 5*2 = 10 / 14 slots)
  const term = byUnitId('sm-terminator-squad');
  const termTransports = getTransportOptionsForUnit(term, battle.liveUnits, smUnitMap);
  assert.deepEqual(
    termTransports.map((t) => t.transport.unitId),
    ['sm-land-raider']
  );
  assert.equal(termTransports[0].neededSlots, 10);
  assert.equal(termTransports[0].capacity, 14);
  assert.equal(termTransports[0].canFit, true);

  // Embark Terminators into Land Raider -> 10/14 used -> 5-man Intercessors (5 slots) cannot fit remaining 4 slots
  const lr = byUnitId('sm-land-raider');
  const afterTermEmbark = applyUnitEmbarkChange(
    battle.liveUnits,
    term.instanceId,
    lr.instanceId,
    smUnitMap
  );
  const ints = afterTermEmbark.units.find((u) => u.unitId === 'sm-intercessor-squad')!;
  const intTransports = getTransportOptionsForUnit(ints, afterTermEmbark.units, smUnitMap);
  const lrForInts = intTransports.find((t) => t.transport.unitId === 'sm-land-raider')!;
  const impForInts = intTransports.find((t) => t.transport.unitId === 'sm-impulsor')!;
  assert.equal(lrForInts.canFit, false);
  assert.equal(lrForInts.remainingSlots, 4);
  assert.equal(impForInts.canFit, true);
  assert.equal(impForInts.capacity, 7);

  // 4. Deep Strike gating: Terminator Squad eligible; Intercessor & Bladeguard NOT eligible
  assert.equal(evaluateDeepStrikeEligibility(term, battle.liveUnits, smUnitMap, sm, DEFAULT_SM_ROSTER).eligible, true);
  assert.equal(evaluateDeepStrikeEligibility(ints, battle.liveUnits, smUnitMap, sm, DEFAULT_SM_ROSTER).eligible, false);
  assert.equal(evaluateDeepStrikeEligibility(bgv, battle.liveUnits, smUnitMap, sm, DEFAULT_SM_ROSTER).eligible, false);
});

test('Space Marines 11E #4: Combat Doctrines engine (Gladius +1 flexible reuse, Brethren +1 specific, Command phase expiry, Transhuman Strategist)', () => {
  let battle = createBattleFromRoster(DEFAULT_SM_ROSTER, sm);
  assert.equal(hasTranshumanStrategistWarlord(battle, sm), true);

  // Gladius Task Force: 1 base each + 1 flexible reuse
  const gladiusAllow = getCombatDoctrineAllowances(['sm-gladius-task-force']);
  assert.deepEqual(gladiusAllow, { assault: 1, devastator: 1, tactical: 1, flexibleBonus: 1 });

  // Activate Assault Doctrine in R1
  const r1 = activateCombatDoctrine(battle, 'assault');
  assert.equal(r1.ok, true);
  assert.equal(r1.nextBattle.combatDoctrines?.activeDoctrine, 'assault');
  assert.equal(r1.nextBattle.combatDoctrines?.gladiusBonusUsed, false);

  // Activate Assault Doctrine a 2nd time via Gladius Codex Discipline flexible reuse
  const r2 = activateCombatDoctrine(r1.nextBattle, 'assault');
  assert.equal(r2.ok, true);
  assert.equal(r2.nextBattle.combatDoctrines?.usedCounts.assault, 2);
  assert.equal(r2.nextBattle.combatDoctrines?.gladiusBonusUsed, true);

  // 3rd Assault Doctrine blocked!
  const r3 = activateCombatDoctrine(r2.nextBattle, 'assault');
  assert.equal(r3.ok, false);

  // Advancing through mine phases -> opponent phases -> next mine Command phase clears activeDoctrine
  let cur = r1.nextBattle;
  for (let i = 0; i < 10; i++) {
    cur = advanceBattlePhase(cur);
  }
  assert.equal(cur.activeTurn, 'mine');
  assert.equal(cur.phase, 'command');
  assert.equal(cur.combatDoctrines?.activeDoctrine, null);

  // Assault Brethren grants 2 direct Assault uses
  const abAllow = getCombatDoctrineAllowances(['sm-assault-brethren']);
  assert.deepEqual(abAllow, { assault: 2, devastator: 1, tactical: 1, flexibleBonus: 0 });
});

test('Space Marines 11E #5: Chapter `extends: "space-marines"` inheritance architecture (addUnits, overrideUnits, excludeUnitIds, addDetachments, chapterRules)', () => {
  const mockChapterId = 'test-bt-chapter-extends';
  const customCrusaderUnit: UnitDatasheet = {
    id: 'bt-primaris-crusader-squad',
    nameEn: 'Crusader Squad',
    nameZh: '十字軍小隊',
    role: 'Battleline',
    maxCopies: 6,
    pointsTiers: [{ models: 10, basePoints: 150 }],
    stats: { m: '6"', t: 5, sv: '3+', w: 2, ld: '6+', oc: 2, baseSize: '32mm' },
    keywords: ['INFANTRY', 'BATTLELINE', 'IMPERIUM', 'TACTICUS'],
    factionKeywords: ['ADEPTUS ASTARTES', 'BLACK TEMPLARS'],
    rangedWeapons: [],
    meleeWeapons: [
      {
        id: 'bt-cs',
        nameEn: 'Astartes Chainsword',
        nameZh: '阿斯塔特鏈鋸劍',
        type: 'melee',
        range: 'Melee',
        attacks: '5',
        skill: '3+',
        strength: 5,
        ap: -1,
        damage: '1',
        keywords: [],
      },
    ],
    wargearOptions: [],
    abilities: [],
  };

  const mockChapterConfig: FactionConfig = {
    id: mockChapterId,
    extends: 'space-marines',
    excludeUnitIds: ['sm-librarian', 'sm-librarian-phobos', 'sm-librarian-terminator'],
    addUnits: [customCrusaderUnit],
    overrideUnits: [
      {
        id: 'sm-impulsor',
        nameZh: '黑色聖殿脈衝星運輸車',
      },
    ],
    addDetachments: [
      {
        id: 'bt-vow-sworn-crusaders',
        nameEn: 'Vow-sworn Crusaders',
        nameZh: '誓約十字軍',
        dpCost: 2,
        ruleName: 'Templar Vows',
        ruleNameZh: '聖殿誓言',
        ruleText: 'Select one Templar Vow at the start of the battle.',
        ruleTextZh: '開戰時擇一聖殿誓言全軍生效。',
        unlockedDispositions: ['Take and Hold'],
        enhancements: [],
        stratagems: [],
      },
    ],
    chapterRules: [
      {
        id: 'bt-rule-heirs-of-sigismund',
        nameEn: 'Heirs of Sigismund',
        nameZh: '西吉斯蒙德繼承者',
        textEn: 'Cannot include ADEPTUS ASTARTES PSYKER models.',
        textZh: '軍表不可編入任何星際戰士靈能者 (PSYKER) 模型。',
      },
    ],
    rulesetVersion: '11e',
    nameZh: '黑色聖殿（繼承測試）',
    nameEn: 'Black Templars (Test)',
    shortLabel: 'BT',
    defaultRoster: STARTER_1000_SM_ROSTER,
    searchPlaceholder: '搜尋黑色聖殿單位...',
    baseline: {
      factionId: mockChapterId,
      ruleset_version: '11e',
      nameEn: 'Black Templars (Test)',
      nameZh: '黑色聖殿（繼承測試）',
      isMockSample: true,
      dataVersion: '11e-test',
      lastSyncedAt: '2026-12-01T00:00:00Z',
      armyRuleNameEn: '',
      armyRuleTextEn: '',
      detachments: [],
      units: [],
    },
    units: [],
    detachments: [],
    enhancements: [],
    stratagems: [],
    metaLists: [],
    glossaryTips: {},
    validators: [],
    plugin: { factionId: mockChapterId, rulesetVersion: '11e' },
    armyRuleWidgets: [],
  };

  try {
    registerFactionConfig(mockChapterConfig);
    const resolved = resolveFactionConfig(mockChapterId);

    // 87 parent - 3 excluded Librarians + 1 Crusader Squad = 85 units
    assert.equal(resolved.units.length, 85);
    assert.equal(resolved.units.some((u) => u.id === 'sm-librarian'), false);
    assert.equal(resolved.units.some((u) => u.id === 'bt-primaris-crusader-squad'), true);

    // overrideUnits merged nameZh while preserving inherited transportRules (capacity 7)!
    const btImpulsor = resolved.units.find((u) => u.id === 'sm-impulsor')!;
    assert.equal(btImpulsor.nameZh, '黑色聖殿脈衝星運輸車');
    assert.equal(btImpulsor.transportRules?.capacity, 7);

    // 15 parent detachments + 1 Vow-sworn Crusaders = 16 detachments
    assert.equal(resolved.detachments.length, 16);
    assert.ok(resolved.detachments.some((d) => d.id === 'sm-gladius-task-force'));
    assert.ok(resolved.detachments.some((d) => d.id === 'bt-vow-sworn-crusaders'));

    // Inherited parent armyRules (Combat Doctrines) + appended chapterRules (Heirs of Sigismund)
    assert.ok(resolved.baseline.armyRules?.some((r) => r.id === 'sm-rule-combat-doctrines'));
    assert.ok(resolved.baseline.armyRules?.some((r) => r.id === 'bt-rule-heirs-of-sigismund'));

    // Automatic exclusion validator blocks bringing a Librarian
    const illegalRoster: ArmyRoster = {
      ...STARTER_1000_SM_ROSTER,
      factionId: mockChapterId,
      units: [
        ...STARTER_1000_SM_ROSTER.units.slice(0, 2),
        createDefaultRosterUnit(smUnitMap.get('sm-librarian')!),
      ],
    };
    const evalRes = evaluateRoster(illegalRoster, resolved.baseline, resolved.validators);
    assert.ok(evalRes.issues.some((i) => i.code === 'FACTION_EXCLUDED_UNIT'));
  } finally {
    delete FACTION_CONFIG_REGISTRY[mockChapterId];
    delete FACTION_REGISTRY[mockChapterId];
    delete FACTION_PLUGIN_REGISTRY[mockChapterId];
  }
});

test('Space Marines 11E #6: 40K11E share code roundtrip & Dual-Player Battle (Space Marines vs Orks)', () => {
  const encoded = encodeRosterShareCode(DEFAULT_SM_ROSTER);
  assert.ok(encoded.startsWith('40K11E:'));
  const decoded = decodeRosterShareCode(encoded);
  assert.equal(decoded.factionId, 'space-marines');
  assert.equal(decoded.units.length, DEFAULT_SM_ROSTER.units.length);
  assert.deepEqual(decoded.selectedDetachmentIds, ['sm-gladius-task-force']);

  const dual = createDualPlayerBattle({
    rosterA: DEFAULT_SM_ROSTER,
    rosterB: DEFAULT_ORKS_ROSTER,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'purge-the-foe',
      primaryMissionIdA: 'm-vital-link',
      primaryMissionIdB: 'm-vital-link',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  // Activate Assault Doctrine for Player A (Space Marines), switch to Player B (Orks), then switch back
  const actA = activateCombatDoctrine(dual, 'assault').nextBattle;
  const viewB = switchBattleViewingPlayer(actA, 'B');
  assert.equal(viewB.factionId, 'orks');
  assert.ok(viewB.waaagh);
  const backA = switchBattleViewingPlayer(viewB, 'A');
  assert.equal(backA.factionId, 'space-marines');
  assert.equal(backA.combatDoctrines?.activeDoctrine, 'assault');
});
