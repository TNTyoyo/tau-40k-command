import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster, switchToMyTurn } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import {
  getFactionArmyRuleWidgets,
  getFactionConfig,
  getFactionValidators,
  listFactionConfigs,
  registerFactionArmyRuleWidget,
  registerFactionConfig,
} from '../src/core/faction-registry.ts';
import {
  findGlossaryEntry,
  getGlossaryEntriesForFaction,
  getGlossaryTipForFaction,
  GLOSSARY_ENTRIES,
} from '../src/core/glossary-dict.ts';
import {
  isWargearIssue,
  resolveUnitLoadout,
  sanitizeRosterIllegalWargear,
} from '../src/core/wargear-engine.ts';
import { createFactionConfigSkeleton } from '../src/factions/_template/config-template.ts';
import type { ArmyRoster, FactionBaselineData } from '../src/types/schema.ts';

const tauConfig = getFactionConfig('tau');
const tau = tauConfig.baseline;

test('UX #4: One-click legacy illegal wargear sanitizer fixes Stealth Shield Drone + Commander duplicate Airburst and recalculates points/wounds', () => {
  const coldstarDs = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const stealthDs = tau.units.find((u) => u.id === 'tau-stealth')!;

  const legacyRoster: ArmyRoster = {
    id: 'legacy-cached-roster',
    name: 'Legacy Cached Roster',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        ...createDefaultRosterUnit(coldstarDs),
        instanceId: 'leg-cs',
        isWarlord: true,
        modelSelections: [
          {
            modelIndex: 1,
            label: '冷星 #1',
            choices: {
              'opt-cs-hp-1': 'cs-airburst',
              'opt-cs-hp-2': 'cs-airburst', // illegal duplicate!
              'opt-cs-hp-3': 'cs-fusion',
              'opt-cs-hp-4': 'cs-fusion',
            },
          },
        ],
        selectedDrones: ['shield', 'shield', 'gun'], // exceeds max 2 drones!
      },
      {
        ...createDefaultRosterUnit(stealthDs),
        instanceId: 'leg-sb',
        selectedDrones: ['shield', 'marker', 'marker'], // legacy shield forbidden + duplicate marker + total > 2!
      },
    ],
    updatedAt: '2026-01-01T00:00:00Z',
  };

  const beforeEval = evaluateRoster(legacyRoster, tau);
  assert.equal(beforeEval.isValid, false);
  assert.ok(beforeEval.issues.some((i) => isWargearIssue(i)));
  assert.ok(beforeEval.issues.some((i) => i.code === 'DRONE_TYPE_FORBIDDEN'));
  assert.ok(beforeEval.issues.some((i) => i.code === 'WARGEAR_MAX_PER_MODEL'));

  // Run one-click sanitizer
  const { roster: fixedRoster, fixedCount, summaryNotes } = sanitizeRosterIllegalWargear(
    legacyRoster,
    tau
  );
  assert.ok(fixedCount >= 4, `Expected >= 4 fixes, got ${fixedCount}: ${summaryNotes.join('; ')}`);

  const afterEval = evaluateRoster(fixedRoster, tau);
  assert.equal(afterEval.isValid, true, `Expected legal roster after fix, got: ${JSON.stringify(afterEval.issues)}`);
  assert.equal(afterEval.issues.filter((i) => isWargearIssue(i)).length, 0);

  // Verify Stealth now only has valid ['marker'] (shield removed, 2nd marker removed)
  const fixedStealth = fixedRoster.units.find((u) => u.instanceId === 'leg-sb')!;
  assert.deepEqual(fixedStealth.selectedDrones, ['marker']);

  // Verify Coldstar wounds recalculated with 2 remaining Shield Drones (6 + 2 = 8W)
  const fixedColdstar = fixedRoster.units.find((u) => u.instanceId === 'leg-cs')!;
  assert.deepEqual(fixedColdstar.selectedDrones, ['shield', 'shield']);
  const csLoadout = resolveUnitLoadout(coldstarDs, fixedColdstar, 'tau');
  assert.equal(csLoadout.effectiveWounds, 8);
  assert.equal(csLoadout.issues.length, 0);
});

