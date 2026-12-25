import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBattlePhase,
  buildLiveUnitsFromRoster,
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
  switchToMyTurn,
  switchToOpponentTurn,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionConfig,
  isFactionReady,
} from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  applyUnitEmbarkChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import {
  decodeRosterShareCode,
  encodeRosterShareCode,
} from '../src/core/rosz-parser.ts';
import {
  KHORNE_BLESSINGS,
  activateBlessingOfKhorne,
  adjustBloodshedPoints,
  getAvailableBlessingIds,
  getBlessingsDiceCount,
  rollBlessingsOfKhorne,
  triggerAngronRebornInBlood,
} from '../src/factions/world-eaters/blessings-engine.ts';
import {
  TS_RITUALS,
  channelWarpThirdDie,
  commitRitualAttempt,
  evaluateRitualRoll,
  hasDoubleOrTriple,
  rollRitual2D6,
  setCabalRitualModifier,
} from '../src/factions/thousand-sons/cabal-rituals-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const weConfig = getFactionConfig('world-eaters');
const tsConfig = getFactionConfig('thousand-sons');

const weUnitMap = new Map(weConfig.units.map((u) => [u.id, u]));
const tsUnitMap = new Map(tsConfig.units.map((u) => [u.id, u]));

test('FACTION_CATALOG reaches 29 / 29 ready factions with World Eaters & Thousand Sons live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 29);
  assert.equal(FACTION_CATALOG.length, 29);
  assert.equal(isFactionReady('world-eaters'), true);
  assert.equal(isFactionReady('thousand-sons'), true);

  assert.equal(weConfig.units.length, 25);
  assert.equal(weConfig.detachments.length, 8);
  assert.equal(tsConfig.units.length, 28);
  assert.equal(tsConfig.detachments.length, 9);

  for (const det of [...weConfig.detachments, ...tsConfig.detachments]) {
    assert.ok(
      det.unlockedDispositions && det.unlockedDispositions.length > 0,
      `Detachment ${det.id} must have unlockedDispositions`
    );
  }
});

test('World Eaters 11E: 0-error 2k (1990) & 1k (1000) starters, no unique tags (MFM v1.7) & Angron Supreme Commander validator', () => {
  const eval2k = evaluateRoster(weConfig.defaultRoster, weConfig.baseline);
  assert.equal(eval2k.totalPoints, 1990);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(weConfig.starter1000Roster!, weConfig.baseline);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // Goretrack Onslaught (2DP) + Brazen Engines (1DP) may be combined
  const onslaughtMutexRoster: ArmyRoster = {
    ...weConfig.defaultRoster,
    selectedDetachmentIds: ['we-goretrack-onslaught', 'we-brazen-engines'],
  };
  const onslaughtRes = evaluateRoster(onslaughtMutexRoster, weConfig.baseline);
  assert.ok(
    !onslaughtRes.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'Goretrack Onslaught + Brazen Engines must be allowed together'
  );

  // Angron Supreme Commander validator: must be Warlord if included
  const badAngronRoster: ArmyRoster = {
    ...weConfig.defaultRoster,
    units: weConfig.defaultRoster.units.map((u) => ({
      ...u,
      isWarlord: u.unitId === 'we-kharn-the-betrayer',
    })),
  };
  const angronRes = evaluateRoster(badAngronRoster, weConfig.baseline);
  assert.ok(
    angronRes.issues.some((i) => i.code === 'WE_ANGRON_MUST_BE_WARLORD'),
    'Angron must trigger WE_ANGRON_MUST_BE_WARLORD when not Warlord'
  );
});

