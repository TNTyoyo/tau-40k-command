import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { isKatahEligibleUnit } from '../src/factions/custodes/katah-engine.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const custodesConfig = getFactionConfig('adeptus-custodes');
const custodes = custodesConfig.baseline;

test('Custodes Stage 2 #1: Complete 36 11e units (29 official + 7 Legends) with exact Wahapedia 11e (App v2.8.1) stats, tiers & progressive repetition taxes', () => {
  assert.equal(custodes.units.length, 36);
  assert.equal(custodes.units.filter((u) => !u.isLegends).length, 29);
  assert.equal(custodes.units.filter((u) => u.isLegends).length, 7);
  const byId = new Map(custodes.units.map((u) => [u.id, u]));

  // 1. Trajann Valoris
  const trajann = byId.get('cust-trajann-valoris')!;
  assert.equal(trajann.role, 'Epic Hero');
  assert.equal(trajann.maxCopies, 1);
  assert.equal(trajann.pointsTiers[0].basePoints, 280);
  assert.deepEqual(
    [trajann.stats.m, trajann.stats.t, trajann.stats.sv, trajann.stats.invuln, trajann.stats.w, trajann.stats.ld, trajann.stats.oc],
    ['8"', 7, '2+', '4+', 10, '5+', 2]
  );
  assert.ok(trajann.keywords.includes('SUPREME COMMANDER'));

  // 2. Blade Champion
  const bc = byId.get('cust-blade-champion')!;
  assert.equal(bc.pointsTiers[0].basePoints, 165);
  assert.deepEqual(bc.pointsTiers[0].repetitionTax, [0, 0, 20]);
  assert.equal(bc.meleeWeapons.length, 3);

  // 3. Shield-Captain (+35 pts Praesidium Shield wargear)
  const sc = byId.get('cust-shield-captain')!;
  assert.equal(sc.pointsTiers[0].basePoints, 180);
  assert.deepEqual(sc.pointsTiers[0].repetitionTax, [0, 20]);
  const scDefault = createDefaultRosterUnit(sc);
  const scWithShield = {
    ...scDefault,
    unitWideChoices: { 'opt-cust-sc-loadout': 'ch-sc-pyrithite-shield' },
  };
  assert.equal(resolveUnitLoadout(sc, scDefault, 'adeptus-custodes').wargearPoints, 0);
  assert.equal(resolveUnitLoadout(sc, scWithShield, 'adeptus-custodes').wargearPoints, 35);

  // Verify progressive tax + wargear surcharge in evaluateRoster
  const twoScRoster: ArmyRoster = {
    id: 'test-two-sc',
    name: 'Two Shield-Captains',
    factionId: 'adeptus-custodes',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['cust-guardians-of-the-throne'],
    units: [
      { ...scWithShield, instanceId: 'sc-1', isWarlord: true },
      { ...scDefault, instanceId: 'sc-2', isWarlord: false },
    ],
    updatedAt: '',
  };
  const twoScEval = evaluateRoster(twoScRoster, custodes);
  assert.equal(twoScEval.unitPricing['sc-1'].totalPoints, 215); // 180 + 35 shield
  assert.equal(twoScEval.unitPricing['sc-2'].totalPoints, 200); // 180 + 20 tax
  assert.equal(twoScEval.totalPoints, 415);

  // 4. Allarus Shield-Captain
  const sca = byId.get('cust-shield-captain-allarus')!;
  assert.equal(sca.pointsTiers[0].basePoints, 175);
  assert.deepEqual(sca.pointsTiers[0].repetitionTax, [0, 20]);
  assert.equal(sca.stats.t, 8);
  assert.equal(sca.stats.w, 9);

  // 5. Dawneagle Shield-Captain
  const scd = byId.get('cust-shield-captain-dawneagle')!;
  assert.equal(scd.pointsTiers[0].basePoints, 205);
  assert.deepEqual(scd.pointsTiers[0].repetitionTax, [0, 20]);
  assert.equal(scd.stats.m, '12"');
  assert.equal(scd.stats.w, 10);

  // 6 & 7. Custodian Guard & Sentinel Guard (3=230, 4+: 260)
  for (const id of ['cust-custodian-guard', 'cust-sentinel-guard']) {
    const u = byId.get(id)!;
    assert.equal(u.role, 'Battleline');
    assert.equal(u.pointsTiers[0].models, 3);
    assert.equal(u.pointsTiers[0].basePoints, 230);
    assert.deepEqual(u.pointsTiers[0].repetitionTax, [0, 0, 0, 30]);
    assert.equal(u.stats.w, 5);
    assert.equal(u.stats.oc, 3);
  }

  // 8. Custodian Wardens (2=190 / 3=285, 3+: +30)
  const wd = byId.get('cust-wardens')!;
  assert.deepEqual(
    wd.pointsTiers.map((t) => [t.models, t.basePoints, t.repetitionTax]),
    [
      [2, 190, [0, 0, 30]],
      [3, 285, [0, 0, 30]],
    ]
  );

  // 9. Allarus Custodians (2=180 / 3=270, 3+: +30)
  const al = byId.get('cust-allarus')!;
  assert.deepEqual(
    al.pointsTiers.map((t) => [t.models, t.basePoints, t.repetitionTax]),
    [
      [2, 180, [0, 0, 30]],
      [3, 270, [0, 0, 30]],
    ]
  );

  // 10. Vertus Praetors (2=220 / 3=330, 3+: +20)
  const vp = byId.get('cust-vertus-praetors')!;
  assert.deepEqual(
    vp.pointsTiers.map((t) => [t.models, t.basePoints, t.repetitionTax]),
    [
      [2, 220, [0, 0, 20]],
      [3, 330, [0, 0, 20]],
    ]
  );

  // 11 & 12. Prosecutor Squad & Witchseeker Squad
  const pros = byId.get('cust-prosecutors')!;
  assert.deepEqual(
    pros.pointsTiers.map((t) => [t.models, t.basePoints]),
    [
      [4, 45],
      [5, 50],
      [9, 80],
      [10, 90],
    ]
  );
  const ws = byId.get('cust-witchseekers')!;
  assert.deepEqual(
    ws.pointsTiers.map((t) => [t.models, t.basePoints]),
    [
      [4, 55],
      [5, 60],
      [9, 100],
      [10, 110],
    ]
  );
  assert.ok(ws.keywords.includes('SCOUTS 7"'));
});