test('UX #3: One-click switchToMyTurn jumps from Opponent Turn back to My Turn Command Phase with correct round logic & Battle-shock preservation', () => {
  const battleGoingFirst = createBattleFromRoster(
    tauConfig.defaultRoster,
    tau,
    '星際戰士 (Space Marines)',
    '標準對戰規則',
    '標準規則',
    true
  );
  battleGoingFirst.round = 2;
  battleGoingFirst.activeTurn = 'opponent';
  battleGoingFirst.phase = 'shooting';
  battleGoingFirst.liveUnits[0].isBattleShocked = true;
  battleGoingFirst.liveUnits[0].stratagemLockedThisPhase = true;
  battleGoingFirst.liveUnits[0].hasMoved = true;

  const backToMine = switchToMyTurn(battleGoingFirst);
  assert.equal(backToMine.activeTurn, 'mine');
  assert.equal(backToMine.phase, 'command');
  assert.equal(backToMine.round, 3, 'Going first: Opponent Turn -> My Turn advances round 2 -> 3');
  assert.equal(backToMine.liveUnits[0].isBattleShocked, true, '11e rule: Battle-shock must NOT auto-clear');
  assert.equal(backToMine.liveUnits[0].stratagemLockedThisPhase, false);
  assert.equal(backToMine.liveUnits[0].hasMoved, false);

  // Going second: Opponent Turn (R1) -> My Turn stays on R1
  const battleGoingSecond = createBattleFromRoster(
    tauConfig.defaultRoster,
    tau,
    '歐克蠻人 (Orks)',
    '標準對戰規則',
    '標準規則',
    false
  );
  assert.equal(battleGoingSecond.activeTurn, 'opponent');
  assert.equal(battleGoingSecond.round, 1);
  battleGoingSecond.phase = 'movement';

  const mineSameRound = switchToMyTurn(battleGoingSecond);
  assert.equal(mineSameRound.activeTurn, 'mine');
  assert.equal(mineSameRound.phase, 'command');
  assert.equal(mineSameRound.round, 1, 'Going second: Opponent Turn -> My Turn stays on same round 1');
});

test('Multi-Faction Architecture #1 & #2: FactionConfig structure & pluggable ArmyRuleWidget slot registration', () => {
  assert.equal(tauConfig.id, 'tau');
  assert.equal(tauConfig.nameZh, '鈦帝國');
  assert.equal(tauConfig.nameEn, "T'au Empire");
  assert.equal(tauConfig.shortLabel, "T'AU");
  assert.ok(tauConfig.defaultRoster.units.length > 0);
  assert.ok(tauConfig.searchPlaceholder.length > 0);
  assert.equal(tauConfig.units.length, 62);
  assert.ok(tauConfig.detachments.length >= 7);
  assert.ok(tauConfig.enhancements.length > 0);
  assert.ok(tauConfig.stratagems.length > 0);
  assert.ok(tauConfig.metaLists.length >= 6);
  assert.ok(Object.keys(tauConfig.glossaryTips).length >= 30);
  assert.ok(tauConfig.validators.length >= 2);
  assert.ok(listFactionConfigs().some((c) => c.id === 'tau'));

  // Register a mock ArmyRuleWidget for a 2nd faction on Command phase
  const DummyOathWidget = () => null;
  registerFactionArmyRuleWidget('mock-sm-slot', {
    id: 'sm-oath',
    nameZh: '時刻誓言',
    nameEn: 'Oath of Moment',
    phases: ['command'],
    turn: 'mine',
    component: DummyOathWidget,
  });

  assert.equal(getFactionArmyRuleWidgets('mock-sm-slot', 'command', 'mine').length, 1);
  assert.equal(getFactionArmyRuleWidgets('mock-sm-slot', 'shooting', 'mine').length, 0);
  assert.equal(getFactionArmyRuleWidgets('mock-sm-slot', 'command', 'opponent').length, 0);
});

test('Multi-Faction Architecture #3: Glossary splits universal coreRule from per-faction factionTips without leaking T\u0027au tips', () => {
  for (const entry of GLOSSARY_ENTRIES) {
    assert.ok(
      entry.coreRule && entry.coreRule.trim().length > 0,
      `Glossary entry "${entry.id}" must have non-empty coreRule`
    );
  }

  const cover = findGlossaryEntry('Cover')!;
  assert.ok(cover);
  const tauCoverTip = getGlossaryTipForFaction(cover, 'tau');
  assert.ok(tauCoverTip && tauCoverTip.includes('標記光'));
  assert.equal(
    getGlossaryTipForFaction(cover, 'orks'),
    undefined,
    'Non-T\u0027au faction must NOT receive T\u0027au glossary tips'
  );

  // T'au-exclusive entries (e.g. FTGG) only show when active faction is 'tau'
  const tauEntries = getGlossaryEntriesForFaction('tau');
  const orkEntries = getGlossaryEntriesForFaction('orks');
  assert.ok(tauEntries.some((e) => e.id === 'ftgg'));
  assert.equal(orkEntries.some((e) => e.id === 'ftgg'), false);
  assert.ok(orkEntries.some((e) => e.id === 'cover'));
});

