import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBattlePhase,
  buildLiveUnitsFromRoster,
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionById, getFactionConfig } from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  applyUnitEmbarkChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  DEFAULT_ADMECH_ROSTER,
  STARTER_1000_ADMECH_ROSTER,
} from '../src/factions/adeptus-mechanicus/default-roster.ts';
import {
  selectDoctrinaImperative,
  selectHaloOverride,
} from '../src/factions/adeptus-mechanicus/doctrina-engine.ts';
import {
  DEFAULT_EC_ROSTER,
  STARTER_1000_EC_ROSTER,
} from '../src/factions/emperors-children/default-roster.ts';
import {
  addTargetedEnemyThisPhase,
  adjustCoterieDestroyed,
  setCoteriePledge,
  settleCoterieRound,
} from '../src/factions/emperors-children/thrill-seekers-engine.ts';
import type { ArmyRoster, RosterUnit } from '../src/types/schema.ts';

function makeUnit(
  instanceId: string,
  unitId: string,
  modelCount: number,
  opts?: { isWarlord?: boolean; enhancementId?: string }
): RosterUnit {
  return {
    instanceId,
    unitId,
    modelCount,
    isWarlord: Boolean(opts?.isWarlord),
    enhancementId: opts?.enhancementId,
    selectedDrones: [],
    unitWideChoices: {},
    modelSelections: [],
  };
}

test('FACTION_CATALOG reaches 26 / 29 ready factions with Adeptus Mechanicus & Emperor’s Children live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 26);
  assert.ok(ready.some((e) => e.id === 'adeptus-mechanicus'));
  assert.ok(ready.some((e) => e.id === 'emperors-children'));
});

test('Adeptus Mechanicus & Emperor’s Children 11E datasets have full detachments, units, 0 Legends, and valid stratagems', () => {
  const admech = getFactionById('adeptus-mechanicus');
  const ec = getFactionById('emperors-children');

  assert.equal(admech.units.length, 34);
  assert.equal(admech.detachments.length, 10);
  assert.equal(admech.units.filter((u) => u.isLegends).length, 0);

  assert.equal(ec.units.length, 23);
  assert.equal(ec.detachments.length, 10);
  assert.equal(ec.units.filter((u) => u.isLegends).length, 0);

  const validPhases = new Set(['command', 'movement', 'shooting', 'charge', 'fight']);
  const validTurns = new Set(['your', 'opponent', 'either']);
  for (const faction of [admech, ec]) {
    for (const det of faction.detachments) {
      assert.ok(
        det.unlockedDispositions && det.unlockedDispositions.length >= 1,
        `${det.id} missing unlockedDispositions`
      );
      for (const st of det.stratagems) {
        assert.ok(st.phases.length >= 1, `${st.id} empty phases`);
        for (const ph of st.phases) assert.ok(validPhases.has(ph), `invalid phase ${ph} in ${st.id}`);
        assert.ok(validTurns.has(st.turn), `invalid turn ${st.turn} in ${st.id}`);
      }
    }
  }
});

function getErrorMessages(summary: ReturnType<typeof evaluateRoster>): string[] {
  return summary.issues.filter((i) => i.severity === 'error').map((i) => i.messageZh);
}

test('Adeptus Mechanicus 2,000-pt & 1,000-pt 11E starters evaluate cleanly with 0 errors', () => {
  const admech = getFactionById('adeptus-mechanicus');
  const eval2k = evaluateRoster(DEFAULT_ADMECH_ROSTER, admech);
  const errs2k = getErrorMessages(eval2k);
  assert.equal(eval2k.totalPoints, 1995);
  assert.equal(errs2k.length, 0, JSON.stringify(errs2k));

  const eval1k = evaluateRoster(STARTER_1000_ADMECH_ROSTER, admech);
  const errs1k = getErrorMessages(eval1k);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(errs1k.length, 0, JSON.stringify(errs1k));
});

