import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyWoundDelta,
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
  DEFAULT_NEC_ROSTER,
  STARTER_1000_NEC_ROSTER,
} from '../src/factions/necrons/default-roster.ts';
import {
  applyReanimationHealing,
  getDamagedBoardUnits,
  getUnitTotalCurrentWounds,
} from '../src/factions/necrons/reanimation-engine.ts';
import {
  DEFAULT_TYR_ROSTER,
  STARTER_1000_TYR_ROSTER,
} from '../src/factions/tyranids/default-roster.ts';
import {
  countBoardSynapseUnits,
  resetShadowInTheWarp,
  unleashShadowInTheWarp,
} from '../src/factions/tyranids/synapse-engine.ts';

const tyrConfig = getFactionConfig('tyranids');
const necConfig = getFactionConfig('necrons');

const tyrById = new Map(tyrConfig.units.map((u) => [u.id, u]));
const necById = new Map(necConfig.units.map((u) => [u.id, u]));

test('FACTION_CATALOG reaches 29 / 29 ready factions with Tyranids & Necrons live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 29);
  assert.equal(FACTION_CATALOG.length, 29);
  assert.equal(isFactionReady('tyranids'), true);
  assert.equal(isFactionReady('necrons'), true);

  for (const det of [...tyrConfig.detachments, ...necConfig.detachments]) {
    assert.ok(
      Array.isArray(det.unlockedDispositions) && det.unlockedDispositions.length > 0,
      `Detachment ${det.id} must define non-empty unlockedDispositions`
    );
  }
});

test('Tyranids 11E: 52 non-Legends units, 10 detachments, Tyrannofex wargear costs, Deathleaper Warlord rule, 0-error starters', () => {
  assert.equal(tyrConfig.units.length, 52);
  assert.equal(tyrConfig.detachments.length, 10);

  // 2,000-pt & 1,000-pt starters are 0-error legal
  const eval2k = evaluateRoster(DEFAULT_TYR_ROSTER, tyrConfig.baseline);
  assert.equal(eval2k.isValid, true);
  assert.equal(eval2k.totalPoints, 1995);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_TYR_ROSTER, tyrConfig.baseline);
  assert.equal(eval1k.isValid, true);
  assert.equal(eval1k.totalPoints, 995);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // Tyrannofex wargear costs (MFM v1.6: Fleshborer hive 170, Acid spray +10=180, Rupture cannon +20=190)
  const tfexDs = tyrById.get('tyr-tyrannofex')!;
  const tfexBase = {
    ...createDefaultRosterUnit(tfexDs),
    instanceId: 'tfex-base',
    unitWideChoices: { 'tyr-tyrannofex-opt1': 'tyr-tyrannofex-opt1-std' },
  };
  const tfexAcid = {
    ...createDefaultRosterUnit(tfexDs),
    instanceId: 'tfex-acid',
    unitWideChoices: { 'tyr-tyrannofex-opt1': 'tyr-tyrannofex-opt1-1' },
  };
  const tfexRupture = {
    ...createDefaultRosterUnit(tfexDs),
    instanceId: 'tfex-rupture',
    unitWideChoices: { 'tyr-tyrannofex-opt1': 'tyr-tyrannofex-opt1-2' },
  };

  const wgSummary = evaluateRoster(
    {
      ...STARTER_1000_TYR_ROSTER,
      battleSize: 'strike-force',
      units: [
        { ...createDefaultRosterUnit(tyrById.get('tyr-hive-tyrant')!), isWarlord: true },
        tfexBase,
        tfexAcid,
        tfexRupture,
      ],
    },
    tyrConfig.baseline
  );
  // Note: 3 Tyrannofexes incur progressive MFM repetitionTax (+0, +15, +30) on top of wargear costs
  assert.equal(wgSummary.unitPricing['tfex-base'].wargearPoints, 0);
  assert.equal(wgSummary.unitPricing['tfex-acid'].wargearPoints, 10);
  assert.equal(wgSummary.unitPricing['tfex-rupture'].wargearPoints, 20);
  assert.equal(wgSummary.unitPricing['tfex-base'].totalPoints, 170);

  // Deathleaper cannot be Warlord outside Vanguard Onslaught
  const dlUnit = { ...createDefaultRosterUnit(tyrById.get('tyr-deathleaper')!), isWarlord: true };
  const dlInvalid = evaluateRoster(
    {
      ...STARTER_1000_TYR_ROSTER,
      selectedDetachmentIds: ['tyr-invasion-fleet'],
      units: [dlUnit],
    },
    tyrConfig.baseline
  );
  assert.ok(
    dlInvalid.issues.some((i) => i.code === 'TYR_DEATHLEAPER_WARLORD_RESTRICTED'),
    'Deathleaper Warlord must be rejected outside Vanguard Onslaught'
  );

  const dlValid = evaluateRoster(
    {
      ...STARTER_1000_TYR_ROSTER,
      selectedDetachmentIds: ['tyr-vanguard-onslaught'],
      units: [dlUnit],
    },
    tyrConfig.baseline
  );
  assert.equal(
    dlValid.issues.some((i) => i.code === 'TYR_DEATHLEAPER_WARLORD_RESTRICTED'),
    false,
    'Deathleaper Warlord must be allowed in Vanguard Onslaught'
  );
});