test('World Eaters 11E Step 4 guardrails: Leader targets, Rhino excludes Possessed/Terminator, Land Raider 2-slot Possessed, Deep Strike', () => {
  const testRoster: ArmyRoster = {
    ...weConfig.defaultRoster,
    units: [
      ...weConfig.defaultRoster.units,
      {
        instanceId: 'we-u-lr',
        unitId: 'we-chaos-land-raider',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'we-u-terms',
        unitId: 'we-chaos-terminators',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
    ],
  };

  let liveUnits = buildLiveUnitsFromRoster(testRoster, weConfig.baseline);
  const byInst = (id: string) => liveUnits.find((u) => u.instanceId === id)!;

  // Khârn can lead Khorne Berzerkers
  const kharnTargets = getEligibleBodyguardOptions(byInst('we-u-kharn'), liveUnits, weUnitMap);
  assert.ok(kharnTargets.some((t) => t.bodyguard.instanceId === 'we-u-berz-1' && t.canAttach));

  // Slaughterbound leads Eightbound / Exalted Eightbound (NOT Berzerkers)
  const sbTargets = getEligibleBodyguardOptions(byInst('we-u-slaughterbound'), liveUnits, weUnitMap);
  assert.ok(sbTargets.some((t) => t.bodyguard.instanceId === 'we-u-ex8b' && t.canAttach));
  assert.ok(!sbTargets.some((t) => t.bodyguard.instanceId === 'we-u-berz-1'));

  // Attach Khârn to 10 Berzerkers -> 11 models <= 12 Rhino capacity (legal!)
  const attachKharn = applyLeaderAttachmentChange(
    liveUnits,
    'we-u-kharn',
    'we-u-berz-1',
    weUnitMap,
    weConfig.baseline,
    testRoster
  );
  liveUnits = attachKharn.units;
  const embarkBerz = applyUnitEmbarkChange(liveUnits, 'we-u-berz-1', 'we-u-rhino-1', weUnitMap);
  liveUnits = embarkBerz.units;
  assert.equal(byInst('we-u-berz-1').embarkedInInstanceId, 'we-u-rhino-1');

  // Rhino MUST exclude POSSESSED (Exalted Eightbound) and TERMINATOR (Chaos Terminators)
  const ex8bOpts = getTransportOptionsForUnit(byInst('we-u-ex8b'), liveUnits, weUnitMap);
  const rhinoForEx8b = ex8bOpts.find((o) => o.transport.instanceId === 'we-u-rhino-1');
  assert.equal(Boolean(rhinoForEx8b?.canFit), false);
  const lrForEx8b = ex8bOpts.find((o) => o.transport.instanceId === 'we-u-lr');
  // 6 Exalted Eightbound x 2 slots = 12 <= 14 Land Raider capacity (allowed!)
  assert.equal(lrForEx8b?.canFit, true);
  assert.equal(lrForEx8b?.neededSlots, 12);

  const termOpts = getTransportOptionsForUnit(byInst('we-u-terms'), liveUnits, weUnitMap);
  assert.equal(
    Boolean(termOpts.find((o) => o.transport.instanceId === 'we-u-rhino-1')?.canFit),
    false
  );
  assert.equal(termOpts.find((o) => o.transport.instanceId === 'we-u-lr')?.canFit, true);

  // Deep Strike eligibility: Angron & Exalted Eightbound allowed; Berzerkers blocked
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('we-u-angron'),
      liveUnits,
      weUnitMap,
      weConfig.baseline,
      testRoster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('we-u-ex8b'),
      liveUnits,
      weUnitMap,
      weConfig.baseline,
      testRoster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('we-u-berz-2'),
      liveUnits,
      weUnitMap,
      weConfig.baseline,
      testRoster
    ).eligible,
    false
  );
});

