import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionConfig,
  isFactionReady,
} from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  DEFAULT_CSM_ROSTER,
  STARTER_1000_CSM_ROSTER,
} from '../src/factions/chaos-space-marines/default-roster.ts';
import {
  DEFAULT_DG_ROSTER,
  STARTER_1000_DG_ROSTER,
} from '../src/factions/death-guard/default-roster.ts';
import {
  getContagionRangeInches,
  selectNurglesGiftPlague,
  togglePlaguesurgeForRound,
} from '../src/factions/death-guard/nurgles-gift-engine.ts';

const csmConfig = getFactionConfig('chaos-space-marines');
const dgConfig = getFactionConfig('death-guard');
const dwConfig = getFactionConfig('deathwatch');
const gkConfig = getFactionConfig('grey-knights');

const csmById = new Map(csmConfig.units.map((u) => [u.id, u]));
const dgById = new Map(dgConfig.units.map((u) => [u.id, u]));

test('Part 1 Regression: Deathwatch (16) & Grey Knights (9) detachments all have valid unlockedDispositions', () => {
  assert.equal(dwConfig.detachments.length, 16);
  for (const det of dwConfig.detachments) {
    assert.ok(
      Array.isArray(det.unlockedDispositions) && det.unlockedDispositions.length > 0,
      `Deathwatch detachment ${det.id} missing unlockedDispositions`
    );
  }

  assert.equal(gkConfig.detachments.length, 9);
  for (const det of gkConfig.detachments) {
    assert.ok(
      Array.isArray(det.unlockedDispositions) && det.unlockedDispositions.length > 0,
      `Grey Knights detachment ${det.id} missing unlockedDispositions`
    );
  }
});

test('FACTION_CATALOG reaches 22 / 29 ready factions with Chaos Space Marines & Death Guard live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 22);
  assert.equal(FACTION_CATALOG.length, 29);
  assert.equal(isFactionReady('chaos-space-marines'), true);
  assert.equal(isFactionReady('death-guard'), true);
});

test('Chaos Space Marines 11E: 54 non-Legends units, 17 detachments, NIGHTMARE mutex, Abaddon Warlord rule, 0-error starters', () => {
  assert.equal(csmConfig.units.length, 54);
  assert.equal(csmConfig.detachments.length, 17);

  // 2,000-pt & 1,000-pt starters are 0-error legal
  const eval2k = evaluateRoster(DEFAULT_CSM_ROSTER, csmConfig.baseline);
  assert.equal(eval2k.isValid, true);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_CSM_ROSTER, csmConfig.baseline);
  assert.equal(eval1k.isValid, true);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // NIGHTMARE exclusiveTag mutex blocks Nightmare Hunt (2DP) + Murdertalon Raiders (1DP)
  const nightmareConflict = evaluateRoster(
    {
      ...STARTER_1000_CSM_ROSTER,
      selectedDetachmentIds: ['csm-nightmare-hunt', 'csm-murdertalon-raiders'],
    },
    csmConfig.baseline
  );
  assert.equal(nightmareConflict.isValid, false);
  assert.ok(
    nightmareConflict.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'NIGHTMARE tag mutex must trigger DETACHMENT_TAG_CONFLICT'
  );

  // Abaddon must be Warlord validator
  const abaddonNotWarlord = evaluateRoster(
    {
      ...DEFAULT_CSM_ROSTER,
      units: DEFAULT_CSM_ROSTER.units.map((u) => ({
        ...u,
        isWarlord: u.unitId === 'csm-chaos-lord',
      })),
    },
    csmConfig.baseline
  );
  assert.equal(abaddonNotWarlord.isValid, false);
  assert.ok(
    abaddonNotWarlord.issues.some((i) => i.code === 'CSM_ABADDON_MUST_BE_WARLORD'),
    'Abaddon not set as Warlord must fail validation'
  );
});

