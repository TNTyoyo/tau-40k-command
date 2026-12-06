import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLiveUnitsFromRoster,
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionCatalogByGroup,
} from '../src/core/faction-catalog.ts';
import { getFactionConfig, isFactionReady } from '../src/core/faction-registry.ts';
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
import { computeBattleFocusTokensPerRound } from '../src/factions/aeldari/battle-focus-engine.ts';
import {
  adjustAmbushMarkers,
  computeInitialResurgencePoints,
  deployFromAmbushMarker,
  spendResurgencePoints,
} from '../src/factions/genestealer-cults/cult-ambush-engine.ts';
import {
  adjustYieldPoints,
  computeVotannStanceForYp,
  setVotannActiveStance,
  settleCommandPhaseYieldPoints,
} from '../src/factions/leagues-of-votann/prioritised-efficiency-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const aeConfig = getFactionConfig('aeldari');
const gscConfig = getFactionConfig('genestealer-cults');
const lovConfig = getFactionConfig('leagues-of-votann');

const gscUnitMap = new Map(gscConfig.units.map((u) => [u.id, u]));
const lovUnitMap = new Map(lovConfig.units.map((u) => [u.id, u]));

test('FACTION_CATALOG reaches 24 / 29 ready factions with ALL 8 / 8 Xenos live (GSC & Leagues of Votann)', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 24);
  assert.equal(FACTION_CATALOG.length, 29);

  const xenosAll = getFactionCatalogByGroup('xenos');
  assert.equal(xenosAll.length, 8);
  assert.equal(
    xenosAll.filter((e) => e.status === 'ready').length,
    8,
    'All 8 Xenos factions must now be ready!'
  );

  assert.equal(isFactionReady('genestealer-cults'), true);
  assert.equal(isFactionReady('leagues-of-votann'), true);

  assert.equal(gscConfig.units.length, 24);
  assert.equal(gscConfig.detachments.length, 9);
  assert.equal(lovConfig.units.length, 22);
  assert.equal(lovConfig.detachments.length, 10);

  // Zero Legends units in both 11E packs
  assert.equal(gscConfig.units.filter((u) => u.isLegends).length, 0);
  assert.equal(lovConfig.units.filter((u) => u.isLegends).length, 0);

  // Every stratagem in both packs has valid phases[] and turn
  for (const cfg of [gscConfig, lovConfig]) {
    for (const det of cfg.detachments) {
      for (const s of det.stratagems) {
        assert.ok(
          Array.isArray(s.phases) && s.phases.length > 0,
          `${cfg.id}/${det.id}/${s.id} missing phases`
        );
        assert.ok(
          s.turn === 'your' || s.turn === 'opponent' || s.turn === 'either',
          `${cfg.id}/${det.id}/${s.id} invalid turn: ${s.turn}`
        );
      }
    }
  }
});

test('Part 1 Fix — Aeldari Warhost Battle Focus cap matches exact 4 + 1 (Warhost) + 1 (Timeless Strategist) = 6 & preserves enhancementId', () => {
  // Base 2k = 4, Warhost = +1 -> 5 without Timeless Strategist
  assert.equal(computeBattleFocusTokensPerRound('strike-force', ['aeldari-warhost'], false), 5);
  // With Timeless Strategist enhancement -> 6
  assert.equal(computeBattleFocusTokensPerRound('strike-force', ['aeldari-warhost'], true), 6);
  // 1k Incursion = 2 + 1 Warhost + 0 = 3
  assert.equal(computeBattleFocusTokensPerRound('incursion', ['aeldari-warhost'], false), 3);

  // DEFAULT_AELDARI_ROSTER includes Warhost + Autarch with ae-enh-wh-strategist -> liveUnits carries enhancementId
  const battle = createBattleFromRoster(aeConfig.defaultRoster, aeConfig.baseline);
  assert.equal(battle.battleFocus?.tokensPerRound, 6);
  assert.equal(battle.battleFocus?.remainingTokens, 6);
  const autarch = battle.liveUnits.find((u) => u.enhancementId === 'ae-enh-wh-strategist');
  assert.ok(
    autarch,
    'createBattleFromRoster must preserve enhancementId on liveUnits for Timeless Strategist'
  );
});