test('World Eaters 11E Blessings of Khorne Engine: Bloodshed +8D6, auto-eligibility, max 2, Angron Triple 6 & new-round auto-reset', () => {
  assert.equal(KHORNE_BLESSINGS.length, 6);

  let battle = createBattleFromRoster(weConfig.defaultRoster, weConfig.baseline);
  assert.equal(battle.blessingsOfKhorne?.bloodshedPoints, 0);
  assert.equal(getBlessingsDiceCount(battle).totalDice, 8);

  // 11E Icon of Khorne: unit kills add Bloodshed points (+2 -> 10D6 total)
  battle = adjustBloodshedPoints(battle, 1);
  battle = adjustBloodshedPoints(battle, 1);
  assert.equal(battle.blessingsOfKhorne?.bloodshedPoints, 2);
  assert.equal(getBlessingsDiceCount(battle).totalDice, 10);

  // Roll deterministic 10D6: [6, 6, 5, 5, 4, 3, 2, 2, 1, 1] -> resets Bloodshed to 0!
  const rolled = rollBlessingsOfKhorne(battle, [6, 6, 5, 5, 4, 3, 2, 2, 1, 1]);
  battle = rolled.nextBattle;
  assert.equal(rolled.consumedBloodshed, 2);
  assert.equal(battle.blessingsOfKhorne?.bloodshedPoints, 0);
  assert.equal(battle.blessingsOfKhorne?.rolledDice.length, 10);

  // All 6 Blessings are available with [6,6,5,5,4,3,2,2,1,1]
  const avail = getAvailableBlessingIds(battle.blessingsOfKhorne!);
  assert.equal(avail.length, 6);

  // Activate #1: Decapitating Strikes (consumes Double 6)
  const act1 = activateBlessingOfKhorne(battle, 'decapitating-strikes');
  assert.equal(act1.ok, true);
  battle = act1.nextBattle;
  assert.deepEqual(battle.blessingsOfKhorne?.activeBlessings, ['decapitating-strikes']);
  assert.equal(battle.blessingsOfKhorne?.usedDiceIndices.length, 2);

  // Activate #2: Warp Blades (consumes Double 5)
  const act2 = activateBlessingOfKhorne(battle, 'warp-blades');
  assert.equal(act2.ok, true);
  battle = act2.nextBattle;
  assert.equal(battle.blessingsOfKhorne?.activeBlessings.length, 2);

  // Attempting #3 MUST be blocked (max 2 per battle round)
  const act3 = activateBlessingOfKhorne(battle, 'unbridled-bloodlust');
  assert.equal(act3.ok, false);

  // Earn 1 Bloodshed point during Round 1, then advance into Round 2:
  // Active Blessings & rolled dice MUST auto-reset while Bloodshed point is preserved!
  battle = adjustBloodshedPoints(battle, 1);
  battle = switchToOpponentTurn(battle); // still R1 (goingFirst=true)
  assert.equal(battle.round, 1);
  assert.equal(battle.blessingsOfKhorne?.activeBlessings.length, 2);

  battle = switchToMyTurn(battle); // enters R2 -> auto-reset Blessings!
  assert.equal(battle.round, 2);
  assert.deepEqual(battle.blessingsOfKhorne?.activeBlessings, []);
  assert.deepEqual(battle.blessingsOfKhorne?.rolledDice, []);
  assert.equal(battle.blessingsOfKhorne?.bloodshedPoints, 1);

  // Angron Reborn in Blood (Triple 6 revives destroyed Angron into Deep Strike with 8W)
  battle = {
    ...battle,
    liveUnits: battle.liveUnits.map((u) =>
      u.unitId === 'we-angron'
        ? { ...u, deploymentStatus: 'destroyed', currentModels: 0, currentModelWounds: 0 }
        : u
    ),
  };
  battle = rollBlessingsOfKhorne(battle, [6, 6, 6, 4, 3, 2, 1, 1]).nextBattle;
  const reborn = triggerAngronRebornInBlood(battle);
  assert.equal(reborn.ok, true);
  battle = reborn.nextBattle;
  const revivedAngron = battle.liveUnits.find((u) => u.unitId === 'we-angron');
  assert.equal(revivedAngron?.deploymentStatus, 'deep-strike');
  assert.equal(revivedAngron?.currentModelWounds, 8);
  assert.equal(battle.blessingsOfKhorne?.angronRebornTriggered, true);
});

