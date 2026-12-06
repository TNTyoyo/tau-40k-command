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
  AGILE_MANOEUVRES,
  adjustBattleFocusTokens,
  computeBattleFocusTokensPerRound,
  triggerAgileManoeuvre,
} from '../src/factions/aeldari/battle-focus-engine.ts';
import {
  adjustPainTokens,
  computeStartingPainTokens,
  isUnitEmpowered,
  setStartingPainTokens,
  toggleUnitEmpowered,
} from '../src/factions/drukhari/power-from-pain-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const aeConfig = getFactionConfig('aeldari');
const drConfig = getFactionConfig('drukhari');

const aeUnitMap = new Map(aeConfig.units.map((u) => [u.id, u]));
const drUnitMap = new Map(drConfig.units.map((u) => [u.id, u]));

test('FACTION_CATALOG reaches 24 / 29 ready factions with Aeldari & Drukhari live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 24);
  assert.equal(FACTION_CATALOG.length, 29);
  assert.equal(isFactionReady('aeldari'), true);
  assert.equal(isFactionReady('drukhari'), true);

  assert.equal(aeConfig.units.length, 52);
  assert.equal(aeConfig.detachments.length, 15);
  assert.equal(drConfig.units.length, 23);
  assert.equal(drConfig.detachments.length, 9);

  // Zero Legends units in both 11E packs
  assert.equal(aeConfig.units.filter((u) => u.isLegends).length, 0);
  assert.equal(drConfig.units.filter((u) => u.isLegends).length, 0);

  // Every detachment has unlockedDispositions and valid stratagem phases/turn arrays
  for (const det of [...aeConfig.detachments, ...drConfig.detachments]) {
    assert.ok(
      det.unlockedDispositions && det.unlockedDispositions.length > 0,
      `Detachment ${det.id} must have unlockedDispositions`
    );
    for (const s of det.stratagems) {
      assert.ok(
        Array.isArray(s.phases) && s.phases.length > 0,
        `Stratagem ${s.id} must have non-empty phases[]`
      );
      assert.ok(
        s.turn === 'your' || s.turn === 'opponent' || s.turn === 'either',
        `Stratagem ${s.id} must have valid turn`
      );
    }
  }

  // 0-error 2,000-pt & 1,000-pt starters for both factions
  for (const cfg of [aeConfig, drConfig]) {
    const e2k = evaluateRoster(cfg.defaultRoster, cfg.baseline);
    const err2k = e2k.issues.filter((i) => i.severity === 'error');
    assert.equal(
      err2k.length,
      0,
      `${cfg.id} 2k starter errors: ${err2k.map((e) => e.messageZh).join('; ')}`
    );
    assert.ok(e2k.totalPoints <= 2000 && e2k.totalPoints >= 1950);

    const e1k = evaluateRoster(cfg.starter1000Roster!, cfg.baseline);
    const err1k = e1k.issues.filter((i) => i.severity === 'error');
    assert.equal(
      err1k.length,
      0,
      `${cfg.id} 1k starter errors: ${err1k.map((e) => e.messageZh).join('; ')}`
    );
    assert.ok(e1k.totalPoints <= 1000 && e1k.totalPoints >= 950);
  }
});