test('Genestealer Cults 11E: 0-error 2k (2000) & 1k (995) starters, HOSTS mutex, Patriarch Supreme Commander validator', () => {
  const eval2k = evaluateRoster(gscConfig.defaultRoster, gscConfig.baseline);
  assert.equal(eval2k.totalPoints, 2000, `GSC 2k expected 2000, got ${eval2k.totalPoints}`);
  assert.equal(
    eval2k.issues.filter((i) => i.severity === 'error').length,
    0,
    `GSC 2k errors: ${JSON.stringify(eval2k.issues)}`
  );

  const eval1k = evaluateRoster(gscConfig.starter1000Roster!, gscConfig.baseline);
  assert.equal(eval1k.totalPoints, 995, `GSC 1k expected 995, got ${eval1k.totalPoints}`);
  assert.equal(
    eval1k.issues.filter((i) => i.severity === 'error').length,
    0,
    `GSC 1k errors: ${JSON.stringify(eval1k.issues)}`
  );

  // HOSTS unique-tag mutex: Host of Ascension (3DP) + Xenocult Masses (1DP) must fail
  const mutexRoster: ArmyRoster = {
    ...gscConfig.defaultRoster,
    selectedDetachmentIds: ['gsc-host-of-ascension', 'gsc-xenocult-masses'],
  };
  const mutexEval = evaluateRoster(mutexRoster, gscConfig.baseline);
  assert.ok(
    mutexEval.issues.some((i) => i.code === 'UNIQUE_DETACHMENT_CONFLICT' || i.messageZh.includes('HOSTS')),
    `Host of Ascension + Xenocult Masses must trigger HOSTS unique-tag mutex: ${JSON.stringify(mutexEval.issues)}`
  );

  // Patriarch Supreme Commander rule: included as non-Warlord must trigger error
  const patriarchNotWarlord: ArmyRoster = {
    ...gscConfig.starter1000Roster!,
    units: gscConfig.starter1000Roster!.units.map((u) =>
      u.unitId === 'gsc-patriarch' ? { ...u, isWarlord: false } : u
    ),
  };
  const patEval = evaluateRoster(patriarchNotWarlord, gscConfig.baseline);
  assert.ok(
    patEval.issues.some((i) => i.code === 'GSC_PATRIARCH_MUST_BE_WARLORD'),
    `Patriarch as non-Warlord must trigger GSC_PATRIARCH_MUST_BE_WARLORD: ${JSON.stringify(patEval.issues)}`
  );
});