test('Chaos Space Marines 11E Step 4 guardrails: Leader targets, Support Leader co-attach, Rhino & Land Raider capacity', () => {
  const battle = createBattleFromRoster(DEFAULT_CSM_ROSTER, csmConfig.baseline);
  const liveUnits = battle.liveUnits;

  // Chaos Lord can attach to Chosen & Legionaries, NOT Chaos Terminators
  const lord = liveUnits.find((u) => u.unitId === 'csm-chaos-lord')!;
  const lordTargets = getEligibleBodyguardOptions(lord, liveUnits, csmById);
  assert.ok(lordTargets.some((b) => b.bodyguard.unitId === 'csm-chosen'));
  assert.ok(lordTargets.some((b) => b.bodyguard.unitId === 'csm-legionaries'));
  assert.ok(!lordTargets.some((b) => b.bodyguard.unitId === 'csm-chaos-terminator-squad'));

  // Master of Executions (isSupportLeader) can co-attach to Chosen even when Chaos Lord is already attached
  const chosen = liveUnits.find((u) => u.unitId === 'csm-chosen')!;
  const moe = liveUnits.find((u) => u.unitId === 'csm-master-of-executions')!;
  const afterLord = applyLeaderAttachmentChange(
    liveUnits,
    lord.instanceId,
    chosen.instanceId,
    csmById
  );
  assert.equal(afterLord.error, undefined);
  const afterMoe = applyLeaderAttachmentChange(
    afterLord.units,
    moe.instanceId,
    chosen.instanceId,
    csmById
  );
  assert.equal(
    afterMoe.error,
    undefined,
    'Master of Executions (Support Leader) must be allowed to co-attach alongside Chaos Lord'
  );

  // Chaos Rhino blocks Chaos Terminators, allows Legionaries
  const term = liveUnits.find((u) => u.unitId === 'csm-chaos-terminator-squad')!;
  const leg = liveUnits.find((u) => u.unitId === 'csm-legionaries')!;
  const termTransports = getTransportOptionsForUnit(term, liveUnits, csmById);
  assert.equal(termTransports.length, 0, 'Terminators must not embark in Chaos Rhino');
  const legTransports = getTransportOptionsForUnit(leg, liveUnits, csmById);
  assert.ok(legTransports.some((t) => t.transport.unitId === 'csm-chaos-rhino'));

  // Chaos Land Raider counts 5 Terminators as 10/12 slots
  const lrRoster = {
    ...STARTER_1000_CSM_ROSTER,
    units: [
      ...STARTER_1000_CSM_ROSTER.units.filter((u) => u.unitId !== 'csm-chaos-rhino'),
      {
        ...createDefaultRosterUnit(csmById.get('csm-chaos-land-raider')!),
        instanceId: 'csm-test-lr',
      },
    ],
  };
  const lrBattle = createBattleFromRoster(lrRoster, csmConfig.baseline);
  const lrTerm = lrBattle.liveUnits.find((u) => u.unitId === 'csm-chaos-terminator-squad')!;
  const lrOpts = getTransportOptionsForUnit(lrTerm, lrBattle.liveUnits, csmById);
  assert.equal(lrOpts.length, 1);
  assert.equal(lrOpts[0].neededSlots, 10);
  assert.equal(lrOpts[0].canFit, true);
});

test('Death Guard 11E: 30 core units, 9 detachments, Plague Marines dual-leader, 0-error starters', () => {
  assert.equal(dgConfig.units.length, 30);
  assert.equal(dgConfig.detachments.length, 9);

  const eval2k = evaluateRoster(DEFAULT_DG_ROSTER, dgConfig.baseline);
  assert.equal(eval2k.isValid, true);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_DG_ROSTER, dgConfig.baseline);
  assert.equal(eval1k.isValid, true);
  assert.equal(eval1k.totalPoints, 990);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // Plague Marines dual-leader rule: Biologus Putrifier + Malignant Plaguecaster can BOTH attach!
  const battle = createBattleFromRoster(DEFAULT_DG_ROSTER, dgConfig.baseline);
  const liveUnits = battle.liveUnits;
  const pm10 = liveUnits.find((u) => u.instanceId === 'dg-2k-pm-10')!;
  const putrifier = liveUnits.find((u) => u.unitId === 'dg-biologus-putrifier')!;
  const plaguecaster = liveUnits.find((u) => u.unitId === 'dg-malignant-plaguecaster')!;

  const afterPutrifier = applyLeaderAttachmentChange(
    liveUnits,
    putrifier.instanceId,
    pm10.instanceId,
    dgById
  );
  assert.equal(afterPutrifier.error, undefined);

  const afterCaster = applyLeaderAttachmentChange(
    afterPutrifier.units,
    plaguecaster.instanceId,
    pm10.instanceId,
    dgById
  );
  assert.equal(
    afterCaster.error,
    undefined,
    'Plague Marines dualLeaderRule must allow attaching a 2nd Death Guard Character'
  );

  // Rhino blocks Deathshroud Terminators, fits 10 Plague Marines + 2 attached Characters = 12/12 slots!
  const dsTerm = afterCaster.units.find((u) => u.unitId === 'dg-deathshroud-terminators')!;
  assert.equal(
    getTransportOptionsForUnit(dsTerm, afterCaster.units, dgById).length,
    0,
    'Deathshroud Terminators must not embark in Chaos Rhino'
  );
  const pmWithDualLeaders = afterCaster.units.find((u) => u.instanceId === pm10.instanceId)!;
  const pmTransports = getTransportOptionsForUnit(pmWithDualLeaders, afterCaster.units, dgById);
  assert.equal(pmTransports.length, 1);
  assert.equal(pmTransports[0].neededSlots, 12);
  assert.equal(pmTransports[0].canFit, true);
});