test('Tyranids 11E Step 4 formations (Neurotyrant, Broodlord, Tyrannocyte) & Synapse / Shadow in the Warp HUD engine', () => {
  const tyrBattle = createBattleFromRoster(DEFAULT_TYR_ROSTER, tyrConfig.baseline);
  const neurotyrant = tyrBattle.liveUnits.find((u) => u.unitId === 'tyr-neurotyrant')!;
  const zoanthropes = tyrBattle.liveUnits.find((u) => u.unitId === 'tyr-zoanthropes')!;
  const broodlord = tyrBattle.liveUnits.find((u) => u.unitId === 'tyr-broodlord')!;
  const genestealers = tyrBattle.liveUnits.find((u) => u.unitId === 'tyr-genestealers')!;

  const ntTargets = getEligibleBodyguardOptions(neurotyrant, tyrBattle.liveUnits, tyrById);
  assert.ok(
    ntTargets.some((t) => t.bodyguard.instanceId === zoanthropes.instanceId && t.canAttach),
    'Neurotyrant must attach to Zoanthropes'
  );
  const blTargets = getEligibleBodyguardOptions(broodlord, tyrBattle.liveUnits, tyrById);
  assert.ok(
    blTargets.some((t) => t.bodyguard.instanceId === genestealers.instanceId && t.canAttach),
    'Broodlord must attach to Genestealers'
  );

  // Tyrannocyte fits 10 Termagants (10/20 slots)
  const podRoster = {
    ...STARTER_1000_TYR_ROSTER,
    units: [
      { ...createDefaultRosterUnit(tyrById.get('tyr-hive-tyrant')!), isWarlord: true },
      createDefaultRosterUnit(tyrById.get('tyr-termagants')!),
      createDefaultRosterUnit(tyrById.get('tyr-tyrannocyte')!),
    ],
  };
  const podBattle = createBattleFromRoster(podRoster, tyrConfig.baseline);
  const gaunts = podBattle.liveUnits.find((u) => u.unitId === 'tyr-termagants')!;
  const podOpts = getTransportOptionsForUnit(gaunts, podBattle.liveUnits, tyrById);
  assert.equal(podOpts.length, 1);
  assert.equal(podOpts[0].canFit, true);

  // Synapse count & once-per-battle Shadow in the Warp
  const synapseIds = new Set(
    tyrConfig.units
      .filter((u) => u.keywords.some((k) => k.toUpperCase() === 'SYNAPSE'))
      .map((u) => u.id)
  );
  const synapseCount = countBoardSynapseUnits(tyrBattle, synapseIds);
  assert.ok(synapseCount >= 5, `Expected at least 5 SYNAPSE nodes in 2k starter, got ${synapseCount}`);

  const res1 = unleashShadowInTheWarp(tyrBattle, true);
  assert.equal(res1.ok, true);
  assert.equal(res1.nextBattle.tyranidsShadow?.shadowUsed, true);
  assert.equal(res1.nextBattle.tyranidsShadow?.shadowUsedRound, 1);
  assert.ok(res1.nextBattle.logs[0].message.includes('神經暴君'));

  // Second unleash in same battle is blocked
  const res2 = unleashShadowInTheWarp(res1.nextBattle, true);
  assert.equal(res2.ok, false);
  assert.ok(res2.error?.includes('每場限 1 次'));

  // Accidental-tap reset works
  const reset = resetShadowInTheWarp(res1.nextBattle);
  assert.equal(reset.tyranidsShadow?.shadowUsed, false);
});