test('Genestealer Cults 11E Step 4: SUPPORT co-attachment (Biophagus/Nexos/Locus/Clamavus) & Goliath Truck (12) / Rockgrinder (6) with Aberrants 2-slot', () => {
  // Verify 4 SUPPORT leaders carry SUPPORT keyword
  for (const supId of ['gsc-biophagus', 'gsc-nexos', 'gsc-locus', 'gsc-clamavus']) {
    const u = gscUnitMap.get(supId);
    assert.ok(u, `Missing ${supId}`);
    assert.ok(u.keywords.includes('SUPPORT'), `${supId} must have SUPPORT keyword`);
  }

  // Test real Step 4 formation: Primus + Nexos (SUPPORT) co-attached to Neophyte Hybrids, and Aberrants (5m = 10 slots) embark Goliath Truck (12) but rejected by Rockgrinder (6)!
  const testRoster: ArmyRoster = {
    id: 'gsc-step4-test',
    name: 'GSC Step 4 Test',
    factionId: 'genestealer-cults',
    battleSize: 'strike-force',
    pointsLimit: 2000,
    selectedDetachmentIds: ['gsc-host-of-ascension'],
    updatedAt: '2026-12-05T00:00:00.000Z',
    units: [
      { instanceId: 'primus-1', unitId: 'gsc-primus', modelCount: 1, isWarlord: true, modelSelections: [], selectedDrones: [] },
      { instanceId: 'nexos-1', unitId: 'gsc-nexos', modelCount: 1, modelSelections: [], selectedDrones: [] },
      { instanceId: 'neo-10', unitId: 'gsc-neophyte-hybrids', modelCount: 10, modelSelections: [], selectedDrones: [] },
      { instanceId: 'ab-5', unitId: 'gsc-aberrants', modelCount: 5, modelSelections: [], selectedDrones: [] },
      { instanceId: 'truck-1', unitId: 'gsc-goliath-truck', modelCount: 1, modelSelections: [], selectedDrones: [] },
      { instanceId: 'rock-1', unitId: 'gsc-goliath-rockgrinder', modelCount: 1, modelSelections: [], selectedDrones: [] },
    ],
  };
  let live = buildLiveUnitsFromRoster(testRoster, gscConfig.baseline);

  // Attach Primus to Neophytes, then co-attach Nexos (SUPPORT) to the SAME Neophytes!
  const primusTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'primus-1')!,
    live,
    gscUnitMap
  );
  assert.ok(primusTargets.some((t) => t.bodyguard.instanceId === 'neo-10' && t.canAttach));
  live = applyLeaderAttachmentChange(live, 'primus-1', 'neo-10', gscUnitMap, gscConfig.baseline, testRoster).units;

  const nexosTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'nexos-1')!,
    live,
    gscUnitMap
  );
  assert.ok(
    nexosTargets.some((t) => t.bodyguard.instanceId === 'neo-10' && t.canAttach),
    'Nexos (SUPPORT) must be allowed to co-attach with Primus on Neophytes'
  );
  live = applyLeaderAttachmentChange(live, 'nexos-1', 'neo-10', gscUnitMap, gscConfig.baseline, testRoster).units;

  // Aberrants (5m, 2 slots each = 10 slots): fits Goliath Truck (12), rejected by Goliath Rockgrinder (6)!
  const abOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'ab-5')!,
    live,
    gscUnitMap
  );
  const truckOpt = abOpts.find((o) => o.transport.instanceId === 'truck-1');
  const rockOpt = abOpts.find((o) => o.transport.instanceId === 'rock-1');
  assert.equal(truckOpt?.canFit, true, '5 Aberrants (10 slots) must fit Goliath Truck (12 slots)');
  assert.equal(truckOpt?.neededSlots, 10);
  assert.equal(Boolean(rockOpt?.canFit), false, '5 Aberrants (10 slots) must NOT fit Goliath Rockgrinder (6 slots)');

  const embarkRes = applyUnitEmbarkChange(live, 'ab-5', 'truck-1', gscUnitMap);
  assert.equal(embarkRes.error, undefined);
  assert.equal(
    embarkRes.units.find((u) => u.instanceId === 'ab-5')?.embarkedInInstanceId,
    'truck-1'
  );

  // Deep Strike eligibility on Neophytes (11E GSC units have Deep Strike)
  const dsCheck = evaluateDeepStrikeEligibility(
    live.find((u) => u.instanceId === 'neo-10')!,
    live,
    gscUnitMap,
    gscConfig.baseline,
    testRoster
  );
  assert.equal(dsCheck.eligible, true);
});

test('Genestealer Cults 11E Cult Ambush engine: 1k=6 / 2k=10 / 3k=14 (+2 Deeds), revive spend -> marker -> R1 ingress deploy', () => {
  assert.equal(computeInitialResurgencePoints('incursion', false), 6);
  assert.equal(computeInitialResurgencePoints('strike-force', false), 10);
  assert.equal(computeInitialResurgencePoints('onslaught', false), 14);
  assert.equal(computeInitialResurgencePoints('strike-force', true), 12);

  let battle = createBattleFromRoster(gscConfig.defaultRoster, gscConfig.baseline);
  assert.equal(battle.cultAmbush?.initialPoints, 10);
  assert.equal(battle.cultAmbush?.remainingPoints, 10);
  assert.equal(battle.cultAmbush?.activeMarkers, 0);

  // Spend 3 RP to revive 10 Neophytes -> 7 RP left, 1 marker, 1 unit in ambush
  const r1 = spendResurgencePoints(battle, 3, '10 人新兵混血兒');
  assert.equal(r1.ok, true);
  battle = r1.nextBattle;
  assert.equal(battle.cultAmbush?.remainingPoints, 7);
  assert.equal(battle.cultAmbush?.activeMarkers, 1);
  assert.equal(battle.cultAmbush?.unitsInAmbush, 1);

  // Overspend (8 RP when only 7 left) -> rejected cleanly
  const overspend = spendResurgencePoints(battle, 8, '10 人畸變巨力體');
  assert.equal(overspend.ok, false);

  // Deploy from marker in Round 1 (11E allows R1 ingress!) -> 0 markers, 0 unitsInAmbush
  const dep = deployFromAmbushMarker(battle);
  assert.equal(dep.ok, true);
  battle = dep.nextBattle;
  assert.equal(battle.cultAmbush?.activeMarkers, 0);
  assert.equal(battle.cultAmbush?.unitsInAmbush, 0);

  // Manual marker add/remove (enemy 8" removal)
  battle = adjustAmbushMarkers(battle, 2, '備用伏擊點');
  assert.equal(battle.cultAmbush?.activeMarkers, 2);
  battle = adjustAmbushMarkers(battle, -1, '敵軍移動至 8" 內移除');
  assert.equal(battle.cultAmbush?.activeMarkers, 1);
});

