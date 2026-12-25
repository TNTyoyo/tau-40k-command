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
  isSupportCharacter,
} from '../src/core/formation-engine.ts';
import {
  decodeRosterShareCode,
  encodeRosterShareCode,
} from '../src/core/rosz-parser.ts';
import {
  addMiracleDie,
  rollAndAddMiracleDie,
  spendMiracleDie,
} from '../src/factions/adepta-sororitas/miracle-dice-engine.ts';
import {
  clearGuardOrderForUnit,
  getEffectiveGuardOrder,
  GUARD_ORDERS,
  issueGuardOrder,
} from '../src/factions/astra-militarum/voice-of-command-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const amConfig = getFactionConfig('astra-militarum');
const asConfig = getFactionConfig('adepta-sororitas');

const amUnitMap = new Map(amConfig.units.map((u) => [u.id, u]));
const asUnitMap = new Map(asConfig.units.map((u) => [u.id, u]));

test('FACTION_CATALOG reaches 29 / 29 ready factions with Astra Militarum & Adepta Sororitas live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 29);
  assert.equal(isFactionReady('astra-militarum'), true);
  assert.equal(isFactionReady('adepta-sororitas'), true);

  assert.equal(amConfig.units.length, 72);
  assert.equal(amConfig.detachments.length, 11);
  assert.equal(asConfig.units.length, 33);
  assert.equal(asConfig.detachments.length, 8);

  for (const det of [...amConfig.detachments, ...asConfig.detachments]) {
    assert.ok(
      det.unlockedDispositions && det.unlockedDispositions.length > 0,
      `Detachment ${det.id} must have unlockedDispositions`
    );
  }
});

test('Astra Militarum 11E: 0-error 2k (1955) & 1k (980) starters, ABHUMAN/RECON mutex tags, wargear costs & validators', () => {
  const eval2k = evaluateRoster(amConfig.defaultRoster, amConfig.baseline);
  assert.equal(eval2k.totalPoints, 1955);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(amConfig.starter1000Roster!, amConfig.baseline);
  assert.equal(eval1k.totalPoints, 980);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // ABHUMAN mutex: Grizzled Company (3DP) + Abhuman Auxiliaries (1DP) blocked
  const abhumanMutexRoster: ArmyRoster = {
    ...amConfig.defaultRoster,
    battleSize: 'onslaught', // 4 DP budget so only mutex triggers
    selectedDetachmentIds: ['am-grizzled-company', 'am-abhuman-auxiliaries'],
  };
  const abhumanRes = evaluateRoster(abhumanMutexRoster, amConfig.baseline);
  assert.ok(
    abhumanRes.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'ABHUMAN exclusive tag should block pairing Grizzled Company + Abhuman Auxiliaries'
  );

  // RECON mutex: Recon Element (2DP) + Designation Force (1DP) blocked
  const reconMutexRoster: ArmyRoster = {
    ...amConfig.defaultRoster,
    selectedDetachmentIds: ['am-recon-element', 'am-designation-force'],
  };
  const reconRes = evaluateRoster(reconMutexRoster, amConfig.baseline);
  assert.ok(
    reconRes.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'RECON exclusive tag should block pairing Recon Element + Designation Force'
  );

  // MFM v1.6 Leman Russ wargear costs: +5 Lascannon, +10 Multi-meltas
  const lrbtRoster: ArmyRoster = {
    id: 'test-lrbt-cost',
    name: 'Test LRBT Wargear',
    factionId: 'astra-militarum',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['am-combined-arms'],
    updatedAt: '2026-12-02T00:00:00.000Z',
    units: [
      {
        instanceId: 'u-castellan',
        unitId: 'am-cadian-castellan',
        modelCount: 1,
        isWarlord: true,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '堡主', choices: {} }],
      },
      {
        instanceId: 'u-lrbt',
        unitId: 'am-leman-russ-battle-tank',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: { 'am-leman-russ-battle-tank-opt2': 'am-leman-russ-battle-tank-opt2-3' },
        modelSelections: [{ modelIndex: 1, label: '黎曼魯斯', choices: {} }],
      },
    ],
  };
  const lrbtEval = evaluateRoster(lrbtRoster, amConfig.baseline);
  assert.equal(lrbtEval.unitPricing['u-lrbt'].wargearPoints, 15);
  assert.equal(lrbtEval.unitPricing['u-lrbt'].totalPoints, 175); // 160 base + 5 + 10

  // Validator 1: Lord Solar Leontus must be Warlord
  const badLeontusRoster: ArmyRoster = {
    ...amConfig.defaultRoster,
    units: amConfig.defaultRoster.units.map((u) => ({
      ...u,
      isWarlord: u.unitId === 'am-ursula-creed',
    })),
  };
  const leontusEval = evaluateRoster(badLeontusRoster, amConfig.baseline);
  assert.ok(leontusEval.issues.some((i) => i.code === 'AM_LEONTUS_MUST_BE_WARLORD'));

  // Validator 2: Commissar Graves mounted & foot mutual exclusion
  const gravesMutexRoster: ArmyRoster = {
    ...lrbtRoster,
    units: [
      ...lrbtRoster.units,
      {
        instanceId: 'u-graves-1',
        unitId: 'am-commissar-graves',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '格蕾芙絲（車）', choices: {} }],
      },
      {
        instanceId: 'u-graves-2',
        unitId: 'am-commissar-graves-foot',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '格蕾芙絲（徒步）', choices: {} }],
      },
    ],
  };
  const gravesEval = evaluateRoster(gravesMutexRoster, amConfig.baseline);
  assert.ok(gravesEval.issues.some((i) => i.code === 'AM_COMMISSAR_GRAVES_MUTEX'));
});