test('Multi-Faction Architecture #4: Faction validators[] are decoupled from shared builder-engine', () => {
  assert.ok(getFactionValidators('tau').length >= 2);

  const mockOrkBaseline: FactionBaselineData = {
    factionId: 'mock-orks',
    ruleset_version: '11e',
    nameEn: 'Orks',
    nameZh: '歐克蠻人',
    isMockSample: true,
    dataVersion: '11e-test',
    lastSyncedAt: '2026-11-29T00:00:00Z',
    armyRuleNameEn: 'Waaagh!',
    armyRuleNameZh: '哇啊啊！',
    armyRuleTextEn: 'Call a Waaagh! once per battle.',
    armyRuleTextZh: '每場對戰可宣告一次 Waaagh!。',
    detachments: [
      {
        id: 'ork-war-horde',
        nameEn: 'War Horde',
        nameZh: '戰爭部落',
        dpCost: 2,
        ruleName: 'Get Stuck In',
        ruleText: 'Melee weapons gain Sustained Hits 1.',
        unlockedDispositions: ['標準規則'],
        enhancements: [],
        stratagems: [],
      },
    ],
    units: [
      {
        id: 'ork-warboss',
        nameEn: 'Warboss',
        nameZh: '戰爭老大',
        role: 'Character',
        maxCopies: 3,
        pointsTiers: [{ models: 1, basePoints: 75 }],
        stats: { m: '6"', t: 5, sv: '4+', invuln: '5+', w: 6, ld: '6+', oc: 1 },
        keywords: ['INFANTRY', 'CHARACTER'],
        factionKeywords: ['ORKS'],
        rangedWeapons: [],
        meleeWeapons: [],
        wargearOptions: [],
        abilities: [],
      },
      {
        id: 'ork-boyz',
        nameEn: 'Boyz',
        nameZh: '歐克小子',
        role: 'Battleline',
        maxCopies: 6,
        pointsTiers: [{ models: 10, basePoints: 80 }],
        stats: { m: '6"', t: 5, sv: '5+', w: 1, ld: '7+', oc: 2 },
        keywords: ['INFANTRY', 'BATTLELINE'],
        factionKeywords: ['ORKS'],
        rangedWeapons: [],
        meleeWeapons: [],
        wargearOptions: [],
        abilities: [],
      },
    ],
  };

  const orkConfig = createFactionConfigSkeleton({
    baseline: mockOrkBaseline,
    shortLabel: 'ORKS',
    searchPlaceholder: '搜尋歐克單位...',
    validators: [
      ({ roster }) => {
        if (!roster.units.some((u) => u.unitId === 'ork-boyz')) {
          return [
            {
              severity: 'error',
              code: 'ORK_NEEDS_BOYZ',
              messageZh: '測試陣營規則：必須至少帶 1 隊歐克小子！',
            },
          ];
        }
        return [];
      },
    ],
  });

  registerFactionConfig(orkConfig);

  const warbossOnlyRoster: ArmyRoster = {
    id: 'r-ork-1',
    name: 'Ork Test',
    factionId: 'mock-orks',
    battleSize: 'incursion',
    selectedDetachmentIds: ['ork-war-horde'],
    units: [{ ...createDefaultRosterUnit(mockOrkBaseline.units[0]), isWarlord: true }],
    updatedAt: '',
  };

  const invalidOrkEval = evaluateRoster(warbossOnlyRoster, orkConfig.baseline);
  assert.equal(invalidOrkEval.isValid, false);
  assert.ok(invalidOrkEval.issues.some((i) => i.code === 'ORK_NEEDS_BOYZ'));
  assert.equal(
    invalidOrkEval.issues.some((i) => i.code === 'FARSIGHT_ETHEREAL_CONFLICT'),
    false
  );

  // Adding Boyz satisfies the custom faction validator
  const validOrkEval = evaluateRoster(
    {
      ...warbossOnlyRoster,
      units: [...warbossOnlyRoster.units, createDefaultRosterUnit(mockOrkBaseline.units[1])],
    },
    orkConfig.baseline
  );
  assert.equal(validOrkEval.isValid, true);
});