test('Leagues of Votann 11E: 0-error 2k (1990) & 1k (1000) starters, HEARTHBAND mutex, NO 10E Judgement Tokens', () => {
  const eval2k = evaluateRoster(lovConfig.defaultRoster, lovConfig.baseline);
  assert.equal(eval2k.totalPoints, 1990, `Votann 2k expected 1990, got ${eval2k.totalPoints}`);
  assert.equal(
    eval2k.issues.filter((i) => i.severity === 'error').length,
    0,
    `Votann 2k errors: ${JSON.stringify(eval2k.issues)}`
  );

  const eval1k = evaluateRoster(lovConfig.starter1000Roster!, lovConfig.baseline);
  assert.equal(eval1k.totalPoints, 1000, `Votann 1k expected 1000, got ${eval1k.totalPoints}`);
  assert.equal(
    eval1k.issues.filter((i) => i.severity === 'error').length,
    0,
    `Votann 1k errors: ${JSON.stringify(eval1k.issues)}`
  );

  // Army rule MUST be Prioritised Efficiency and MUST NOT carry legacy 10E Judgement Tokens as an army rule
  const armyRuleNames = (lovConfig.baseline.armyRules ?? []).map((r) => r.nameEn);
  assert.ok(armyRuleNames.includes('Prioritised Efficiency'));
  assert.ok(!armyRuleNames.some((n) => n.toLowerCase().includes('judgement')));

  // HEARTHBAND unique-tag mutex: Hearthband (3DP) + Hearthguard Covenant (1DP) must fail
  const mutexRoster: ArmyRoster = {
    ...lovConfig.defaultRoster,
    selectedDetachmentIds: ['lov-hearthband', 'lov-hearthguard-covenant'],
  };
  const mutexEval = evaluateRoster(mutexRoster, lovConfig.baseline);
  assert.ok(
    mutexEval.issues.some((i) => i.code === 'UNIQUE_DETACHMENT_CONFLICT' || i.messageZh.includes('HEARTHBAND')),
    `Hearthband + Hearthguard Covenant must trigger HEARTHBAND unique-tag mutex: ${JSON.stringify(mutexEval.issues)}`
  );
});