test('Necrons 11E: 52 non-Legends units, 12 detachments, DYNASTY & HYPERCRYPT mutex, Silent King Warlord, 6 SUPPORT Crypteks, 0-error starters', () => {
  assert.equal(necConfig.units.length, 52);
  assert.equal(necConfig.detachments.length, 12);

  // All 6 Crypteks are marked isSupportLeader: true
  const cryptekIds = [
    'nec-chronomancer',
    'nec-geomancer',
    'nec-orikan-the-diviner',
    'nec-plasmancer',
    'nec-psychomancer',
    'nec-technomancer',
  ];
  for (const cid of cryptekIds) {
    assert.equal(necById.get(cid)?.isSupportLeader, true, `${cid} must be isSupportLeader: true`);
  }

  // 2,000-pt & 1,000-pt starters are 0-error legal
  const eval2k = evaluateRoster(DEFAULT_NEC_ROSTER, necConfig.baseline);
  assert.equal(eval2k.isValid, true);
  assert.equal(eval2k.totalPoints, 1970);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(STARTER_1000_NEC_ROSTER, necConfig.baseline);
  assert.equal(eval1k.isValid, true);
  assert.equal(eval1k.totalPoints, 960);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // DYNASTY mutex: Awakened Dynasty (3DP) + Hand of the Dynasty (1DP) -> DETACHMENT_TAG_CONFLICT
  const dynastyConflict = evaluateRoster(
    {
      ...STARTER_1000_NEC_ROSTER,
      selectedDetachmentIds: ['nec-awakened-dynasty', 'nec-hand-of-the-dynasty'],
    },
    necConfig.baseline
  );
  assert.ok(
    dynastyConflict.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'DYNASTY exclusiveTag mutex must fire DETACHMENT_TAG_CONFLICT'
  );

  // HYPERCRYPT mutex: Hypercrypt Legion (2DP) + The Phaeron's Armoury (1DP) -> DETACHMENT_TAG_CONFLICT
  const hypercryptConflict = evaluateRoster(
    {
      ...STARTER_1000_NEC_ROSTER,
      selectedDetachmentIds: ['nec-hypercrypt-legion', 'nec-phaerons-armoury'],
    },
    necConfig.baseline
  );
  assert.ok(
    hypercryptConflict.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'HYPERCRYPT exclusiveTag mutex must fire DETACHMENT_TAG_CONFLICT'
  );

  // The Silent King must be Warlord if included
  const tskUnit = { ...createDefaultRosterUnit(necById.get('nec-the-silent-king')!), isWarlord: false };
  const tskInvalid = evaluateRoster(
    {
      ...STARTER_1000_NEC_ROSTER,
      battleSize: 'strike-force',
      units: [
        { ...createDefaultRosterUnit(necById.get('nec-imotekh-the-stormlord')!), isWarlord: true },
        tskUnit,
      ],
    },
    necConfig.baseline
  );
  assert.ok(
    tskInvalid.issues.some((i) => i.code === 'NEC_SILENT_KING_MUST_BE_WARLORD'),
    'The Silent King must trigger NEC_SILENT_KING_MUST_BE_WARLORD when not Warlord'
  );
});