test('Death Guard 11E Nurgle’s Gift engine: R1=3", R2=6", R3+=9" (+3" surge capped at 12") and Plague switcher', () => {
  assert.equal(getContagionRangeInches(1).totalInches, 3);
  assert.equal(getContagionRangeInches(2).totalInches, 6);
  assert.equal(getContagionRangeInches(3).totalInches, 9);
  assert.equal(getContagionRangeInches(5).totalInches, 9);
  assert.equal(getContagionRangeInches(3, 3).totalInches, 12);
  assert.equal(getContagionRangeInches(3, 6).totalInches, 12);

  let battle = createBattleFromRoster(DEFAULT_DG_ROSTER, dgConfig.baseline);
  assert.equal(battle.nurglesGift?.selectedPlague, 'rattlejoint-ague');

  battle = selectNurglesGiftPlague(battle, 'skullsquirm-blight');
  assert.equal(battle.nurglesGift?.selectedPlague, 'skullsquirm-blight');
  assert.ok(battle.logs[0].message.includes('噬顱枯萎'));

  battle = togglePlaguesurgeForRound(battle);
  assert.equal(battle.nurglesGift?.plaguesurgeBonusRound, 1);
  assert.equal(getContagionRangeInches(battle.round, 3).totalInches, 6);
});

test('40K11E Share Code roundtrip & Dual-Player Battle (Death Guard vs CSM) perspective switch', () => {
  const csmCode = encodeRosterShareCode(DEFAULT_CSM_ROSTER);
  assert.ok(csmCode.startsWith('40K11E:'));
  const csmDecoded = decodeRosterShareCode(csmCode, csmConfig.baseline);
  assert.equal(csmDecoded.factionId, 'chaos-space-marines');
  assert.equal(csmDecoded.units.length, DEFAULT_CSM_ROSTER.units.length);

  const dgCode = encodeRosterShareCode(DEFAULT_DG_ROSTER);
  assert.ok(dgCode.startsWith('40K11E:'));
  const dgDecoded = decodeRosterShareCode(dgCode, dgConfig.baseline);
  assert.equal(dgDecoded.factionId, 'death-guard');
  assert.equal(dgDecoded.units.length, DEFAULT_DG_ROSTER.units.length);

  let dual = createDualPlayerBattle({
    rosterA: DEFAULT_DG_ROSTER,
    rosterB: DEFAULT_CSM_ROSTER,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'take-and-hold',
      primaryMissionIdB: 'take-and-hold',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  dual = selectNurglesGiftPlague(dual, 'scabrous-soulrot');
  const asCsm = switchBattleViewingPlayer(dual, 'B');
  assert.equal(asCsm.factionId, 'chaos-space-marines');
  assert.equal(asCsm.nurglesGift, undefined);

  const backToDg = switchBattleViewingPlayer(asCsm, 'A');
  assert.equal(backToDg.factionId, 'death-guard');
  assert.equal(backToDg.nurglesGift?.selectedPlague, 'scabrous-soulrot');
});