test('Astra Militarum 11E Step 4: Battleline dual-leader (Creed + Cadian Command Squad), Chimera Ogryn/Artillery & Taurox Prime Scions guardrails', () => {
  const cadianCmd = amUnitMap.get('am-cadian-command-squad')!;
  assert.equal(isSupportCharacter(cadianCmd), true);

  const testRoster: ArmyRoster = {
    id: 'am-step4-test',
    name: 'Step 4 Guardrails',
    factionId: 'astra-militarum',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['am-combined-arms'],
    updatedAt: '2026-12-02T00:00:00.000Z',
    units: [
      {
        instanceId: 'u-creed',
        unitId: 'am-ursula-creed',
        modelCount: 1,
        isWarlord: true,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '克里德', choices: {} }],
      },
      {
        instanceId: 'u-cmd',
        unitId: 'am-cadian-command-squad',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: Array.from({ length: 5 }, (_, i) => ({ modelIndex: i + 1, label: `指揮 #${i + 1}`, choices: {} })),
      },
      {
        instanceId: 'u-cadians',
        unitId: 'am-cadian-shock-troops',
        modelCount: 10,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: Array.from({ length: 10 }, (_, i) => ({ modelIndex: i + 1, label: `卡迪安 #${i + 1}`, choices: {} })),
      },
      {
        instanceId: 'u-ogryn',
        unitId: 'am-bullgryn-squad',
        modelCount: 6,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: Array.from({ length: 6 }, (_, i) => ({ modelIndex: i + 1, label: `歐格林 #${i + 1}`, choices: {} })),
      },
      {
        instanceId: 'u-artillery',
        unitId: 'am-artillery-team',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '砲組', choices: {} }],
      },
      {
        instanceId: 'u-scions',
        unitId: 'am-tempestus-scions',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: Array.from({ length: 5 }, (_, i) => ({ modelIndex: i + 1, label: `暴風兵 #${i + 1}`, choices: {} })),
      },
      {
        instanceId: 'u-chimera',
        unitId: 'am-chimera',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '奇美拉', choices: {} }],
      },
      {
        instanceId: 'u-taurox-prime',
        unitId: 'am-taurox-prime',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [{ modelIndex: 1, label: '至尊陶洛斯', choices: {} }],
      },
    ],
  };

  let units = buildLiveUnitsFromRoster(testRoster, amConfig.baseline);

  // Dual-leader: Ursula Creed + Cadian Command Squad co-attach to Cadian Shock Troops!
  const attach1 = applyLeaderAttachmentChange(units, 'u-creed', 'u-cadians', amUnitMap);
  assert.equal(attach1.noticeZh, undefined);
  units = attach1.units;
  assert.equal(units.find((u) => u.instanceId === 'u-creed')?.attachedToInstanceId, 'u-cadians');

  const attach2 = applyLeaderAttachmentChange(units, 'u-cmd', 'u-cadians', amUnitMap);
  assert.equal(attach2.noticeZh, undefined);
  units = attach2.units;
  assert.equal(units.find((u) => u.instanceId === 'u-cmd')?.attachedToInstanceId, 'u-cadians');

  // Chimera transport checks: 6 Bullgryn = 18 slots > 12 -> blocked; Artillery blocked
  const ogrynUnit = units.find((u) => u.instanceId === 'u-ogryn')!;
  const ogrynTransportOpts = getTransportOptionsForUnit(ogrynUnit, units, amUnitMap);
  const ogrynChimera = ogrynTransportOpts.find((o) => o.transport.instanceId === 'u-chimera');
  assert.ok(ogrynChimera && !ogrynChimera.canFit, '6 Ogryns (18 slots) must not fit in 12-cap Chimera');

  const artUnit = units.find((u) => u.instanceId === 'u-artillery')!;
  const artOpts = getTransportOptionsForUnit(artUnit, units, amUnitMap);
  assert.equal(artOpts.filter((o) => o.canFit).length, 0, 'ARTILLERY must not embark in any transport');

  // Taurox Prime: allows Tempestus Scions, blocks Cadian Shock Troops
  const scionsEmbark = applyUnitEmbarkChange(units, 'u-scions', 'u-taurox-prime', amUnitMap);
  assert.equal(scionsEmbark.noticeZh, undefined);
  assert.equal(
    scionsEmbark.units.find((u) => u.instanceId === 'u-scions')?.embarkedInInstanceId,
    'u-taurox-prime'
  );

  // Unattached Cadians (10 models <= 12 cap) still blocked from Taurox Prime (missing MILITARUM TEMPESTUS)
  const unattachedUnits = buildLiveUnitsFromRoster(testRoster, amConfig.baseline);
  const cadianTaurox = applyUnitEmbarkChange(unattachedUnits, 'u-cadians', 'u-taurox-prime', amUnitMap);
  assert.ok(Boolean(cadianTaurox.noticeZh), 'Taurox Prime must only allow MILITARUM TEMPESTUS infantry');
  assert.equal(
    cadianTaurox.units.find((u) => u.instanceId === 'u-cadians')?.embarkedInInstanceId,
    undefined
  );

  // Deep Strike eligibility: Scions YES, Cadian Shock Troops NO
  const scionsUnit = unattachedUnits.find((u) => u.instanceId === 'u-scions')!;
  const cadianUnit = unattachedUnits.find((u) => u.instanceId === 'u-cadians')!;
  assert.equal(evaluateDeepStrikeEligibility(scionsUnit, unattachedUnits, amUnitMap).eligible, true);
  assert.equal(evaluateDeepStrikeEligibility(cadianUnit, unattachedUnits, amUnitMap).eligible, false);
});