test('Necrons 11E Step 4 Leader+Support co-attachment, Ghost Ark transport, and Command Phase Reanimation Protocols healing', () => {
  const necBattle = createBattleFromRoster(DEFAULT_NEC_ROSTER, necConfig.baseline);
  const overlord = necBattle.liveUnits.find((u) => u.unitId === 'nec-overlord-translocation')!;
  const orikan = necBattle.liveUnits.find((u) => u.unitId === 'nec-orikan-the-diviner')!;
  const warriors = necBattle.liveUnits.find((u) => u.unitId === 'nec-necron-warriors')!;
  const imotekh = necBattle.liveUnits.find((u) => u.unitId === 'nec-imotekh-the-stormlord')!;
  const plasmancer = necBattle.liveUnits.find((u) => u.unitId === 'nec-plasmancer')!;
  const immortals = necBattle.liveUnits.find((u) => u.unitId === 'nec-immortals')!;

  // 11E Leader + Support co-attachment on Necron Warriors (Overlord + Orikan)
  const step1 = applyLeaderAttachmentChange(
    necBattle.liveUnits,
    overlord.instanceId,
    warriors.instanceId,
    necById
  );
  assert.equal(step1.error, undefined);

  const step2 = applyLeaderAttachmentChange(
    step1.units,
    orikan.instanceId,
    warriors.instanceId,
    necById
  );
  assert.equal(
    step2.error,
    undefined,
    'SUPPORT Cryptek Orikan must co-attach alongside Overlord on Necron Warriors'
  );

  // Second Leader + Support pair: Imotekh + Plasmancer on Immortals
  const step3 = applyLeaderAttachmentChange(
    step2.units,
    imotekh.instanceId,
    immortals.instanceId,
    necById
  );
  assert.equal(step3.error, undefined);
  const step4 = applyLeaderAttachmentChange(
    step3.units,
    plasmancer.instanceId,
    immortals.instanceId,
    necById
  );
  assert.equal(
    step4.error,
    undefined,
    'SUPPORT Cryptek Plasmancer must co-attach alongside Imotekh on Immortals'
  );

  // Ghost Ark transport: allows 10m Necron Warriors in 1,000-pt starter, blocks Skorpekh Destroyers
  const battle1k = createBattleFromRoster(STARTER_1000_NEC_ROSTER, necConfig.baseline);
  const warriors10 = battle1k.liveUnits.find((u) => u.unitId === 'nec-necron-warriors')!;
  const skorpekhs = battle1k.liveUnits.find((u) => u.unitId === 'nec-skorpekh-destroyers')!;

  const wOpts = getTransportOptionsForUnit(warriors10, battle1k.liveUnits, necById);
  assert.equal(wOpts.length, 1);
  assert.equal(wOpts[0].canFit, true, 'Ghost Ark must fit 10 Necron Warriors');

  const skOpts = getTransportOptionsForUnit(skorpekhs, battle1k.liveUnits, necById);
  assert.equal(skOpts.length, 0, 'Ghost Ark must block Skorpekh Destroyers');

  // Reanimation Protocols live healing & resurrection engine
  assert.equal(getDamagedBoardUnits(necBattle).length, 0, 'All units start at full health');

  // Inflict 4 wounds on 20-model Necron Warriors (1W each -> 16/20) and 6 wounds on 6-model Canoptek Wraiths (4W each -> 5/6, 2/4W)
  const wraiths = necBattle.liveUnits.find((u) => u.unitId === 'nec-canoptek-wraiths')!;
  let damagedBattle = {
    ...necBattle,
    liveUnits: necBattle.liveUnits.map((u) => {
      if (u.instanceId === warriors.instanceId) return applyWoundDelta(u, -4);
      if (u.instanceId === wraiths.instanceId) return applyWoundDelta(u, -6);
      return u;
    }),
  };

  const damagedList = getDamagedBoardUnits(damagedBattle);
  assert.equal(damagedList.length, 2);

  // Heal Necron Warriors by +3 (resurrects 3 Warriors: 16 -> 19)
  const healW1 = applyReanimationHealing(damagedBattle, warriors.instanceId, 3, true);
  assert.equal(healW1.ok, true);
  assert.equal(healW1.healedWounds, 3);
  assert.equal(healW1.resurrectedModels, 3);
  assert.ok(healW1.nextBattle.logs[0].message.includes('復活 3 名模型'));
  damagedBattle = healW1.nextBattle;

  // Heal Necron Warriors by +3 again -> caps at 20/20 (+1 wound, +1 model)
  const healW2 = applyReanimationHealing(damagedBattle, warriors.instanceId, 3, false);
  assert.equal(healW2.ok, true);
  assert.equal(healW2.healedWounds, 1);
  assert.equal(healW2.resurrectedModels, 1);
  damagedBattle = healW2.nextBattle;

  // Heal Wraiths (currently 18/24W: 5 models, active model at 2/4W) by +3 -> 21/24W (heals 2W on wounded model + resurrects 6th model at 1/4W!)
  const healWr = applyReanimationHealing(damagedBattle, wraiths.instanceId, 3, false);
  assert.equal(healWr.ok, true);
  assert.equal(healWr.healedWounds, 3);
  assert.equal(healWr.resurrectedModels, 1);
  const updatedWraiths = healWr.nextBattle.liveUnits.find((u) => u.instanceId === wraiths.instanceId)!;
  assert.equal(getUnitTotalCurrentWounds(updatedWraiths), 21);
  assert.equal(updatedWraiths.currentModels, 6);
  assert.equal(updatedWraiths.currentModelWounds, 1);
});

