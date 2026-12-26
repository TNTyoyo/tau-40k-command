import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBattleFromRoster,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { DEFAULT_CK_ROSTER, STARTER_1000_CK_ROSTER } from '../src/factions/chaos-knights/default-roster.ts';
import {
  isDreadActivationRound,
  rollRandomDreadPair,
  toggleDreadAbility,
} from '../src/factions/chaos-knights/harbingers-engine.ts';
import {
  fulfilCodeChivalricOath,
  rollRandomCodeChivalricOath,
  selectCodeChivalricDeed,
  selectCodeChivalricQuality,
} from '../src/factions/imperial-knights/code-chivalric-engine.ts';
import { DEFAULT_IK_ROSTER, STARTER_1000_IK_ROSTER } from '../src/factions/imperial-knights/default-roster.ts';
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

function getErrorMessages(summary: ReturnType<typeof evaluateRoster>): string[] {
  return summary.issues.filter((i) => i.severity === 'error').map((i) => i.messageZh);
}

// =============================================================================
// Part 1 Regression Guard: AdMech & Emperor's Children canonical stats & weapons
// =============================================================================

test('Part 1 fix: AdMech (34 units) & Emperor’s Children (23 units) have valid canonical stats, unique weapon IDs, and sane loadout counts', () => {
  const admech = getFactionById('adeptus-mechanicus');
  const ec = getFactionById('emperors-children');

  for (const faction of [admech, ec]) {
    for (const u of faction.units) {
      assert.equal(typeof u.stats.m, 'string', `${u.id} stats.m must be string`);
      assert.ok(u.stats.m.trim().length > 0, `${u.id} stats.m empty`);
      assert.ok(typeof u.stats.t === 'number' && u.stats.t > 0, `${u.id} stats.t invalid`);
      assert.equal(typeof u.stats.sv, 'string', `${u.id} stats.sv must be string`);
      assert.ok(typeof u.stats.w === 'number' && u.stats.w > 0, `${u.id} stats.w invalid`);
      assert.equal(typeof u.stats.ld, 'string', `${u.id} stats.ld must be string`);
      assert.ok(typeof u.stats.oc === 'number' && u.stats.oc >= 0, `${u.id} stats.oc invalid`);

      const allWeapons = [...(u.rangedWeapons ?? []), ...(u.meleeWeapons ?? [])];
      assert.ok(allWeapons.length >= 1, `${u.id} must have at least 1 weapon`);
      const seenIds = new Set<string>();
      for (const w of allWeapons) {
        assert.ok(typeof w.id === 'string' && w.id.trim().length > 0, `${u.id}/${w.nameEn} missing id`);
        assert.ok(!seenIds.has(w.id), `${u.id} duplicate weapon id ${w.id}`);
        seenIds.add(w.id);
        assert.ok(w.type === 'ranged' || w.type === 'melee', `${u.id}/${w.id} invalid type`);
        assert.ok(typeof w.strength === 'number' && w.strength > 0, `${u.id}/${w.id} invalid strength`);
        assert.ok(typeof w.ap === 'number', `${u.id}/${w.id} invalid ap`);
        assert.ok(String(w.attacks).trim().length > 0, `${u.id}/${w.id} blank attacks`);
        assert.ok(String(w.skill).trim().length > 0, `${u.id}/${w.id} blank skill`);
        assert.ok(String(w.damage).trim().length > 0, `${u.id}/${w.id} blank damage`);
      }

      const defaultModels = u.pointsTiers[0]?.models ?? 1;
      const loadout = resolveUnitLoadout(u, makeUnit(`t-${u.id}`, u.id, defaultModels), faction.faction);
      const maxReasonable = Math.max(4, defaultModels * 4);
      for (const item of [...loadout.rangedWeapons, ...loadout.meleeWeapons]) {
        assert.ok(
          item.equippedCount >= 1 && item.equippedCount <= maxReasonable,
          `${u.id}/${item.weapon.id} abnormal weapon count ${item.equippedCount} for ${defaultModels} models`
        );
      }
    }
  }

  // Spot-check Belisarius Cawl (single model) and Noise Marines (6 models)
  const cawl = admech.units.find((u) => u.id === 'admech-belisarius-cawl')!;
  assert.equal(cawl.stats.t, 8);
  assert.equal(cawl.stats.w, 10);
  assert.equal(cawl.stats.oc, 3);
  const cawlLoadout = resolveUnitLoadout(cawl, makeUnit('cawl', cawl.id, 1), 'adeptus-mechanicus');
  assert.equal(cawlLoadout.rangedWeapons.length, 1);
  assert.equal(cawlLoadout.meleeWeapons.length, 3);
  assert.ok([...cawlLoadout.rangedWeapons, ...cawlLoadout.meleeWeapons].every((r) => r.equippedCount === 1));

  const noise = ec.units.find((u) => u.id === 'ec-noise-marines')!;
  const noiseUnit = makeUnit('nm', noise.id, 6);
  noiseUnit.modelSelections = Array.from({ length: 6 }, (_, i) => ({
    modelIndex: i + 1,
    label: `#${i + 1}`,
    choices: i === 1 ? { 'ec-noise-marines-opt2': 'ec-noise-marines-opt2-1' } : {},
  }));
  const noiseLoadout = resolveUnitLoadout(noise, noiseUnit, 'emperors-children');
  assert.ok(noiseLoadout.rangedWeapons.length >= 2);
  const blastmaster = noiseLoadout.rangedWeapons.find((r) => r.weapon.nameEn.includes('Blastmaster'));
  assert.ok(blastmaster && blastmaster.equippedCount === 1, 'Blastmaster must not collapse to ×36 or ×50');
});