test('Aeldari 11E: 15 detachments, ACROBATIC mutex, Solitaire Warlord ban, and 11E Battle Focus army rule (no 10E Strands of Fate)', () => {
  // Verify exact 11E Battle Focus army rule (no 10E Strands of Fate dice)
  const armyRuleText = JSON.stringify(aeConfig.baseline.armyRules ?? []);
  assert.ok(armyRuleText.includes('Battle Focus'));
  assert.ok(!armyRuleText.includes('Strands of Fate'));

  // Verify ACROBATIC Unique Tag mutual exclusion (Fateful Performance 1DP vs Twilight Flickers 1DP)
  const fp = aeConfig.detachments.find((d) => d.id === 'aeldari-fateful-performance')!;
  const tf = aeConfig.detachments.find((d) => d.id === 'aeldari-twilight-flickers')!;
  assert.equal(fp.dpCost, 1);
  assert.equal(tf.dpCost, 1);
  assert.equal(fp.exclusiveTag, 'ACROBATIC');
  assert.equal(tf.exclusiveTag, 'ACROBATIC');

  const mutexRoster: ArmyRoster = {
    ...aeConfig.defaultRoster,
    selectedDetachmentIds: ['aeldari-fateful-performance', 'aeldari-twilight-flickers'],
  };
  const mutexEval = evaluateRoster(mutexRoster, aeConfig.baseline);
  assert.ok(
    mutexEval.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    `Expected DETACHMENT_TAG_CONFLICT for ACROBATIC, got: ${mutexEval.issues.map((i) => i.code).join(' | ')}`
  );

  // Verify Solitaire CANNOT be Warlord (Path of Damnation)
  const solitaireRoster: ArmyRoster = {
    id: 'ae-solitaire-warlord-test',
    name: 'Solitaire Warlord Illegal Test',
    factionId: 'aeldari',
    battleSize: 'incursion',
    selectedDetachmentIds: ['aeldari-ghosts-of-the-webway'],
    units: [
      {
        instanceId: 'u-sol',
        unitId: 'ae-solitaire',
        modelCount: 1,
        isWarlord: true,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-troupe',
        unitId: 'ae-troupe',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
    ],
    updatedAt: '2026-12-02T00:00:00Z',
  };
  const solEval = evaluateRoster(solitaireRoster, aeConfig.baseline);
  assert.ok(
    solEval.issues.some(
      (i) => i.severity === 'error' && (i.messageZh.includes('獨行者') || i.messageZh.includes('Solitaire'))
    ),
    `Expected Solitaire Warlord ban error, got: ${solEval.issues.map((i) => i.messageZh).join(' | ')}`
  );
});

test('Aeldari 11E Step 4 guardrails: Warlock SUPPORT co-attachment, Wave Serpent (Wraith 2-slot / excludes Jump Pack & Harlequins), Falcon, Starweaver', () => {
  // Verify Warlock, Warlock Skyrunners, Warlock Conclave are SUPPORT leaders
  for (const id of ['ae-warlock', 'ae-warlock-skyrunners', 'ae-warlock-conclave']) {
    const ds = aeUnitMap.get(id)!;
    assert.equal(ds.isSupportLeader, true, `${id} should be isSupportLeader: true`);
  }

  const roster: ArmyRoster = {
    id: 'ae-step4-test',
    name: 'Aeldari Step 4 Test',
    factionId: 'aeldari',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['aeldari-warhost'],
    units: [
      {
        instanceId: 'u-farseer',
        unitId: 'ae-farseer',
        modelCount: 1,
        isWarlord: true,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-warlock',
        unitId: 'ae-warlock',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-guard',
        unitId: 'ae-guardian-defenders',
        modelCount: 11,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-serpent',
        unitId: 'ae-wave-serpent',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-falcon',
        unitId: 'ae-falcon',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-starweaver',
        unitId: 'ae-starweaver',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-wraith5',
        unitId: 'ae-wraithguard',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-spiders',
        unitId: 'ae-warp-spiders',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-dragons',
        unitId: 'ae-fire-dragons',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-troupe',
        unitId: 'ae-troupe',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
    ],
    updatedAt: '2026-12-02T00:00:00Z',
  };

  let live = buildLiveUnitsFromRoster(roster, aeConfig.baseline);
  const byInst = (id: string) => live.find((u) => u.instanceId === id)!;

  // Co-attach Farseer + Warlock (SUPPORT) onto Guardian Defenders!
  const fsOpts = getEligibleBodyguardOptions(byInst('u-farseer'), live, aeUnitMap);
  assert.ok(fsOpts.some((o) => o.bodyguard.instanceId === 'u-guard' && o.canAttach));
  live = applyLeaderAttachmentChange(live, 'u-farseer', 'u-guard', aeUnitMap, aeConfig.baseline, roster).units;

  const wlOpts = getEligibleBodyguardOptions(byInst('u-warlock'), live, aeUnitMap);
  assert.ok(
    wlOpts.some((o) => o.bodyguard.instanceId === 'u-guard' && o.canAttach),
    'Warlock (SUPPORT) must be allowed to co-attach with Farseer onto Guardian Defenders'
  );
  live = applyLeaderAttachmentChange(live, 'u-warlock', 'u-guard', aeUnitMap, aeConfig.baseline, roster).units;

  // Wave Serpent (cap 12): Wraithguard (5×2=10 slots) fits; Falcon (cap 6) blocked; Warp Spiders (JUMP PACK) blocked; Troupe (HARLEQUINS) blocked
  const wraithOpts = getTransportOptionsForUnit(byInst('u-wraith5'), live, aeUnitMap);
  const wraithSerpent = wraithOpts.find((o) => o.transport.instanceId === 'u-serpent');
  const wraithFalcon = wraithOpts.find((o) => o.transport.instanceId === 'u-falcon');
  assert.equal(wraithSerpent?.canFit, true, '5 Wraithguard (10 slots) must fit in 12-cap Wave Serpent');
  assert.equal(wraithSerpent?.neededSlots, 10);
  assert.equal(Boolean(wraithFalcon?.canFit), false, '5 Wraithguard (10 slots) must NOT fit in 6-cap Falcon');

  const spiderOpts = getTransportOptionsForUnit(byInst('u-spiders'), live, aeUnitMap);
  assert.equal(
    Boolean(spiderOpts.find((o) => o.transport.instanceId === 'u-serpent')?.canFit),
    false,
    'Warp Spiders (JUMP PACK) must be blocked from Wave Serpent'
  );

  // Fire Dragons (5m) fit in Falcon (cap 6)
  const dragonOpts = getTransportOptionsForUnit(byInst('u-dragons'), live, aeUnitMap);
  assert.equal(dragonOpts.find((o) => o.transport.instanceId === 'u-falcon')?.canFit, true);
  live = applyUnitEmbarkChange(live, 'u-dragons', 'u-falcon', aeUnitMap).units;
  assert.equal(byInst('u-dragons').embarkedInInstanceId, 'u-falcon');

  // Starweaver (cap 6): Troupe (HARLEQUINS INFANTRY) fits; Troupe blocked from Wave Serpent
  const troupeOpts = getTransportOptionsForUnit(byInst('u-troupe'), live, aeUnitMap);
  assert.equal(troupeOpts.find((o) => o.transport.instanceId === 'u-starweaver')?.canFit, true);
  assert.equal(
    Boolean(troupeOpts.find((o) => o.transport.instanceId === 'u-serpent')?.canFit),
    false,
    'Harlequins Troupe must be blocked from Wave Serpent'
  );

  // Deep Strike eligibility: Falcon & Warp Spiders have Deep Strike; Wave Serpent does not
  assert.equal(
    evaluateDeepStrikeEligibility(byInst('u-falcon'), live, aeUnitMap, aeConfig.baseline, roster).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(byInst('u-spiders'), live, aeUnitMap, aeConfig.baseline, roster).eligible,
    true
  );
  assert.equal(
    evaluateDeepStrikeEligibility(byInst('u-serpent'), live, aeUnitMap, aeConfig.baseline, roster).eligible,
    false
  );
});

test('Aeldari 11E Battle Focus Engine: 2/4/6 tokens by size (+1 Warhost, +1 Strategist), Swift repeatable vs 5 locked per phase, phase unlock & round reset', () => {
  assert.equal(AGILE_MANOEUVRES.length, 6);
  assert.equal(computeBattleFocusTokensPerRound('incursion', ['aeldari-aspect-host'], false), 2);
  assert.equal(computeBattleFocusTokensPerRound('strike-force', ['aeldari-aspect-host'], false), 4);
  assert.equal(computeBattleFocusTokensPerRound('onslaught', ['aeldari-aspect-host'], false), 6);
  assert.equal(computeBattleFocusTokensPerRound('strike-force', ['aeldari-warhost'], false), 5);
  assert.equal(computeBattleFocusTokensPerRound('strike-force', ['aeldari-warhost'], true), 6);

  let battle = createBattleFromRoster(aeConfig.defaultRoster, aeConfig.baseline);
  assert.ok(battle.battleFocus);
  const initialMax = battle.battleFocus!.tokensPerRound;
  assert.ok(initialMax >= 4, `Expected >=4 tokens per round, got ${initialMax}`);
  assert.equal(battle.battleFocus!.remainingTokens, initialMax);

  // Swift as the Wind is repeatable in the same phase
  const r1 = triggerAgileManoeuvre(battle, 'swift-as-the-wind');
  assert.equal(r1.ok, true);
  battle = r1.nextBattle;
  assert.equal(battle.battleFocus!.remainingTokens, initialMax - 1);

  const r2 = triggerAgileManoeuvre(battle, 'swift-as-the-wind');
  assert.equal(r2.ok, true, 'Swift as the Wind must be repeatable within the same phase');
  battle = r2.nextBattle;
  assert.equal(battle.battleFocus!.remainingTokens, initialMax - 2);

  // Flitting Shadows can only be used ONCE per phase
  const f1 = triggerAgileManoeuvre(battle, 'flitting-shadows');
  assert.equal(f1.ok, true);
  battle = f1.nextBattle;
  assert.equal(battle.battleFocus!.remainingTokens, initialMax - 3);
  assert.ok(battle.battleFocus!.usedThisPhase.includes('flitting-shadows'));

  const f2 = triggerAgileManoeuvre(battle, 'flitting-shadows');
  assert.equal(f2.ok, false, 'Flitting Shadows must be locked after 1 use in same phase');

  // Advancing phase unlocks usedThisPhase while preserving remainingTokens
  battle = advanceBattlePhase(battle);
  assert.equal(battle.phase, 'movement');
  assert.deepEqual(battle.battleFocus!.usedThisPhase, []);
  assert.equal(battle.battleFocus!.remainingTokens, initialMax - 3);

  // Manual token +1 adjust works
  battle = adjustBattleFocusTokens(battle, 1);
  assert.equal(battle.battleFocus!.remainingTokens, initialMax - 2);

  // Switching to Opponent Turn (goingFirst = true -> stays Round 1) then back to My Turn (advances to Round 2)
  // MUST auto-reset remainingTokens = tokensPerRound!
  battle = switchToOpponentTurn(battle);
  assert.equal(battle.round, 1);
  battle = switchToMyTurn(battle);
  assert.equal(battle.round, 2);
  assert.equal(battle.battleFocus!.remainingTokens, initialMax);
  assert.equal(battle.battleFocus!.lastResetRound, 2);
  assert.deepEqual(battle.battleFocus!.usedThisPhase, []);
});

test('Drukhari 11E: 23 units, 9 detachments, 3x Unique Tag mutexes (KABAL / WYCH CULT / COVENS), Step 4 Raider & Venom guardrails', () => {
  const mutexPairs: [string, string, string][] = [
    ['drukhari-kabalite-cartel', 'drukhari-kabalite-agonysts', 'KABAL'],
    ['drukhari-spectacle-of-spite', 'drukhari-exhibition-of-slaughter', 'WYCH CULT'],
    ['drukhari-covenite-coterie', 'drukhari-tools-of-torment', 'COVENS'],
  ];

  for (const [d1, d2, tag] of mutexPairs) {
    const r: ArmyRoster = {
      ...drConfig.defaultRoster,
      selectedDetachmentIds: [d1, d2],
    };
    const ev = evaluateRoster(r, drConfig.baseline);
    assert.ok(
      ev.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
      `Expected DETACHMENT_TAG_CONFLICT for ${tag} between ${d1} and ${d2}`
    );
  }

  // Step 4 transport & Deep Strike guardrails
  const roster: ArmyRoster = {
    id: 'dr-step4-test',
    name: 'Drukhari Step 4 Test',
    factionId: 'drukhari',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['drukhari-realspace-raiders'],
    units: [
      {
        instanceId: 'u-archon',
        unitId: 'dr-archon',
        modelCount: 1,
        isWarlord: true,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-kabs',
        unitId: 'dr-kabalite-warriors',
        modelCount: 10,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-incubi',
        unitId: 'dr-incubi',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-scourges',
        unitId: 'dr-scourges-heavy',
        modelCount: 5,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-raider',
        unitId: 'dr-raider',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
      {
        instanceId: 'u-venom',
        unitId: 'dr-venom',
        modelCount: 1,
        isWarlord: false,
        selectedDrones: [],
        unitWideChoices: {},
        modelSelections: [],
      },
    ],
    updatedAt: '2026-12-02T00:00:00Z',
  };

  let live = buildLiveUnitsFromRoster(roster, drConfig.baseline);
  const byInst = (id: string) => live.find((u) => u.instanceId === id)!;

  // Archon attaches to 10 Kabalite Warriors (11 models total -> fits in 11-cap Raider!)
  live = applyLeaderAttachmentChange(live, 'u-archon', 'u-kabs', drUnitMap, drConfig.baseline, roster).units;
  const kabsOpts = getTransportOptionsForUnit(byInst('u-kabs'), live, drUnitMap);
  assert.equal(kabsOpts.find((o) => o.transport.instanceId === 'u-raider')?.canFit, true);
  assert.equal(Boolean(kabsOpts.find((o) => o.transport.instanceId === 'u-venom')?.canFit), false);

  // 5 Incubi fit in 6-cap Venom
  const incubiOpts = getTransportOptionsForUnit(byInst('u-incubi'), live, drUnitMap);
  assert.equal(incubiOpts.find((o) => o.transport.instanceId === 'u-venom')?.canFit, true);

  // Scourges (JUMP PACK) are blocked from BOTH Raider and Venom
  const scourgeOpts = getTransportOptionsForUnit(byInst('u-scourges'), live, drUnitMap);
  assert.equal(Boolean(scourgeOpts.find((o) => o.transport.instanceId === 'u-raider')?.canFit), false);
  assert.equal(Boolean(scourgeOpts.find((o) => o.transport.instanceId === 'u-venom')?.canFit), false);

  // Deep Strike eligibility: Raider, Venom, Scourges all have Deep Strike
  for (const id of ['u-raider', 'u-venom', 'u-scourges']) {
    const res = evaluateDeepStrikeEligibility(byInst(id), live, drUnitMap, drConfig.baseline, roster);
    assert.equal(res.eligible, true, `${id} should be Deep Strike eligible`);
  }
  assert.ok(drUnitMap.get('dr-mandrakes')!.preGameTags?.includes('Infiltrators'));
});

test('Drukhari 11E Power from Pain Engine: Realspace Raiders +6 starting tokens, +1/-1 pool, Empower deducts 1 & auto-clears on phase advance', () => {
  // Realspace Raiders Alliance of Agony: 3 pairs = +6 starting tokens!
  assert.equal(
    computeStartingPainTokens(
      ['drukhari-realspace-raiders'],
      ['dr-archon', 'dr-kabalite-warriors', 'dr-lelith-hesperax', 'dr-wyches', 'dr-haemonculus', 'dr-wracks']
    ),
    6
  );
  // Skysplinter Assault starts at 0
  assert.equal(
    computeStartingPainTokens(['drukhari-skysplinter-assault'], ['dr-archon', 'dr-kabalite-warriors']),
    0
  );

  // Realspace Raiders battle auto-starts with Alliance of Agony Pain Tokens
  const rrRoster: ArmyRoster = {
    ...drConfig.defaultRoster,
    selectedDetachmentIds: ['drukhari-realspace-raiders'],
  };
  const rrBattle = createBattleFromRoster(rrRoster, drConfig.baseline);
  assert.ok(rrBattle.powerFromPain!.painTokens >= 2);

  // Default Skysplinter Assault starter starts at 0 Pain Tokens
  let battle = createBattleFromRoster(drConfig.defaultRoster, drConfig.baseline);
  assert.ok(battle.powerFromPain);
  assert.equal(battle.powerFromPain!.painTokens, 0);

  // Add +1 Pain Token
  battle = adjustPainTokens(battle, 1, '我方指揮階段');
  assert.equal(battle.powerFromPain!.painTokens, 1);

  // Set starting tokens preset to 4
  battle = setStartingPainTokens(battle, 4);
  assert.equal(battle.powerFromPain!.painTokens, 4);

  // Empower first board unit -> deducts 1 token, marks isUnitEmpowered === true, writes battle log
  const targetUnit = battle.liveUnits[0];
  const empRes = toggleUnitEmpowered(battle, targetUnit.instanceId);
  assert.equal(empRes.ok, true);
  assert.equal(empRes.empowered, true);
  battle = empRes.nextBattle;
  assert.equal(battle.powerFromPain!.painTokens, 3);
  assert.equal(isUnitEmpowered(battle, targetUnit.instanceId), true);
  assert.ok(battle.logs[0].message.includes('痛苦賦能'));

  // Advance phase -> Empowered flags MUST auto-clear while keeping remaining Pain Tokens (3)!
  battle = advanceBattlePhase(battle);
  assert.equal(battle.phase, 'movement');
  assert.equal(isUnitEmpowered(battle, targetUnit.instanceId), false);
  assert.deepEqual(battle.powerFromPain!.empoweredUnitIds, []);
  assert.equal(battle.powerFromPain!.painTokens, 3);
});

test('40K11E Share Code roundtrip & Dual-Player Battle (Aeldari vs Drukhari) preserves both Battle Focus & Power from Pain states', () => {
  const aeRoster = aeConfig.defaultRoster;
  const drRoster = drConfig.defaultRoster;

  // Share code roundtrip
  for (const r of [aeRoster, drRoster]) {
    const code = encodeRosterShareCode(r);
    assert.ok(code.startsWith('40K11E:'));
    const decoded = decodeRosterShareCode(code);
    assert.equal(decoded.factionId, r.factionId);
    assert.equal(decoded.units.length, r.units.length);
  }

  // Dual-player battle: Player A = Aeldari, Player B = Drukhari
  let dual = createDualPlayerBattle({
    rosterA: aeRoster,
    rosterB: drRoster,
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

  // Trigger Battle Focus on Player A (Aeldari)
  assert.equal(dual.factionId, 'aeldari');
  assert.ok(dual.battleFocus);
  const startBf = dual.battleFocus!.remainingTokens;
  dual = triggerAgileManoeuvre(dual, 'swift-as-the-wind').nextBattle;
  assert.equal(dual.battleFocus!.remainingTokens, startBf - 1);

  // Switch perspective to Player B (Drukhari)
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'drukhari');
  assert.ok(dual.powerFromPain);
  const startPain = dual.powerFromPain!.painTokens;
  dual = adjustPainTokens(dual, 2, '殲滅敵軍');
  assert.equal(dual.powerFromPain!.painTokens, startPain + 2);

  // Switch back to Player A (Aeldari) -> Battle Focus count preserved!
  dual = switchBattleViewingPlayer(dual, 'A');
  assert.equal(dual.factionId, 'aeldari');
  assert.equal(dual.battleFocus!.remainingTokens, startBf - 1);

  // Switch back to Player B (Drukhari) -> Pain Token count preserved!
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'drukhari');
  assert.equal(dual.powerFromPain!.painTokens, startPain + 2);
});