test('Adeptus Mechanicus validators enforce DATA-PSALM mutex, Cawl/Ghuld Supreme Commander, and Skatros Warlord ban', () => {
  const admech = getFactionById('adeptus-mechanicus');

  // 1. DATA-PSALM exclusiveTag mutex (Data-psalm Conclave 2DP + Luminen Auto-Choir 1DP)
  const mutexRoster: ArmyRoster = {
    id: 'admech-mutex',
    name: 'DATA-PSALM Mutex Test',
    factionId: 'adeptus-mechanicus',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['admech-data-psalm-conclave', 'admech-luminen-auto-choir'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [makeUnit('m1', 'admech-tech-priest-manipulus', 1, { isWarlord: true })],
  };
  const evalMutex = getErrorMessages(evaluateRoster(mutexRoster, admech));
  assert.ok(
    evalMutex.some((e) => e.includes('DATA-PSALM') || e.includes('互斥')),
    `Expected DATA-PSALM mutex error, got: ${JSON.stringify(evalMutex)}`
  );

  // 2. Belisarius Cawl Supreme Commander rule
  const cawlNotWarlord: ArmyRoster = {
    id: 'admech-cawl-sc',
    name: 'Cawl Not Warlord',
    factionId: 'adeptus-mechanicus',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['admech-haloscreed-battle-clade'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('c1', 'admech-belisarius-cawl', 1, { isWarlord: false }),
      makeUnit('m1', 'admech-tech-priest-manipulus', 1, { isWarlord: true }),
    ],
  };
  const evalCawl = getErrorMessages(evaluateRoster(cawlNotWarlord, admech));
  assert.ok(
    evalCawl.some((e) => e.includes('考爾') || e.includes('最高統帥')),
    `Expected Cawl Supreme Commander error, got: ${JSON.stringify(evalCawl)}`
  );

  // 3. Thulia Ghuld Supreme Commander rule
  const ghuldNotWarlord: ArmyRoster = {
    id: 'admech-ghuld-sc',
    name: 'Ghuld Not Warlord',
    factionId: 'adeptus-mechanicus',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['admech-haloscreed-battle-clade'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('g1', 'admech-thulia-ghuld', 1, { isWarlord: false }),
      makeUnit('m1', 'admech-tech-priest-manipulus', 1, { isWarlord: true }),
    ],
  };
  const evalGhuld = getErrorMessages(evaluateRoster(ghuldNotWarlord, admech));
  assert.ok(
    evalGhuld.some((e) => e.includes('圖莉亞') || e.includes('最高統帥')),
    `Expected Thulia Ghuld Supreme Commander error, got: ${JSON.stringify(evalGhuld)}`
  );

  // 4. Sydonian Skatros Warlord ban
  const skatrosWarlord: ArmyRoster = {
    id: 'admech-skatros-wl',
    name: 'Skatros Warlord',
    factionId: 'adeptus-mechanicus',
    battleSize: 'incursion',
    selectedDetachmentIds: ['admech-skitarii-hunter-cohort'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [makeUnit('sk1', 'admech-sydonian-skatros', 1, { isWarlord: true })],
  };
  const evalSkatros = getErrorMessages(evaluateRoster(skatrosWarlord, admech));
  assert.ok(
    evalSkatros.some((e) => e.includes('高蹺狙擊手') || e.includes('Skatros')),
    `Expected Skatros Warlord ban error, got: ${JSON.stringify(evalSkatros)}`
  );
});

test('Adeptus Mechanicus Step 4 guardrails: SUPPORT co-attachment, Dunerider transport exclusions, and Pteraxii Deep Strike', () => {
  const admech = getFactionById('adeptus-mechanicus');
  const unitMap = new Map(admech.units.map((u) => [u.id, u]));

  const step4Roster: ArmyRoster = {
    id: 'admech-step4',
    name: 'AdMech Step 4',
    factionId: 'adeptus-mechanicus',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['admech-haloscreed-battle-clade'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('manip', 'admech-tech-priest-manipulus', 1, { isWarlord: true }),
      makeUnit('marsh', 'admech-skitarii-marshal', 1),
      makeUnit('ds', 'admech-cybernetica-datasmith', 1),
      makeUnit('van', 'admech-skitarii-vanguard', 10),
      makeUnit('breach', 'admech-kataphron-breachers', 6),
      makeUnit('kast', 'admech-kastelan-robots', 4),
      makeUnit('sky', 'admech-pteraxii-skystalkers', 5),
      makeUnit('dune', 'admech-skorpius-dunerider', 1),
    ],
  };
  let live = buildLiveUnitsFromRoster(step4Roster, admech);

  // Manipulus attaches to Vanguard, then Skitarii Marshal (SUPPORT) co-attaches to the SAME Vanguard!
  const manipTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'manip')!,
    live,
    unitMap
  );
  assert.ok(manipTargets.some((t) => t.bodyguard.instanceId === 'van' && t.canAttach));
  live = applyLeaderAttachmentChange(live, 'manip', 'van', unitMap, admech, step4Roster).units;

  const marshTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'marsh')!,
    live,
    unitMap
  );
  assert.ok(
    marshTargets.some((t) => t.bodyguard.instanceId === 'van' && t.canAttach),
    'Skitarii Marshal (SUPPORT) must be allowed to co-attach with Tech-Priest Manipulus on Vanguard'
  );
  live = applyLeaderAttachmentChange(live, 'marsh', 'van', unitMap, admech, step4Roster).units;

  // Cybernetica Datasmith attaches to Kastelan Robots
  const dsTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'ds')!,
    live,
    unitMap
  );
  assert.ok(dsTargets.some((t) => t.bodyguard.instanceId === 'kast' && t.canAttach));

  // Dunerider (12 cap): fits 10 Vanguard + 2 attached characters (12/12), blocks Kataphron Breachers & Jump Pack Pteraxii
  const vanTransports = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'van')!,
    live,
    unitMap
  );
  const duneForVan = vanTransports.find((t) => t.transport.instanceId === 'dune');
  assert.equal(duneForVan?.canFit, true);
  assert.equal(duneForVan?.neededSlots, 12);

  const breachTransports = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'breach')!,
    live,
    unitMap
  );
  assert.equal(Boolean(breachTransports.find((t) => t.transport.instanceId === 'dune')?.canFit), false);

  const skyTransports = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'sky')!,
    live,
    unitMap
  );
  assert.equal(Boolean(skyTransports.find((t) => t.transport.instanceId === 'dune')?.canFit), false);

  // Pteraxii Skystalkers Deep Strike eligibility
  const skyDs = evaluateDeepStrikeEligibility(
    live.find((u) => u.instanceId === 'sky')!,
    live,
    unitMap,
    admech,
    step4Roster
  );
  assert.equal(skyDs.eligible, true);
});

