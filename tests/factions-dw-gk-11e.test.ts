import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import {
  getFactionArmyRuleWidgets,
  getFactionConfig,
  isFactionReady,
  registerFactionArmyRuleWidget,
} from '../src/core/faction-registry.ts';
import {
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import {
  DEFAULT_DW_ROSTER,
  STARTER_1000_DW_ROSTER,
} from '../src/factions/deathwatch/default-roster.ts';
import {
  DEFAULT_GK_ROSTER,
  STARTER_1000_GK_ROSTER,
} from '../src/factions/grey-knights/default-roster.ts';
import {
  deployUnitFromGateOfInfinity,
  getGateOfInfinityLimit,
  getGatePickupEligibleUnits,
  pickupUnitViaGateOfInfinity,
} from '../src/factions/grey-knights/gate-of-infinity-engine.ts';
import { isSpaceMarinesFamily } from '../src/factions/space-marines/combat-doctrines-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const dwConfig = getFactionConfig('deathwatch');
const gkConfig = getFactionConfig('grey-knights');
const dwById = new Map(dwConfig.units.map((u) => [u.id, u]));
const gkById = new Map(gkConfig.units.map((u) => [u.id, u]));

test('Deathwatch 11E #1: extends space-marines cleanly (76 units, 16 detachments, excludes other Chapters + Scout/Terminator, 0-error 1k & 2k starters)', () => {
  assert.equal(FACTION_CATALOG.filter((e) => e.status === 'ready').length, 29);
  assert.equal(isFactionReady('deathwatch'), true);
  assert.equal(isSpaceMarinesFamily('deathwatch'), true);

  assert.equal(dwConfig.units.length, 76);
  assert.equal(dwConfig.detachments.length, 16);

  // Unique DW units present
  for (const id of [
    'dw-watch-master',
    'dw-watch-captain-artemis',
    'dw-deathwatch-veterans',
    'dw-decimus-kill-team',
    'dw-terminator-squad',
    'dw-fortis-kill-team',
    'dw-indomitor-kill-team',
    'dw-spectrus-kill-team',
    'dw-talonstrike-kill-team',
    'dw-corvus-blackstar',
  ]) {
    assert.ok(dwById.has(id), `Missing Deathwatch unit ${id}`);
  }
  // Excludes First Founding Chapter units & prohibited generic SM units per MFM v1.6
  for (const banned of [
    'sm-roboute-guilliman',
    'sm-marneus-calgar',
    'sm-scout-squad',
    'sm-terminator-squad',
    'sm-terminator-assault-squad',
  ]) {
    assert.equal(dwById.has(banned), false, `Deathwatch must exclude ${banned}`);
  }

  // Black Spear Task Force 3 DP
  const blackSpear = dwConfig.detachments.find((d) => d.id === 'dw-black-spear-task-force');
  assert.ok(blackSpear);
  assert.equal(blackSpear.dpCost, 3);
  assert.equal(blackSpear.enhancements.length, 4);
  assert.equal(blackSpear.stratagems.length, 6);

  // 0-error 2,000-pt & 1,000-pt starters
  const sum2k = evaluateRoster(DEFAULT_DW_ROSTER, dwConfig.baseline, dwConfig.validators);
  assert.equal(sum2k.isValid, true, JSON.stringify(sum2k.issues));
  assert.equal(sum2k.totalPoints, 1990);
  assert.equal(sum2k.dpUsed, 3);

  const sum1k = evaluateRoster(STARTER_1000_DW_ROSTER, dwConfig.baseline, dwConfig.validators);
  assert.equal(sum1k.isValid, true, JSON.stringify(sum1k.issues));
  assert.equal(sum1k.totalPoints, 990);
  assert.equal(sum1k.dpUsed, 3); // Single 3-DP Black Spear legal in 11E Incursion
});

test('Deathwatch 11E #2: Step 4 formation guardrails (Kill Team leader attachment, Corvus Blackstar 2-slot Gravis/Term, Decimus blocked from Impulsor, Deep Strike)', () => {
  const battle = createBattleFromRoster(DEFAULT_DW_ROSTER, dwConfig.baseline, {
    opponentFaction: 'Tyranids',
    missionPack: 'Chapter Approved 2026-27',
    forceDisposition: 'Purge the Foe',
    goingFirst: true,
  });

  // Watch Master attaches ONLY to Deathwatch Veterans, Decimus Kill Team, Fortis Kill Team
  const wm = battle.liveUnits.find((u) => u.unitId === 'dw-watch-master')!;
  const wmTargets = getEligibleBodyguardOptions(wm, battle.liveUnits, dwById);
  assert.deepEqual(
    wmTargets.map((t) => t.bodyguard.unitId).sort(),
    ['dw-deathwatch-veterans', 'dw-decimus-kill-team', 'dw-fortis-kill-team']
  );

  // Inherited Gravis Captain attaches to Indomitor Kill Team
  const gravisCap = battle.liveUnits.find((u) => u.unitId === 'sm-captain-gravis')!;
  const gravisTargets = getEligibleBodyguardOptions(gravisCap, battle.liveUnits, dwById);
  assert.ok(gravisTargets.some((t) => t.bodyguard.unitId === 'dw-indomitor-kill-team'));

  // Deathwatch Terminators have Deep Strike & fit in Corvus Blackstar (5m * 2 = 10/12 slots)
  const dwTerm = battle.liveUnits.find((u) => u.unitId === 'dw-terminator-squad')!;
  assert.equal(
    evaluateDeepStrikeEligibility(dwTerm, battle.liveUnits, dwById, dwConfig.baseline).eligible,
    true
  );
  const termTransports = getTransportOptionsForUnit(dwTerm, battle.liveUnits, dwById);
  assert.ok(termTransports.some((t) => t.transport.unitId === 'dw-corvus-blackstar'));

  // Decimus Kill Team (has GRAVIS keyword) is blocked from Impulsor in 1k roster
  const battle1k = createBattleFromRoster(STARTER_1000_DW_ROSTER, dwConfig.baseline, {
    opponentFaction: 'Orks',
    missionPack: 'Chapter Approved 2026-27',
    forceDisposition: 'Priority Assets',
    goingFirst: true,
  });
  const decimus = battle1k.liveUnits.find((u) => u.unitId === 'dw-decimus-kill-team')!;
  const decTransports = getTransportOptionsForUnit(decimus, battle1k.liveUnits, dwById);
  assert.equal(
    decTransports.some((t) => t.transport.unitId === 'sm-impulsor'),
    false,
    'Decimus Kill Team (GRAVIS) must NOT be allowed in Impulsor'
  );
});

test('Grey Knights 11E #1: 26 non-Legends units (0 Legends), 9 detachments (0 Unique Tags), 0-error 1k & 2k starters', () => {
  assert.equal(isFactionReady('grey-knights'), true);
  assert.equal(isSpaceMarinesFamily('grey-knights'), false);
  assert.equal(gkConfig.units.length, 26);
  assert.equal(gkConfig.detachments.length, 9);

  // Zero Legends units (Kaldor Draigo, Stern, Servitors excluded)
  assert.equal(gkById.has('gk-kaldor-draigo'), false);
  assert.equal(gkById.has('gk-brother-captain-stern'), false);
  assert.equal(gkById.has('gk-servitors'), false);

  // Zero Unique Tags across all 9 detachments per MFM v1.6
  for (const det of gkConfig.detachments) {
    assert.equal(det.exclusiveTag, undefined, `${det.id} should have no Unique Tag`);
  }

  // 0-error 2,000-pt & 1,000-pt starters
  const sum2k = evaluateRoster(DEFAULT_GK_ROSTER, gkConfig.baseline, gkConfig.validators);
  assert.equal(sum2k.isValid, true, JSON.stringify(sum2k.issues));
  assert.equal(sum2k.totalPoints, 1985);
  assert.equal(sum2k.dpUsed, 3);

  const sum1k = evaluateRoster(STARTER_1000_GK_ROSTER, gkConfig.baseline, gkConfig.validators);
  assert.equal(sum1k.isValid, true, JSON.stringify(sum1k.issues));
  assert.equal(sum1k.totalPoints, 1000);
  assert.equal(sum1k.dpUsed, 3);
});

test('Grey Knights 11E #2: Step 4 formation guardrails (Crowe ONLY Purifiers, Terminator leaders ONLY Term/Paladin, Rhino blocks Terminators, Land Raider 2-slot)', () => {
  const battle = createBattleFromRoster(DEFAULT_GK_ROSTER, gkConfig.baseline, {
    opponentFaction: 'Deathwatch',
    missionPack: 'Chapter Approved 2026-27',
    forceDisposition: 'Take and Hold',
    goingFirst: true,
  });

  // Crowe attaches ONLY to Purifier Squads
  const crowe = battle.liveUnits.find((u) => u.unitId === 'gk-castellan-crowe')!;
  const croweTargets = getEligibleBodyguardOptions(crowe, battle.liveUnits, gkById);
  assert.equal(croweTargets.length, 2);
  assert.ok(croweTargets.every((t) => t.bodyguard.unitId === 'gk-purifier-squad'));

  // Voldus attaches ONLY to Brotherhood Terminator Squad or Paladin Squad
  const voldus = battle.liveUnits.find((u) => u.unitId === 'gk-grand-master-voldus')!;
  const voldusTargets = getEligibleBodyguardOptions(voldus, battle.liveUnits, gkById);
  assert.deepEqual(
    voldusTargets.map((t) => t.bodyguard.unitId).sort(),
    ['gk-brotherhood-terminator-squad', 'gk-paladin-squad']
  );

  // Build mini roster with Rhino, Land Raider, Terminators (5m), and Strike Squad (5m)
  const miniRoster: ArmyRoster = {
    id: 'gk-transport-check',
    name: 'GK Transport Check',
    factionId: 'grey-knights',
    battleSize: 'incursion',
    selectedDetachmentIds: ['gk-sanctic-spearhead'],
    units: [
      { ...createDefaultRosterUnit(gkById.get('gk-grand-master')!), isWarlord: true },
      { ...createDefaultRosterUnit(gkById.get('gk-brotherhood-terminator-squad')!), modelCount: 5 },
      { ...createDefaultRosterUnit(gkById.get('gk-strike-squad')!), modelCount: 5 },
      createDefaultRosterUnit(gkById.get('gk-rhino')!),
      createDefaultRosterUnit(gkById.get('gk-land-raider')!),
    ],
    updatedAt: '2026-12-02T00:00:00.000Z',
  };
  const miniBattle = createBattleFromRoster(miniRoster, gkConfig.baseline, {
    opponentFaction: 'Orks',
    missionPack: 'Chapter Approved 2026-27',
    forceDisposition: 'Priority Assets',
    goingFirst: true,
  });
  const terms = miniBattle.liveUnits.find((u) => u.unitId === 'gk-brotherhood-terminator-squad')!;
  const termTrans = getTransportOptionsForUnit(terms, miniBattle.liveUnits, gkById);
  assert.equal(
    termTrans.some((t) => t.transport.unitId === 'gk-rhino'),
    false,
    'Rhino must block Grey Knights Terminators'
  );
  assert.equal(
    termTrans.some((t) => t.transport.unitId === 'gk-land-raider'),
    true,
    'Land Raider (cap 12) must fit 5 Grey Knights Terminators (10 slots)'
  );
});

test('Grey Knights 11E #3: Gate of Infinity engine enforces battle size cap (2/3/4), updates Strategic Reserves & logs, and deploys back to board', () => {
  registerFactionArmyRuleWidget('grey-knights', {
    id: 'gk-gate-of-infinity',
    nameZh: '無限之門',
    nameEn: 'Gate of Infinity',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: (() => null) as unknown as never,
  });
  assert.ok(
    getFactionArmyRuleWidgets('grey-knights', 'fight', 'opponent').some(
      (w) => w.id === 'gk-gate-of-infinity'
    )
  );

  // Incursion 1,000 pts -> max 2 units
  let battle1k = createBattleFromRoster(STARTER_1000_GK_ROSTER, gkConfig.baseline, {
    opponentFaction: 'Deathwatch',
    missionPack: 'Chapter Approved 2026-27',
    forceDisposition: 'Take and Hold',
    goingFirst: false,
  });
  assert.equal(getGateOfInfinityLimit('incursion', battle1k).totalLimit, 2);
  assert.equal(getGateOfInfinityLimit('strike-force', battle1k).totalLimit, 3);
  assert.equal(getGateOfInfinityLimit('onslaught', battle1k).totalLimit, 4);

  const eligible = getGatePickupEligibleUnits(battle1k, gkConfig.baseline);
  assert.ok(eligible.length >= 3);

  // Pick up 2 units -> OK
  const r1 = pickupUnitViaGateOfInfinity(battle1k, eligible[0].instanceId, gkConfig.baseline, 'incursion');
  assert.equal(r1.ok, true);
  battle1k = r1.nextBattle;
  assert.equal(
    battle1k.liveUnits.find((u) => u.instanceId === eligible[0].instanceId)?.deploymentStatus,
    'strategic-reserves'
  );

  const r2 = pickupUnitViaGateOfInfinity(battle1k, eligible[1].instanceId, gkConfig.baseline, 'incursion');
  assert.equal(r2.ok, true);
  battle1k = r2.nextBattle;

  // 3rd pickup in 1,000 pts Incursion -> blocked by cap 2!
  const r3 = pickupUnitViaGateOfInfinity(battle1k, eligible[2].instanceId, gkConfig.baseline, 'incursion');
  assert.equal(r3.ok, false);
  assert.match(r3.error ?? '', /2\/2/);

  // Deploy 1st unit back to board -> deploymentStatus === 'board'
  const dep = deployUnitFromGateOfInfinity(battle1k, eligible[0].instanceId);
  assert.equal(dep.ok, true);
  battle1k = dep.nextBattle;
  assert.equal(
    battle1k.liveUnits.find((u) => u.instanceId === eligible[0].instanceId)?.deploymentStatus,
    'board'
  );
  assert.equal(battle1k.gateOfInfinity?.inGateUnitIds.includes(eligible[0].instanceId), false);
});

test('Deathwatch & Grey Knights #4: 40K11E share code roundtrip & Dual-Player Battle (Grey Knights vs Deathwatch)', () => {
  for (const [roster, cfg] of [
    [DEFAULT_DW_ROSTER, dwConfig],
    [DEFAULT_GK_ROSTER, gkConfig],
  ] as const) {
    const code = encodeRosterShareCode(roster);
    assert.ok(code.startsWith('40K11E:'));
    const decoded = decodeRosterShareCode(code, cfg.baseline);
    assert.equal(decoded.factionId, roster.factionId);
    assert.equal(decoded.units.length, roster.units.length);
  }

  // Dual-player battle: Player A = Grey Knights, Player B = Deathwatch
  const dual = createDualPlayerBattle({
    rosterA: DEFAULT_GK_ROSTER,
    factionA: gkConfig.baseline,
    rosterB: DEFAULT_DW_ROSTER,
    factionB: dwConfig.baseline,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'purge-the-foe',
      primaryMissionIdA: 'pm-take-and-hold',
      primaryMissionIdB: 'pm-purge-the-foe',
      layout: 'layout-1',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
  });

  assert.equal(dual.factionId, 'grey-knights');
  assert.ok(dual.gateOfInfinity, 'Player A (Grey Knights) should initialize gateOfInfinity');

  const asB = switchBattleViewingPlayer(dual, 'B');
  assert.equal(asB.factionId, 'deathwatch');
  assert.ok(asB.combatDoctrines, 'Player B (Deathwatch) should initialize combatDoctrines');
});