test('Astra Militarum 11E Voice of Command Engine: 6 Orders, assign/replace, Battle-shock block, auto-clear on next my Command phase', () => {
  assert.equal(GUARD_ORDERS.length, 6);
  let battle = createBattleFromRoster(amConfig.defaultRoster, amConfig.baseline, '對手', '標準', '標準', true);
  const kasrkinId = 'am-2k-kasrkin';

  // Issue Take Aim!
  const res1 = issueGuardOrder(battle, kasrkinId, 'take-aim');
  assert.equal(res1.ok, true);
  battle = res1.nextBattle;
  assert.equal(getEffectiveGuardOrder(battle, kasrkinId)?.id, 'take-aim');

  // Replace with Move! Move! Move!
  const res2 = issueGuardOrder(battle, kasrkinId, 'move-move-move');
  assert.equal(res2.ok, true);
  battle = res2.nextBattle;
  assert.equal(getEffectiveGuardOrder(battle, kasrkinId)?.id, 'move-move-move');

  // Persists across Movement / Shooting / Charge / Fight AND into Opponent Turn
  battle = advanceBattlePhase(battle); // movement
  assert.equal(battle.phase, 'movement');
  assert.equal(getEffectiveGuardOrder(battle, kasrkinId)?.id, 'move-move-move');
  battle = switchToOpponentTurn(battle); // opponent command (round 1)
  assert.equal(battle.activeTurn, 'opponent');
  assert.equal(getEffectiveGuardOrder(battle, kasrkinId)?.id, 'move-move-move');

  // Auto-clears at start of next my Command phase!
  battle = switchToMyTurn(battle); // my command (round 2)
  assert.equal(battle.activeTurn, 'mine');
  assert.equal(battle.round, 2);
  assert.equal(getEffectiveGuardOrder(battle, kasrkinId), undefined);
  assert.equal(battle.voiceOfCommand?.lastClearedRound, 2);

  // Battle-shocked unit cannot receive Orders
  battle = {
    ...battle,
    liveUnits: battle.liveUnits.map((u) =>
      u.instanceId === kasrkinId ? { ...u, isBattleShocked: true } : u
    ),
  };
  const blockedRes = issueGuardOrder(battle, kasrkinId, 'take-aim');
  assert.equal(blockedRes.ok, false);
  assert.ok(blockedRes.error?.includes('戰鬥震懾'));

  // Clear Order helper works on non-shocked unit
  const rogalId = 'am-2k-dorn-cmd';
  battle = issueGuardOrder(battle, rogalId, 'take-cover').nextBattle;
  assert.equal(getEffectiveGuardOrder(battle, rogalId)?.id, 'take-cover');
  battle = clearGuardOrderForUnit(battle, rogalId);
  assert.equal(getEffectiveGuardOrder(battle, rogalId), undefined);
});