test('Adeptus Mechanicus Doctrina Imperatives engine switches freely and tracks Haloscreed Overrides', () => {
  const admech = getFactionById('adeptus-mechanicus');
  let battle = createBattleFromRoster(DEFAULT_ADMECH_ROSTER, admech);

  assert.equal(battle.doctrinaImperatives?.activeImperative, 'protector');

  battle = selectDoctrinaImperative(battle, 'conqueror');
  assert.equal(battle.doctrinaImperatives?.activeImperative, 'conqueror');
  assert.ok(battle.logs[0].message.includes('征服指令'));

  // Unlimited free switch back
  battle = selectDoctrinaImperative(battle, 'protector');
  assert.equal(battle.doctrinaImperatives?.activeImperative, 'protector');

  battle = selectHaloOverride(battle, 'advance-charge');
  assert.equal(battle.doctrinaImperatives?.activeHaloOverride, 'advance-charge');
});

test('Emperor’s Children 2,000-pt & 1,000-pt 11E starters evaluate cleanly with 0 errors', () => {
  const ec = getFactionById('emperors-children');
  const eval2k = evaluateRoster(DEFAULT_EC_ROSTER, ec);
  const errs2k = getErrorMessages(eval2k);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(errs2k.length, 0, JSON.stringify(errs2k));

  const eval1k = evaluateRoster(STARTER_1000_EC_ROSTER, ec);
  const errs1k = getErrorMessages(eval1k);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(errs1k.length, 0, JSON.stringify(errs1k));
});