test('Custodes Stage 2 #2: Default 2,000-pt Guardians of the Throne starter roster is 1965/2000 pts with 0 errors (MFM v1.7)', () => {
  const starter = custodesConfig.defaultRoster;
  const evalRes = evaluateRoster(starter, custodes);

  assert.equal(evalRes.totalPoints, 1965, `Expected 1965 pts, got ${evalRes.totalPoints}`);
  assert.equal(evalRes.remainingPoints, 35);
  assert.equal(evalRes.dpUsed, 3);
  assert.equal(evalRes.dpLimit, 3);
  assert.equal(evalRes.enhancementSlotsUsed, 2);
  assert.equal(starter.units.length, 11);
  assert.equal(evalRes.isValid, true, JSON.stringify(evalRes.issues));
  assert.equal(evalRes.issues.length, 0, JSON.stringify(evalRes.issues));
});

test('Custodes Stage 2 #3: Trajann Valoris SUPREME COMMANDER must be Warlord, and Sisters of Silence are excluded from Martial Ka\u0027tah', () => {
  const starter = custodesConfig.defaultRoster;

  // Make Blade Champion Warlord instead of Trajann -> triggers SUPREME_COMMANDER_WARLORD error
  const badWarlordRoster: ArmyRoster = {
    ...starter,
    units: starter.units.map((u) => ({
      ...u,
      isWarlord: u.unitId === 'cust-blade-champion',
    })),
  };
  const badEval = evaluateRoster(badWarlordRoster, custodes);
  assert.equal(badEval.isValid, false);
  assert.ok(
    badEval.issues.some((i) => i.code === 'SUPREME_COMMANDER_WARLORD'),
    'Trajann not being Warlord must emit SUPREME_COMMANDER_WARLORD error'
  );

  // Battle from starter roster (11 units: 8 ADEPTUS CUSTODES + 3 ANATHEMA PSYKANA)
  const battle = createBattleFromRoster(starter, custodes);
  const unitMap = new Map(custodes.units.map((u) => [u.id, u]));
  assert.ok(battle.katah);
  assert.equal(battle.liveUnits.length, 11);
  assert.equal(
    battle.katah.readiedUnitIds.length,
    8,
    'Only the 8 ADEPTUS CUSTODES units should be Readied; 3 Sisters squads must be excluded'
  );

  for (const lu of battle.liveUnits) {
    const ds = unitMap.get(lu.unitId)!;
    const isSisters = ds.factionKeywords.includes('ANATHEMA PSYKANA');
    if (isSisters) {
      assert.equal(isKatahEligibleUnit(lu, ds), false);
      assert.equal(battle.katah.readiedUnitIds.includes(lu.instanceId), false);
      const ru = starter.units.find((x) => x.instanceId === lu.instanceId)!;
      const synth = resolveUnitLoadout(ds, ru, 'adeptus-custodes');
      assert.ok(synth.defenseBadges.some((b) => b.includes('深淵之女')));
      assert.equal(synth.defenseBadges.some((b) => b.includes('帝皇之盾')), false);
    } else {
      assert.equal(isKatahEligibleUnit(lu, ds), true);
      assert.equal(battle.katah.readiedUnitIds.includes(lu.instanceId), true);
    }
  }
});