test('Thousand Sons 11E: 0-error 2k (1980) & 1k (995) starters, RUBRICAE unique tag (MFM v1.7) & Magnus Supreme Commander validator', () => {
  const eval2k = evaluateRoster(tsConfig.defaultRoster, tsConfig.baseline);
  assert.equal(eval2k.totalPoints, 1980);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(tsConfig.starter1000Roster!, tsConfig.baseline);
  assert.equal(eval1k.totalPoints, 995);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // Warpmeld Pact + Servants of Change may be combined; Rubricae Phalanx + Ritual of Regeneration may not
  const mutantMutexRoster: ArmyRoster = {
    ...tsConfig.defaultRoster,
    selectedDetachmentIds: ['ts-warpmeld-pact', 'ts-servants-of-change'],
  };
  const mutantRes = evaluateRoster(mutantMutexRoster, tsConfig.baseline);
  assert.ok(
    !mutantRes.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'Warpmeld Pact + Servants of Change must be allowed together'
  );
  const rubricaeRes = evaluateRoster(
    { ...tsConfig.defaultRoster, selectedDetachmentIds: ['ts-rubricae-phalanx', 'ts-ritual-of-regeneration'] },
    tsConfig.baseline
  );
  assert.ok(rubricaeRes.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'), 'RUBRICAE tag blocks the pair');

  // Magnus the Red Supreme Commander validator: must be Warlord if included
  const badMagnusRoster: ArmyRoster = {
    ...tsConfig.defaultRoster,
    units: tsConfig.defaultRoster.units.map((u) => ({
      ...u,
      isWarlord: u.unitId === 'ts-ahriman',
    })),
  };
  const magnusRes = evaluateRoster(badMagnusRoster, tsConfig.baseline);
  assert.ok(
    magnusRes.issues.some((i) => i.code === 'TS_MAGNUS_MUST_BE_WARLORD'),
    'Magnus must trigger TS_MAGNUS_MUST_BE_WARLORD when not Warlord'
  );
});

test('Thousand Sons 11E Step 4 guardrails: Leader targets, Rhino blocks Terminator/Disc Mounted, Land Raider 2-slot SOT, Deep Strike', () => {
  const testRoster: ArmyRoster = {
    ...tsConfig.defaultRoster,
    units: [
      ...tsConfig.defaultRoster.units,
      {
        instanceId: 'ts-u-lr',
        unitId: 'ts-chaos-land-raider',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
    ],
  };

  let liveUnits = buildLiveUnitsFromRoster(testRoster, tsConfig.baseline);
  const byInst = (id: string) => liveUnits.find((u) => u.instanceId === id)!;

  // Infernal Master leads Rubric Marines; Sorcerer in Terminator Armour leads Scarab Occult Terminators
  assert.ok(
    getEligibleBodyguardOptions(byInst('ts-u-infernal'), liveUnits, tsUnitMap).some(
      (t) => t.bodyguard.instanceId === 'ts-u-rubric-5a' && t.canAttach
    )
  );
  assert.ok(
    getEligibleBodyguardOptions(byInst('ts-u-sorc-term'), liveUnits, tsUnitMap).some(
      (t) => t.bodyguard.instanceId === 'ts-u-sot' && t.canAttach
    )
  );

  // Attach Infernal Master to 5 Rubrics -> 6 models <= 12 Rhino capacity (legal!)
  liveUnits = applyLeaderAttachmentChange(
    liveUnits,
    'ts-u-infernal',
    'ts-u-rubric-5a',
    tsUnitMap,
    tsConfig.baseline,
    testRoster
  ).units;
  const embarkRubric = applyUnitEmbarkChange(liveUnits, 'ts-u-rubric-5a', 'ts-u-rhino', tsUnitMap);
  liveUnits = embarkRubric.units;
  assert.equal(byInst('ts-u-rubric-5a').embarkedInInstanceId, 'ts-u-rhino');

  // Rhino MUST block Scarab Occult Terminators (TERMINATOR) AND Ahriman on Disc (MOUNTED)
  assert.equal(
    Boolean(
      getTransportOptionsForUnit(byInst('ts-u-sot'), liveUnits, tsUnitMap).find(
        (o) => o.transport.instanceId === 'ts-u-rhino'
      )?.canFit
    ),
    false
  );
  assert.equal(
    Boolean(
      getTransportOptionsForUnit(byInst('ts-u-ahriman'), liveUnits, tsUnitMap).find(
        (o) => o.transport.instanceId === 'ts-u-rhino'
      )?.canFit
    ),
    false
  );

  // Land Raider allows 5 Scarab Occult Terminators (5 x 2 = 10 <= 14 slots)
  const lrForSot = getTransportOptionsForUnit(byInst('ts-u-sot'), liveUnits, tsUnitMap).find(
    (o) => o.transport.instanceId === 'ts-u-lr'
  );
  assert.equal(lrForSot?.canFit, true);
  assert.equal(lrForSot?.neededSlots, 10);

  // Deep Strike: Magnus & Scarab Occult Terminators allowed; Rubric Marines blocked
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('ts-u-magnus'),
      liveUnits,
      tsUnitMap,
      tsConfig.baseline,
      testRoster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('ts-u-sot'),
      liveUnits,
      tsUnitMap,
      tsConfig.baseline,
      testRoster
    ).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(
      byInst('ts-u-rubric-10'),
      liveUnits,
      tsUnitMap,
      tsConfig.baseline,
      testRoster
    ).eligible,
    false
  );
});