// =============================================================================
// Part 2 & 3: FACTION_CATALOG 26 / 29 & Dataset Integrity
// =============================================================================

test('FACTION_CATALOG reaches 29 / 29 ready factions with Imperial Knights & Chaos Knights live', () => {
  const ready = FACTION_CATALOG.filter((e) => e.status === 'ready');
  assert.equal(ready.length, 29);
  assert.ok(ready.some((e) => e.id === 'imperial-knights'));
  assert.ok(ready.some((e) => e.id === 'chaos-knights'));
});

test('Imperial Knights (22 units, 8 detachments) & Chaos Knights (20 units, 8 detachments) 11E datasets are complete with 0 Legends', () => {
  const ik = getFactionById('imperial-knights');
  const ck = getFactionById('chaos-knights');

  assert.equal(ik.units.length, 22);
  assert.equal(ik.detachments.length, 8);
  assert.equal(ik.units.filter((u) => u.isLegends).length, 0);
  assert.ok(ik.units.some((u) => u.id === 'ik-knight-destrier'));
  assert.ok(ik.units.some((u) => u.id === 'ik-knight-defender'));
  const canis = ik.units.find((u) => u.id === 'ik-canis-rex')!;
  assert.ok(
    canis.abilities.some((a) => `${a.nameEn} ${a.textZh ?? ''}`.includes('Sir Hekhtur') || `${a.nameEn} ${a.textZh ?? ''}`.includes('赫克托'))
  );

  assert.equal(ck.units.length, 20);
  assert.equal(ck.detachments.length, 8);
  assert.equal(ck.units.filter((u) => u.isLegends).length, 0);
  assert.ok(ck.units.some((u) => u.id === 'ck-knight-ruinator'));

  const validPhases = new Set(['command', 'movement', 'shooting', 'charge', 'fight']);
  const validTurns = new Set(['your', 'opponent', 'either']);
  for (const faction of [ik, ck]) {
    for (const det of faction.detachments) {
      assert.ok(det.unlockedDispositions && det.unlockedDispositions.length >= 1, `${det.id} missing dispositions`);
      for (const st of det.stratagems) {
        assert.ok(st.phases.length >= 1, `${st.id} empty phases`);
        for (const ph of st.phases) assert.ok(validPhases.has(ph), `invalid phase ${ph}`);
        assert.ok(validTurns.has(st.turn), `invalid turn ${st.turn}`);
      }
    }
  }
});

// =============================================================================
// Part 2: Imperial Knights Starters, ARMIGERS Mutex & Code Chivalric Engine
// =============================================================================

test('Imperial Knights 2,000-pt (1990) & 1,000-pt (990) starters evaluate cleanly with 0 errors', () => {
  const ik = getFactionById('imperial-knights');
  const eval2k = evaluateRoster(DEFAULT_IK_ROSTER, ik);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(getErrorMessages(eval2k).length, 0, JSON.stringify(getErrorMessages(eval2k)));

  const eval1k = evaluateRoster(STARTER_1000_IK_ROSTER, ik);
  assert.equal(eval1k.totalPoints, 990);
  assert.equal(getErrorMessages(eval1k).length, 0, JSON.stringify(getErrorMessages(eval1k)));
});