test('40K11E Share Code roundtrip & Dual-Player Battle (Tyranids vs Necrons) preserves tyranidsShadow across switch', () => {
  const tyrCode = encodeRosterShareCode(DEFAULT_TYR_ROSTER);
  assert.ok(tyrCode.startsWith('40K11E:'));
  const tyrDecoded = decodeRosterShareCode(tyrCode, tyrConfig.baseline);
  assert.equal(tyrDecoded.factionId, 'tyranids');
  assert.equal(tyrDecoded.units.length, DEFAULT_TYR_ROSTER.units.length);

  const necCode = encodeRosterShareCode(DEFAULT_NEC_ROSTER);
  assert.ok(necCode.startsWith('40K11E:'));
  const necDecoded = decodeRosterShareCode(necCode, necConfig.baseline);
  assert.equal(necDecoded.factionId, 'necrons');
  assert.equal(necDecoded.units.length, DEFAULT_NEC_ROSTER.units.length);

  let dual = createDualPlayerBattle({
    rosterA: DEFAULT_TYR_ROSTER,
    rosterB: DEFAULT_NEC_ROSTER,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'take-and-hold',
      primaryMissionIdB: 'take-and-hold',
      layout: 'B',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  const unleashed = unleashShadowInTheWarp(dual, true);
  assert.equal(unleashed.ok, true);
  dual = unleashed.nextBattle;

  const asNec = switchBattleViewingPlayer(dual, 'B');
  assert.equal(asNec.factionId, 'necrons');
  assert.equal(asNec.tyranidsShadow, undefined);

  const backToTyr = switchBattleViewingPlayer(asNec, 'A');
  assert.equal(backToTyr.factionId, 'tyranids');
  assert.equal(backToTyr.tyranidsShadow?.shadowUsed, true);
  assert.equal(backToTyr.tyranidsShadow?.shadowUsedRound, 1);
});