test('Thousand Sons 11E Cabal of Sorcerers Engine: 4 Rituals, 2D6 + modifier, Channel the Warp +1D6 double/triple D3 MW alert & new-turn reset', () => {
  assert.equal(TS_RITUALS.length, 4);
  assert.equal(hasDoubleOrTriple([2, 4, 6]), false);
  assert.equal(hasDoubleOrTriple([4, 2, 4]), true);
  assert.equal(hasDoubleOrTriple([6, 6, 6]), true);

  let battle = createBattleFromRoster(tsConfig.defaultRoster, tsConfig.baseline);
  // Set +2 Magnus modifier
  battle = setCabalRitualModifier(battle, 2);
  assert.equal(battle.cabalRituals?.modifier, 2);

  // Roll 2D6 for Doombolt (WC 7 / Enhanced 11): [4, 2] + 2 = 8 -> normal
  const rollRes = rollRitual2D6(battle, 'doombolt', [4, 2]);
  assert.equal(rollRes.ok, true);
  battle = rollRes.nextBattle;
  assert.equal(evaluateRitualRoll(battle.cabalRituals!.pendingRoll!).total, 8);
  assert.equal(evaluateRitualRoll(battle.cabalRituals!.pendingRoll!).outcome, 'normal');

  // Channel the Warp (+1D6): roll 4 -> [4, 2, 4] + 2 = 12 (Enhanced 11+!) AND double 4 triggers D3 MW alert!
  const chanRes = channelWarpThirdDie(battle, 4);
  assert.equal(chanRes.ok, true);
  battle = chanRes.nextBattle;
  assert.equal(battle.cabalRituals?.pendingRoll?.channeledWarp, true);
  assert.equal(battle.cabalRituals?.pendingRoll?.mortalWoundsTriggered, true);
  assert.equal(evaluateRitualRoll(battle.cabalRituals!.pendingRoll!).total, 12);
  assert.equal(evaluateRitualRoll(battle.cabalRituals!.pendingRoll!).outcome, 'enhanced');

  // Commit Doombolt -> marked attempted this turn & logged with MW warning
  const commitRes = commitRitualAttempt(battle, 'doombolt');
  assert.equal(commitRes.ok, true);
  battle = commitRes.nextBattle;
  assert.deepEqual(battle.cabalRituals?.attemptedRituals, ['doombolt']);
  assert.equal(battle.cabalRituals?.pendingRoll, null);
  assert.ok(battle.logs[0].message.includes('D3 致命傷'));

  // Re-attempting Doombolt in the same turn MUST be blocked
  const dupRes = rollRitual2D6(battle, 'doombolt', [5, 5]);
  assert.equal(dupRes.ok, false);

  // Advance to opponent turn (still attempted) -> back to my turn (R2): auto-resets attemptedRituals!
  battle = switchToOpponentTurn(battle);
  assert.deepEqual(battle.cabalRituals?.attemptedRituals, ['doombolt']);
  battle = switchToMyTurn(battle);
  assert.equal(battle.round, 2);
  assert.deepEqual(battle.cabalRituals?.attemptedRituals, []);
  // Advance phases to confirm phase transitions don't crash
  battle = advanceBattlePhase(battle); // movement
  battle = advanceBattlePhase(battle); // shooting
  assert.equal(battle.phase, 'shooting');
});

test('40K11E Share Code Roundtrip & Dual-Player Battle (World Eaters vs Thousand Sons) state isolation', () => {
  const weCode = encodeRosterShareCode(weConfig.defaultRoster);
  const weDecoded = decodeRosterShareCode(weCode);
  assert.equal(weDecoded.factionId, 'world-eaters');
  assert.equal(weDecoded.units.length, weConfig.defaultRoster.units.length);

  const tsCode = encodeRosterShareCode(tsConfig.defaultRoster);
  const tsDecoded = decodeRosterShareCode(tsCode);
  assert.equal(tsDecoded.factionId, 'thousand-sons');
  assert.equal(tsDecoded.units.length, tsConfig.defaultRoster.units.length);

  // Dual-player battle: Player A = World Eaters, Player B = Thousand Sons
  let dual = createDualPlayerBattle({
    rosterA: weConfig.defaultRoster,
    rosterB: tsConfig.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'purge-the-foe',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'battlefield-dominance',
      primaryMissionIdB: 'battlefield-dominance',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  // Mutate Player A's Blessings of Khorne (add 2 Bloodshed + roll + activate Unbridled Bloodlust)
  dual = adjustBloodshedPoints(dual, 2);
  dual = rollBlessingsOfKhorne(dual, [6, 6, 5, 4, 3, 2, 1, 1, 4, 2]).nextBattle;
  dual = activateBlessingOfKhorne(dual, 'unbridled-bloodlust').nextBattle;
  assert.deepEqual(dual.blessingsOfKhorne?.activeBlessings, ['unbridled-bloodlust']);

  // Switch to Player B (Thousand Sons) -> cast Destiny's Ruin
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'thousand-sons');
  dual = rollRitual2D6(dual, 'destinys-ruin', [3, 4]).nextBattle;
  dual = commitRitualAttempt(dual, 'destinys-ruin').nextBattle;
  assert.deepEqual(dual.cabalRituals?.attemptedRituals, ['destinys-ruin']);

  // Switch back to Player A (World Eaters) -> Blessings state preserved!
  dual = switchBattleViewingPlayer(dual, 'A');
  assert.equal(dual.factionId, 'world-eaters');
  assert.deepEqual(dual.blessingsOfKhorne?.activeBlessings, ['unbridled-bloodlust']);

  // Switch back to Player B (Thousand Sons) -> Cabal Rituals state preserved!
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'thousand-sons');
  assert.deepEqual(dual.cabalRituals?.attemptedRituals, ['destinys-ruin']);
});