test('Adepta Sororitas 11E: 0-error 2k (1975) & 1k (1000) starters, REVEREND mutex, Morvenn Vahl Warlord validator, 4 Support characters & Step 4 guardrails', () => {
  const eval2k = evaluateRoster(asConfig.defaultRoster, asConfig.baseline);
  assert.equal(eval2k.totalPoints, 1975);
  assert.equal(eval2k.issues.filter((i) => i.severity === 'error').length, 0);

  const eval1k = evaluateRoster(asConfig.starter1000Roster!, asConfig.baseline);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.issues.filter((i) => i.severity === 'error').length, 0);

  // REVEREND mutex: Champions of Faith (2DP) + Sacred Champions (1DP) blocked
  const revMutexRoster: ArmyRoster = {
    ...asConfig.defaultRoster,
    selectedDetachmentIds: ['as-champions-of-faith', 'as-sacred-champions'],
  };
  const revEval = evaluateRoster(revMutexRoster, asConfig.baseline);
  assert.ok(
    revEval.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'REVEREND exclusive tag must block Champions of Faith + Sacred Champions'
  );

  // Morvenn Vahl Supreme Commander validator
  const badVahlRoster: ArmyRoster = {
    ...asConfig.defaultRoster,
    units: asConfig.defaultRoster.units.map((u) => ({
      ...u,
      isWarlord: u.unitId === 'as-canoness',
    })),
  };
  const vahlEval = evaluateRoster(badVahlRoster, asConfig.baseline);
  assert.ok(vahlEval.issues.some((i) => i.code === 'AS_VAHL_MUST_BE_WARLORD'));

  // All 4 Support characters have isSupportLeader: true
  for (const supId of ['as-hospitaller', 'as-imagifier', 'as-dialogus', 'as-dogmata']) {
    const ds = asUnitMap.get(supId);
    assert.ok(ds, `${supId} must exist`);
    assert.equal(isSupportCharacter(ds), true, `${supId} must be marked isSupportLeader`);
  }

  // Step 4 Leader + Support co-attachment: Canoness + Hospitaller on Celestian Sacresants
  let units = buildLiveUnitsFromRoster(asConfig.defaultRoster, asConfig.baseline);
  const canonessUnit = units.find((u) => u.instanceId === 'as-2k-canoness')!;
  const canonessTargets = getEligibleBodyguardOptions(canonessUnit, units, asUnitMap);
  assert.ok(canonessTargets.some((o) => o.bodyguard.instanceId === 'as-2k-sacresants' && o.canAttach));
  const a1 = applyLeaderAttachmentChange(units, 'as-2k-canoness', 'as-2k-sacresants', asUnitMap);
  assert.equal(a1.noticeZh, undefined);
  units = a1.units;
  const a2 = applyLeaderAttachmentChange(units, 'as-2k-hospitaller', 'as-2k-sacresants', asUnitMap);
  assert.equal(a2.noticeZh, undefined);
  units = a2.units;
  assert.equal(units.find((u) => u.instanceId === 'as-2k-hospitaller')?.attachedToInstanceId, 'as-2k-sacresants');

  // Transport guardrails: Sororitas Rhino blocks JUMP PACK (Seraphim), Immolator blocks 10-model BSS
  const seraphimRhino = applyUnitEmbarkChange(units, 'as-2k-seraphim', 'as-2k-rhino', asUnitMap);
  assert.ok(Boolean(seraphimRhino.noticeZh), 'Sororitas Rhino must block JUMP PACK units');
  assert.equal(
    seraphimRhino.units.find((u) => u.instanceId === 'as-2k-seraphim')?.embarkedInInstanceId,
    undefined
  );

  const bssImmolator = applyUnitEmbarkChange(units, 'as-2k-bss-1', 'as-2k-immolator', asUnitMap);
  assert.ok(Boolean(bssImmolator.noticeZh), 'Immolator (cap 6) must block 10-model Battle Sisters Squad');
  assert.equal(
    bssImmolator.units.find((u) => u.instanceId === 'as-2k-bss-1')?.embarkedInInstanceId,
    undefined
  );

  const bssRhino = applyUnitEmbarkChange(units, 'as-2k-bss-1', 'as-2k-rhino', asUnitMap);
  assert.equal(bssRhino.noticeZh, undefined, 'Sororitas Rhino (cap 12) accepts 10-model Battle Sisters Squad');
  assert.equal(bssRhino.units.find((u) => u.instanceId === 'as-2k-bss-1')?.embarkedInInstanceId, 'as-2k-rhino');

  // Deep Strike eligibility: Saint Celestine & Seraphim YES, Battle Sisters NO
  const celestine = units.find((u) => u.instanceId === 'as-2k-celestine')!;
  const bss = units.find((u) => u.instanceId === 'as-2k-bss-2')!;
  assert.equal(evaluateDeepStrikeEligibility(celestine, units, asUnitMap).eligible, true);
  assert.equal(evaluateDeepStrikeEligibility(bss, units, asUnitMap).eligible, false);
});