test('Leagues of Votann 11E Step 4: Sagitaur (6), Kapricus Carrier (5 YAEGIRS), Hekaton Land Fortress (14 cap, 2-slot EXO/STEELJACKS, blocks ARTILLERY)', () => {
  const testRoster: ArmyRoster = {
    id: 'lov-step4-test',
    name: 'Votann Step 4 Test',
    factionId: 'leagues-of-votann',
    battleSize: 'strike-force',
    pointsLimit: 2000,
    selectedDetachmentIds: ['lov-needgaard-oathband'],
    updatedAt: '2026-12-05T00:00:00.000Z',
    units: [
      { instanceId: 'kahl-1', unitId: 'lov-kahl', modelCount: 1, isWarlord: true, modelSelections: [], selectedDrones: [] },
      { instanceId: 'hg-5', unitId: 'lov-einhyr-hearthguard', modelCount: 5, modelSelections: [], selectedDrones: [] },
      { instanceId: 'tk-6', unitId: 'lov-brokhyr-thunderkyn', modelCount: 6, modelSelections: [], selectedDrones: [] },
      { instanceId: 'sj-3', unitId: 'lov-ironkin-steeljacks-volkanite', modelCount: 3, modelSelections: [], selectedDrones: [] },
      { instanceId: 'yg-10', unitId: 'lov-hernkyn-yaegirs', modelCount: 10, modelSelections: [], selectedDrones: [] },
      { instanceId: 'es-2', unitId: 'lov-cthonian-earthshakers', modelCount: 2, modelSelections: [], selectedDrones: [] },
      { instanceId: 'sag-1', unitId: 'lov-sagitaur', modelCount: 1, modelSelections: [], selectedDrones: [] },
      { instanceId: 'kap-1', unitId: 'lov-kapricus-carrier', modelCount: 1, modelSelections: [], selectedDrones: [] },
      { instanceId: 'hek-1', unitId: 'lov-hekaton-land-fortress', modelCount: 1, modelSelections: [], selectedDrones: [] },
    ],
  };
  const live = buildLiveUnitsFromRoster(testRoster, lovConfig.baseline);

  // Hearthguard (EXOARMOUR, 5m = 10 slots): rejected by Sagitaur & Kapricus, fits Hekaton (14 slots)!
  const hgOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'hg-5')!,
    live,
    lovUnitMap
  );
  assert.equal(Boolean(hgOpts.find((o) => o.transport.instanceId === 'sag-1')?.canFit), false);
  assert.equal(Boolean(hgOpts.find((o) => o.transport.instanceId === 'kap-1')?.canFit), false);
  assert.equal(hgOpts.find((o) => o.transport.instanceId === 'hek-1')?.canFit, true);
  assert.equal(hgOpts.find((o) => o.transport.instanceId === 'hek-1')?.neededSlots, 10);

  // 6 Thunderkyn (EXOFRAME, 6*2 = 12 slots): fits Hekaton (14 slots!), rejected by Sagitaur!
  const tkOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'tk-6')!,
    live,
    lovUnitMap
  );
  assert.equal(tkOpts.find((o) => o.transport.instanceId === 'hek-1')?.canFit, true);
  assert.equal(tkOpts.find((o) => o.transport.instanceId === 'hek-1')?.neededSlots, 12);
  assert.equal(Boolean(tkOpts.find((o) => o.transport.instanceId === 'sag-1')?.canFit), false);

  // 3 Ironkin Steeljacks (3*2 = 6 slots): fits Hekaton (14), rejected by Sagitaur (excludes IRONKIN STEELJACKS)!
  const sjOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'sj-3')!,
    live,
    lovUnitMap
  );
  assert.equal(sjOpts.find((o) => o.transport.instanceId === 'hek-1')?.canFit, true);
  assert.equal(sjOpts.find((o) => o.transport.instanceId === 'hek-1')?.neededSlots, 6);
  assert.equal(Boolean(sjOpts.find((o) => o.transport.instanceId === 'sag-1')?.canFit), false);

  // Cthonian Earthshakers (ARTILLERY): rejected by ALL transports including Hekaton!
  const esOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'es-2')!,
    live,
    lovUnitMap
  );
  assert.equal(Boolean(esOpts.find((o) => o.transport.instanceId === 'hek-1')?.canFit), false);
  assert.equal(Boolean(esOpts.find((o) => o.transport.instanceId === 'sag-1')?.canFit), false);

  // Kapricus Carrier (5 cap, YAEGIRS only): rejects Kâhl, allows Kâhl in Sagitaur
  const kahlOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'kahl-1')!,
    live,
    lovUnitMap
  );
  assert.equal(Boolean(kahlOpts.find((o) => o.transport.instanceId === 'kap-1')?.canFit), false);
  assert.equal(kahlOpts.find((o) => o.transport.instanceId === 'sag-1')?.canFit, true);

  // Embark 6 Thunderkyn into Hekaton succeeds cleanly!
  const embarkTk = applyUnitEmbarkChange(live, 'tk-6', 'hek-1', lovUnitMap);
  assert.equal(embarkTk.error, undefined);
  assert.equal(
    embarkTk.units.find((u) => u.instanceId === 'tk-6')?.embarkedInInstanceId,
    'hek-1'
  );
});