test('Emperor’s Children validators enforce Fulgrim Supreme Commander and LEGIONS OF EXCESS Carnival/Warlord/Cap rules', () => {
  const ec = getFactionById('emperors-children');

  // 1. Fulgrim Supreme Commander rule
  const fulgrimNotWl: ArmyRoster = {
    id: 'ec-fulgrim-sc',
    name: 'Fulgrim SC',
    factionId: 'emperors-children',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['ec-coterie-of-the-conceited'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('f1', 'ec-fulgrim', 1, { isWarlord: false }),
      makeUnit('l1', 'ec-lucius-the-eternal', 1, { isWarlord: true }),
    ],
  };
  const evalFulgrim = getErrorMessages(evaluateRoster(fulgrimNotWl, ec));
  assert.ok(
    evalFulgrim.some((e) => e.includes('福格瑞姆') || e.includes('Supreme Commander')),
    `Expected Fulgrim Supreme Commander error, got: ${JSON.stringify(evalFulgrim)}`
  );

  // 2. LEGIONS OF EXCESS blocked outside Carnival of Excess
  const daemonsWrongDet: ArmyRoster = {
    id: 'ec-daemons-wrong-det',
    name: 'Daemons without Carnival',
    factionId: 'emperors-children',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['ec-peerless-bladesmen'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('ex1', 'ec-lord-exultant', 1, { isWarlord: true }),
      makeUnit('d1', 'ec-daemonettes', 10),
    ],
  };
  const evalWrongDet = getErrorMessages(evaluateRoster(daemonsWrongDet, ec));
  assert.ok(
    evalWrongDet.some((e) => e.includes('Carnival of Excess') || e.includes('極樂狂歡節')),
    `Expected Carnival of Excess error, got: ${JSON.stringify(evalWrongDet)}`
  );

  // 3. LEGIONS OF EXCESS allowed in Carnival of Excess, but cannot be Warlord and respects 500-pt cap in 1,000-pt Incursion
  const daemonsCapAndWl: ArmyRoster = {
    id: 'ec-daemons-cap',
    name: 'Daemons Cap & Warlord',
    factionId: 'emperors-children',
    battleSize: 'incursion',
    selectedDetachmentIds: ['ec-carnival-of-excess'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('sh1', 'ec-shalaxi-helbane', 1, { isWarlord: true }), // 340
      makeUnit('ks1', 'ec-keeper-of-secrets', 1), // 265 => 605 > 500
    ],
  };
  const evalCapWl = getErrorMessages(evaluateRoster(daemonsCapAndWl, ec));
  assert.ok(
    evalCapWl.some((e) => e.includes('不可被指定為戰帥')),
    `Expected Legions of Excess Warlord ban, got: ${JSON.stringify(evalCapWl)}`
  );
  assert.ok(
    evalCapWl.some((e) => e.includes('500 分')),
    `Expected Legions of Excess 500-pt Incursion cap error, got: ${JSON.stringify(evalCapWl)}`
  );

  // 4. Legal Carnival of Excess with 10 Daemonettes (90 <= 500) & EC Warlord
  const legalCarnival: ArmyRoster = {
    id: 'ec-carnival-ok',
    name: 'Legal Carnival',
    factionId: 'emperors-children',
    battleSize: 'incursion',
    selectedDetachmentIds: ['ec-carnival-of-excess'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('ex1', 'ec-lord-exultant', 1, { isWarlord: true }),
      makeUnit('d1', 'ec-daemonettes', 10),
    ],
  };
  const evalLegal = getErrorMessages(evaluateRoster(legalCarnival, ec));
  assert.equal(evalLegal.length, 0, JSON.stringify(evalLegal));
});

test('Emperor’s Children Step 4 guardrails: Leader attachments, Rhino 12-cap vs Land Raider 14-cap (2-slot Terminators/Flawless Blades), and Deep Strike', () => {
  const ec = getFactionById('emperors-children');
  const unitMap = new Map(ec.units.map((u) => [u.id, u]));

  const step4Roster: ArmyRoster = {
    id: 'ec-step4',
    name: 'EC Step 4',
    factionId: 'emperors-children',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['ec-coterie-of-the-conceited'],
    updatedAt: '2026-12-06T00:00:00.000Z',
    units: [
      makeUnit('ex', 'ec-lord-exultant', 1, { isWarlord: true }),
      makeUnit('kako', 'ec-lord-kakophonist', 1),
      makeUnit('inf', 'ec-infractors', 10),
      makeUnit('nm', 'ec-noise-marines', 6),
      makeUnit('fb', 'ec-flawless-blades', 6),
      makeUnit('term', 'ec-chaos-terminators', 5),
      makeUnit('rhino', 'ec-chaos-rhino', 1),
      makeUnit('lr', 'ec-chaos-land-raider', 1),
    ],
  };
  const live = buildLiveUnitsFromRoster(step4Roster, ec);

  const exTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'ex')!,
    live,
    unitMap
  );
  assert.deepEqual(
    exTargets.filter((t) => t.canAttach).map((t) => t.bodyguard.instanceId),
    ['inf']
  );

  const kakoTargets = getEligibleBodyguardOptions(
    live.find((u) => u.instanceId === 'kako')!,
    live,
    unitMap
  );
  assert.deepEqual(
    kakoTargets.filter((t) => t.canAttach).map((t) => t.bodyguard.instanceId),
    ['nm', 'term']
  );

  // Rhino blocks Flawless Blades & Terminators; Land Raider (14 cap) fits 6 Flawless Blades (12/14) and 5 Terminators (10/14)
  const fbOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'fb')!,
    live,
    unitMap
  );
  assert.equal(Boolean(fbOpts.find((o) => o.transport.instanceId === 'rhino')?.canFit), false);
  const lrForFb = fbOpts.find((o) => o.transport.instanceId === 'lr');
  assert.equal(lrForFb?.canFit, true);
  assert.equal(lrForFb?.neededSlots, 12);

  const embarkFb = applyUnitEmbarkChange(live, 'fb', 'lr', unitMap);
  assert.equal(embarkFb.error, undefined);
  assert.equal(embarkFb.units.find((u) => u.instanceId === 'fb')?.embarkedInInstanceId, 'lr');

  const termOpts = getTransportOptionsForUnit(
    live.find((u) => u.instanceId === 'term')!,
    live,
    unitMap
  );
  assert.equal(Boolean(termOpts.find((o) => o.transport.instanceId === 'rhino')?.canFit), false);
  const lrForTerm = termOpts.find((o) => o.transport.instanceId === 'lr');
  assert.equal(lrForTerm?.canFit, true);
  assert.equal(lrForTerm?.neededSlots, 10);

  // Deep Strike eligibility on Chaos Terminators
  const termDs = evaluateDeepStrikeEligibility(
    live.find((u) => u.instanceId === 'term')!,
    live,
    unitMap,
    ec,
    step4Roster
  );
  assert.equal(termDs.eligible, true);
});