test('Adepta Sororitas 11E Miracle Dice Engine: roll 1D6, manual add, high->low sort, 1-click spend + Battle Log', () => {
  let battle = createBattleFromRoster(asConfig.defaultRoster, asConfig.baseline, '對手', '標準', '標準', true);
  assert.equal(battle.miracleDice?.pool.length, 0);

  const rolled = rollAndAddMiracleDie(battle, 3);
  assert.equal(rolled.rolled, 3);
  battle = rolled.nextBattle;
  battle = addMiracleDie(battle, 6, '手動加入');
  battle = addMiracleDie(battle, 1, '手動加入');

  assert.deepEqual(
    battle.miracleDice?.pool.map((d) => d.value),
    [6, 3, 1],
    'Miracle Dice pool must stay sorted high -> low'
  );
  assert.equal(battle.miracleDice?.totalGained, 3);

  const sixId = battle.miracleDice!.pool[0].id;
  const spent = spendMiracleDie(battle, sixId);
  assert.equal(spent.ok, true);
  assert.equal(spent.spentValue, 6);
  battle = spent.nextBattle;

  assert.deepEqual(
    battle.miracleDice?.pool.map((d) => d.value),
    [3, 1]
  );
  assert.equal(battle.miracleDice?.totalSpent, 1);
  assert.ok(battle.logs[0].message.includes('信仰奇蹟'));
});

test('Share code roundtrip + Dual-Player Battle (Astra Militarum vs Adepta Sororitas) preserves Voice of Command & Miracle Dice across perspective switch', () => {
  // Share code roundtrip
  const amCode = encodeRosterShareCode(amConfig.defaultRoster);
  const amDecoded = decodeRosterShareCode(amCode);
  assert.equal(amDecoded.factionId, 'astra-militarum');
  assert.equal(amDecoded.units.length, amConfig.defaultRoster.units.length);

  const asCode = encodeRosterShareCode(asConfig.defaultRoster);
  const asDecoded = decodeRosterShareCode(asCode);
  assert.equal(asDecoded.factionId, 'adepta-sororitas');
  assert.equal(asDecoded.units.length, asConfig.defaultRoster.units.length);

  // Dual-player battle A = Astra Militarum, B = Adepta Sororitas
  let battle = createDualPlayerBattle({
    rosterA: amConfig.defaultRoster,
    rosterB: asConfig.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'supply-drop',
      primaryMissionIdB: 'supply-drop',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
  });

  // Issue Order as Player A (Astra Militarum)
  battle = issueGuardOrder(battle, 'am-2k-kasrkin', 'take-aim').nextBattle;
  assert.equal(getEffectiveGuardOrder(battle, 'am-2k-kasrkin')?.id, 'take-aim');

  // Switch to Player B (Adepta Sororitas) and add a Miracle Die 6
  battle = switchBattleViewingPlayer(battle, 'B');
  assert.equal(battle.factionId, 'adepta-sororitas');
  battle = addMiracleDie(battle, 6, '開局奇蹟');
  assert.equal(battle.miracleDice?.pool.length, 1);

  // Switch back to Player A -> Voice of Command order preserved!
  battle = switchBattleViewingPlayer(battle, 'A');
  assert.equal(battle.factionId, 'astra-militarum');
  assert.equal(getEffectiveGuardOrder(battle, 'am-2k-kasrkin')?.id, 'take-aim');

  // Switch back to Player B -> Miracle Die 6 preserved!
  battle = switchBattleViewingPlayer(battle, 'B');
  assert.equal(battle.miracleDice?.pool[0]?.value, 6);
});