test('Leagues of Votann 11E Prioritised Efficiency engine: 0-6 YP Hostile Acquisition -> 7+ YP Fortify Takeover auto-switch + spend', () => {
  assert.equal(computeVotannStanceForYp(0), 'hostile-acquisition');
  assert.equal(computeVotannStanceForYp(6), 'hostile-acquisition');
  assert.equal(computeVotannStanceForYp(7), 'fortify-takeover');

  let battle = createBattleFromRoster(lovConfig.defaultRoster, lovConfig.baseline);
  assert.equal(battle.prioritisedEfficiency?.yieldPoints, 0);
  assert.equal(battle.prioritisedEfficiency?.activeStance, 'hostile-acquisition');

  // R1 settle +1 YP (Home DZ) -> 1 YP, still hostile-acquisition
  battle = settleCommandPhaseYieldPoints(battle, 1, '本陣據點');
  assert.equal(battle.prioritisedEfficiency?.yieldPoints, 1);
  assert.equal(battle.prioritisedEfficiency?.activeStance, 'hostile-acquisition');

  // R2 settle +4 YP -> 5 YP, still hostile-acquisition
  battle = { ...battle, round: 2 };
  battle = settleCommandPhaseYieldPoints(battle, 4, '本陣＋2 場外＋多於對手');
  assert.equal(battle.prioritisedEfficiency?.yieldPoints, 5);
  assert.equal(battle.prioritisedEfficiency?.activeStance, 'hostile-acquisition');

  // R3 settle +3 YP -> 8 YP -> auto-switches to fortify-takeover!
  battle = { ...battle, round: 3 };
  battle = settleCommandPhaseYieldPoints(battle, 3, '本陣＋2 場外');
  assert.equal(battle.prioritisedEfficiency?.yieldPoints, 8);
  assert.equal(battle.prioritisedEfficiency?.activeStance, 'fortify-takeover');

  // Spending 2 YP with preserveStance=true keeps fortify-takeover while dropping to 6 YP
  battle = adjustYieldPoints(battle, -2, '需求守衛誓約 -2 YP 計謀', true);
  assert.equal(battle.prioritisedEfficiency?.yieldPoints, 6);
  assert.equal(battle.prioritisedEfficiency?.activeStance, 'fortify-takeover');

  // Manual toggle back to hostile-acquisition works
  const toggleRes = setVotannActiveStance(battle, 'hostile-acquisition', 0);
  assert.equal(toggleRes.ok, true);
  assert.equal(toggleRes.nextBattle.prioritisedEfficiency?.activeStance, 'hostile-acquisition');
});

test('GSC & Leagues of Votann: 40K11E share code roundtrip + Dual-Player Battle (GSC vs Votann) state isolation', () => {
  // Share code roundtrip
  for (const roster of [gscConfig.defaultRoster, lovConfig.defaultRoster]) {
    const code = encodeRosterShareCode(roster);
    assert.ok(code.startsWith('40K11E:'));
    const decoded = decodeRosterShareCode(code);
    assert.equal(decoded.factionId, roster.factionId);
    assert.equal(decoded.units.length, roster.units.length);
    assert.deepEqual(decoded.selectedDetachmentIds, roster.selectedDetachmentIds);
  }

  // Dual-player battle: Player A = GSC, Player B = Leagues of Votann
  let dual = createDualPlayerBattle({
    rosterA: gscConfig.defaultRoster,
    rosterB: lovConfig.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'purge-the-foe',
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
  assert.equal(dual.factionId, 'genestealer-cults');
  assert.equal(dual.cultAmbush?.remainingPoints, 10);
  assert.equal(dual.prioritisedEfficiency, undefined);

  // Spend 4 RP on Player A (GSC)
  dual = spendResurgencePoints(dual, 4, '5 人畸變巨力體').nextBattle;
  assert.equal(dual.cultAmbush?.remainingPoints, 6);

  // Switch to Player B (Votann)
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'leagues-of-votann');
  assert.equal(dual.prioritisedEfficiency?.yieldPoints, 0);
  assert.equal(dual.prioritisedEfficiency?.activeStance, 'hostile-acquisition');

  // Bump Votann to 7 YP -> Fortify Takeover
  dual = adjustYieldPoints(dual, 7, '聯盟推進結算');
  assert.equal(dual.prioritisedEfficiency?.yieldPoints, 7);
  assert.equal(dual.prioritisedEfficiency?.activeStance, 'fortify-takeover');

  // Switch back to Player A (GSC) -> 6 RP preserved!
  dual = switchBattleViewingPlayer(dual, 'A');
  assert.equal(dual.factionId, 'genestealer-cults');
  assert.equal(dual.cultAmbush?.remainingPoints, 6);
  assert.equal(dual.cultAmbush?.activeMarkers, 1);

  // Switch back to Player B (Votann) -> 7 YP & fortify-takeover preserved!
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.prioritisedEfficiency?.yieldPoints, 7);
  assert.equal(dual.prioritisedEfficiency?.activeStance, 'fortify-takeover');
});