test('Emperor’s Children Thrill Seekers target-lock auto-clears on phase advance and Coterie Pledge settles Pact Points', () => {
  const ec = getFactionById('emperors-children');
  let battle = createBattleFromRoster(DEFAULT_EC_ROSTER, ec);

  // Lock 2 enemy units in shooting phase
  battle = addTargetedEnemyThisPhase(battle, '星際戰士中隊 A');
  battle = addTargetedEnemyThisPhase(battle, '無畏機甲 B');
  assert.deepEqual(battle.thrillSeekers?.targetedEnemiesThisPhase, [
    '星際戰士中隊 A',
    '無畏機甲 B',
  ]);

  // Advancing phase automatically clears phase-scoped Thrill Seekers target locks!
  battle = advanceBattlePhase(battle);
  assert.deepEqual(battle.thrillSeekers?.targetedEnemiesThisPhase, []);

  // Coterie of the Conceited Pledge & Pact Points settlement
  battle = setCoteriePledge(battle, 3);
  battle = adjustCoterieDestroyed(battle, 3);
  const settled = settleCoterieRound(battle);
  assert.equal(settled.met, true);
  assert.equal(settled.gained, 3);
  battle = settled.nextBattle;
  assert.equal(battle.thrillSeekers?.coteriePactPoints, 3);
  assert.equal(battle.thrillSeekers?.coteriePledge, 0);
  assert.equal(battle.thrillSeekers?.coterieDestroyedThisRound, 0);
  assert.ok(battle.logs[0].message.includes('誓約達成'));
});

test('40K11E share code roundtrip & Dual-Player Battle (AdMech vs Emperor’s Children) preserve isolated faction state', () => {
  const admechCode = encodeRosterShareCode(DEFAULT_ADMECH_ROSTER);
  const decodedAdmech = decodeRosterShareCode(admechCode);
  assert.equal(decodedAdmech.factionId, 'adeptus-mechanicus');
  assert.equal(decodedAdmech.units.length, DEFAULT_ADMECH_ROSTER.units.length);

  const ecCode = encodeRosterShareCode(DEFAULT_EC_ROSTER);
  const decodedEc = decodeRosterShareCode(ecCode);
  assert.equal(decodedEc.factionId, 'emperors-children');
  assert.equal(decodedEc.units.length, DEFAULT_EC_ROSTER.units.length);

  let dual = createDualPlayerBattle({
    rosterA: DEFAULT_ADMECH_ROSTER,
    rosterB: DEFAULT_EC_ROSTER,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'purge-the-foe',
      dispositionB: 'purge-the-foe',
      deploymentId: 'hammer-and-anvil',
      layout: 'A',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  // Mutate AdMech (Player A)
  dual = selectDoctrinaImperative(dual, 'conqueror');
  assert.equal(dual.doctrinaImperatives?.activeImperative, 'conqueror');

  // Switch to Emperor's Children (Player B)
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'emperors-children');
  assert.equal(dual.doctrinaImperatives, undefined);
  dual = addTargetedEnemyThisPhase(dual, '火星爬行戰車');
  dual = setCoteriePledge(dual, 2);
  dual = adjustCoterieDestroyed(dual, 2);
  dual = settleCoterieRound(dual).nextBattle;
  assert.equal(dual.thrillSeekers?.coteriePactPoints, 2);

  // Switch back to AdMech (Player A) and verify state persisted cleanly
  dual = switchBattleViewingPlayer(dual, 'A');
  assert.equal(dual.factionId, 'adeptus-mechanicus');
  assert.equal(dual.doctrinaImperatives?.activeImperative, 'conqueror');
  assert.equal(dual.thrillSeekers, undefined);
  assert.equal(getFactionConfig('adeptus-mechanicus').nameZh, '機械修會');
  assert.equal(getFactionConfig('emperors-children').nameZh, '帝皇之子');
});