test('Custodes Stage 2 #4: Deselecting detachment keeps inactive enhancement error visible until cleared', () => {
  const starter = custodesConfig.defaultRoster;
  const deselected: ArmyRoster = {
    ...starter,
    selectedDetachmentIds: [], // Deselect Guardians of the Throne while Blade Champion & Allarus SC keep enhancements
  };
  const evalRes = evaluateRoster(deselected, custodes);
  const inactiveIssues = evalRes.issues.filter((i) => i.code === 'ENHANCEMENT_INACTIVE_DETACHMENT');
  assert.equal(inactiveIssues.length, 2, 'Both Castellan\u0027s Mark and Bane of Abominations should flag inactive');
  // Enhancement lookup in full faction list still resolves their names/points for UI select display
  const enhMap = new Map(custodesConfig.enhancements.map((e) => [e.id, e]));
  assert.equal(enhMap.get('enh-cust-castellans-mark')?.points, 25);
  assert.equal(enhMap.get('enh-cust-bane-abominations')?.points, 20);
});

test('Custodes Stage 2 #5: Battle HUD & Scoreboard state are strictly isolated per factionId in useAppStore', () => {
  const store = useAppStore.getState();

  // 1. Switch to T'au and start a battle, tweak VP (Round 2 Primary) & CP
  store.setActiveFactionId('tau');
  store.startQuickBattle();
  store.adjustCp('mine', 3, '測試 T\u0027au CP');
  store.updateRoundScore(2, 'myPrimary', 10);

  const tauBattleBefore = useAppStore.getState().battle;
  assert.ok(tauBattleBefore);
  assert.equal(tauBattleBefore.factionId, 'tau');
  assert.equal(tauBattleBefore.myCp, 3);
  assert.equal(tauBattleBefore.roundScores[1].myPrimary, 10);

  // 2. Switch to Adeptus Custodes -> must NOT see T'au battle (clean empty state)
  useAppStore.getState().setActiveFactionId('adeptus-custodes');
  assert.equal(useAppStore.getState().activeFactionId, 'adeptus-custodes');
  assert.equal(
    useAppStore.getState().battle,
    null,
    'Switching to Custodes must isolate and NOT leak T\u0027au battle state'
  );

  // 3. Load Custodes recommended starter roster, start a separate Custodes battle with distinct CP/VP
  useAppStore.getState().loadDefaultFactionRoster();
  assert.equal(useAppStore.getState().roster.units.length, 11);
  useAppStore.getState().startQuickBattle();
  useAppStore.getState().adjustCp('mine', 1, '測試 Custodes CP');
  useAppStore.getState().updateRoundScore(2, 'myPrimary', 5);

  const custBattle = useAppStore.getState().battle;
  assert.ok(custBattle);
  assert.equal(custBattle.factionId, 'adeptus-custodes');
  assert.equal(custBattle.myCp, 1);
  assert.equal(custBattle.roundScores[1].myPrimary, 5);
  assert.equal(custBattle.katah?.readiedUnitIds.length, 8);

  // 4. Switch back to T'au -> original T'au battle intact (CP=3, R2 Primary=10)!
  useAppStore.getState().setActiveFactionId('tau');
  const tauBattleAfter = useAppStore.getState().battle;
  assert.ok(tauBattleAfter);
  assert.equal(tauBattleAfter.factionId, 'tau');
  assert.equal(tauBattleAfter.myCp, 3);
  assert.equal(tauBattleAfter.roundScores[1].myPrimary, 10);

  // 5. Switch back to Custodes -> Custodes battle still intact (CP=1, R2 Primary=5)!
  useAppStore.getState().setActiveFactionId('adeptus-custodes');
  const custBattleAfter = useAppStore.getState().battle;
  assert.ok(custBattleAfter);
  assert.equal(custBattleAfter.factionId, 'adeptus-custodes');
  assert.equal(custBattleAfter.myCp, 1);
  assert.equal(custBattleAfter.roundScores[1].myPrimary, 5);
});