test('Imperial Knights enforces ARMIGERS detachment mutex (Spearhead-at-Arms <-> Throne-bonded Outriders)', () => {
  const ik = getFactionById('imperial-knights');
  const mutexRoster: ArmyRoster = {
    id: 'ik-mutex',
    name: 'ARMIGERS Mutex Test',
    factionId: 'imperial-knights',
    battleSize: 'strike-force',
    pointsLimit: 2000,
    selectedDetachmentIds: ['ik-spearhead-at-arms', 'ik-throne-bonded-outriders'],
    units: [
      makeUnit('u1', 'ik-knight-paladin', 1, { isWarlord: true }),
      makeUnit('u2', 'ik-armiger-warglaive', 1),
    ],
    createdAt: '',
    updatedAt: '',
  };
  const errs = getErrorMessages(evaluateRoster(mutexRoster, ik));
  assert.ok(errs.some((m) => m.includes('ARMIGERS')), `Expected ARMIGERS mutex error, got: ${JSON.stringify(errs)}`);
});

test('Code Chivalric engine awards +1 CP on chosen oath, +2 CP on randomized oath, and marks Honoured once (v1.7)', () => {
  const ik = getFactionById('imperial-knights');
  let battle = createBattleFromRoster(DEFAULT_IK_ROSTER, ik);
  assert.ok(battle.codeChivalric);
  assert.equal(battle.codeChivalric!.isHonoured, false);

  // Chosen oath -> +1 CP (v1.7)
  battle = selectCodeChivalricDeed(battle, 'reclaim');
  battle = selectCodeChivalricQuality(battle, 'eager-challenge');
  assert.equal(battle.codeChivalric!.wasRandomized, false);
  const startCp = battle.myCp;
  const chosenResult = fulfilCodeChivalricOath(battle);
  assert.equal(chosenResult.cpGained, 1);
  assert.equal(chosenResult.nextBattle.myCp, startCp + 1);
  assert.equal(chosenResult.nextBattle.codeChivalric!.isHonoured, true);
  // Idempotent if called again
  const duplicateResult = fulfilCodeChivalricOath(chosenResult.nextBattle);
  assert.equal(duplicateResult.cpGained, 0);

  // Randomized oath -> +2 CP (v1.7)
  const battle2 = createBattleFromRoster(DEFAULT_IK_ROSTER, ik);
  const rolled = rollRandomCodeChivalricOath(battle2, 5, 6);
  assert.equal(rolled.deed.id, 'reap-tally');
  assert.equal(rolled.quality.id, 'unsullied-legacy');
  assert.equal(rolled.nextBattle.codeChivalric!.wasRandomized, true);
  const randFulfil = fulfilCodeChivalricOath(rolled.nextBattle);
  assert.equal(randFulfil.cpGained, 2);
  assert.equal(randFulfil.nextBattle.myCp, battle2.myCp + 2);
});

// =============================================================================
// Part 3: Chaos Knights Starters, WAR DOGS Mutex, Houndpack 3-War-Dog & Harbingers
// =============================================================================

test('Chaos Knights 2,000-pt (2000) & 1,000-pt (1000) starters evaluate cleanly with 0 errors', () => {
  const ck = getFactionById('chaos-knights');
  const eval2k = evaluateRoster(DEFAULT_CK_ROSTER, ck);
  assert.equal(eval2k.totalPoints, 2000);
  assert.equal(getErrorMessages(eval2k).length, 0, JSON.stringify(getErrorMessages(eval2k)));

  const eval1k = evaluateRoster(STARTER_1000_CK_ROSTER, ck);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(getErrorMessages(eval1k).length, 0, JSON.stringify(getErrorMessages(eval1k)));
});

test('Chaos Knights allows Houndpack Lance + Hunting Warpack (no unique tag in MFM v1.7) and enforces Houndpack Lance >= 3 War Dogs rule', () => {
  const ck = getFactionById('chaos-knights');
  const mutexRoster: ArmyRoster = {
    id: 'ck-mutex',
    name: 'War Dog Detachments Test',
    factionId: 'chaos-knights',
    battleSize: 'strike-force',
    pointsLimit: 2000,
    selectedDetachmentIds: ['ck-houndpack-lance', 'ck-hunting-warpack'],
    units: [
      makeUnit('u1', 'ck-knight-despoiler', 1, { isWarlord: true }),
      makeUnit('u2', 'ck-war-dog-karnivore', 1),
      makeUnit('u3', 'ck-war-dog-brigand', 1),
      makeUnit('u4', 'ck-war-dog-stalker', 1),
    ],
    createdAt: '',
    updatedAt: '',
  };
  const errs = getErrorMessages(evaluateRoster(mutexRoster, ck));
  assert.ok(!errs.some((m) => m.includes('互斥')), JSON.stringify(errs));

  const shortHoundpack: ArmyRoster = {
    id: 'ck-houndpack-short',
    name: 'Houndpack < 3 War Dogs',
    factionId: 'chaos-knights',
    battleSize: 'incursion',
    pointsLimit: 1000,
    selectedDetachmentIds: ['ck-houndpack-lance'],
    units: [
      makeUnit('u1', 'ck-knight-rampager', 1, { isWarlord: true }),
      makeUnit('u2', 'ck-war-dog-karnivore', 1),
      makeUnit('u3', 'ck-war-dog-brigand', 1),
    ],
    createdAt: '',
    updatedAt: '',
  };
  const houndErrs = getErrorMessages(evaluateRoster(shortHoundpack, ck));
  assert.ok(
    houndErrs.some((m) => m.includes('至少包含 3 支戰犬')),
    `Expected Houndpack 3-War-Dog error, got: ${JSON.stringify(houndErrs)}`
  );
});

test('Harbingers of Dread engine activates R1/R2/R4 abilities, toggles manually, and deduplicates 2D6 random rolls (v1.7)', () => {
  const ck = getFactionById('chaos-knights');
  let battle = createBattleFromRoster(DEFAULT_CK_ROSTER, ck);
  assert.ok(battle.harbingersOfDread);
  assert.equal(isDreadActivationRound(1), true);
  assert.equal(isDreadActivationRound(2), true);
  assert.equal(isDreadActivationRound(3), false);
  assert.equal(isDreadActivationRound(4), true);
  assert.equal(isDreadActivationRound(5), false);

  battle = toggleDreadAbility(battle, 'despair');
  assert.deepEqual(battle.harbingersOfDread!.activeDreadIds, ['despair']);

  // Roll 2D6 -> (1=despair [dup], 2=doom [new]) -> only doom added
  const roll1 = rollRandomDreadPair(battle, 1, 2);
  assert.equal(roll1.added.length, 1);
  assert.equal(roll1.added[0].id, 'doom');
  assert.deepEqual(roll1.nextBattle.harbingersOfDread!.activeDreadIds, ['despair', 'doom']);
  assert.deepEqual(roll1.nextBattle.harbingersOfDread!.lastRandomRoll, [1, 2]);

  // Roll 2D6 -> (3=darkness, 6=dominion) -> both added (stacking!)
  const roll2 = rollRandomDreadPair({ ...roll1.nextBattle, round: 2 }, 3, 6);
  assert.equal(roll2.added.length, 2);
  assert.deepEqual(roll2.nextBattle.harbingersOfDread!.activeDreadIds, ['despair', 'doom', 'darkness', 'dominion']);
});

test('Share code roundtrip & Dual-Player Battle (Imperial Knights vs Chaos Knights) preserve faction army rules independently', () => {
  const ikDecoded = decodeRosterShareCode(encodeRosterShareCode(DEFAULT_IK_ROSTER));
  assert.ok(ikDecoded && ikDecoded.factionId === 'imperial-knights' && ikDecoded.units.length === DEFAULT_IK_ROSTER.units.length);
  const ckDecoded = decodeRosterShareCode(encodeRosterShareCode(DEFAULT_CK_ROSTER));
  assert.ok(ckDecoded && ckDecoded.factionId === 'chaos-knights' && ckDecoded.units.length === DEFAULT_CK_ROSTER.units.length);

  let dual = createDualPlayerBattle({
    rosterA: DEFAULT_IK_ROSTER,
    rosterB: DEFAULT_CK_ROSTER,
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

  // Player A is Imperial Knights -> fulfil oath
  dual = selectCodeChivalricQuality(selectCodeChivalricDeed(dual, 'lay-low'), 'martial-valour');
  dual = fulfilCodeChivalricOath(dual).nextBattle;
  assert.equal(dual.codeChivalric?.isHonoured, true);

  // Switch to Player B (Chaos Knights) -> activate Dread
  dual = switchBattleViewingPlayer(dual, 'B');
  assert.equal(dual.factionId, 'chaos-knights');
  assert.equal(dual.codeChivalric, undefined);
  dual = toggleDreadAbility(dual, 'darkness');
  assert.deepEqual(dual.harbingersOfDread?.activeDreadIds, ['darkness']);

  // Switch back to Player A -> IK Honoured state preserved!
  dual = switchBattleViewingPlayer(dual, 'A');
  assert.equal(dual.factionId, 'imperial-knights');
  assert.equal(dual.codeChivalric?.isHonoured, true);
  assert.equal(dual.harbingersOfDread, undefined);
});
