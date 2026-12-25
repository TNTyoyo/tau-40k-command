import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  applyAttackDamage,
  applyAttacksToOpponentUnit,
  applyCommandPhaseCpClaim,
  createDualPlayerBattle,
  endCurrentTurn,
  getActivePlayer,
  isCommandCpClaimed,
  isRound1PrimaryLocked,
  switchToMyTurn,
} from '../src/core/battle-engine.ts';
import { buildDiceCoachPlan, getDamageRange, scaleWeaponCountToSurvivors } from '../src/core/dice-coach.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { getEffectivePrimaryMissions, PRIMARY_MISSIONS_11E } from '../src/data/mission-deck-11e.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ActiveBattleState, LiveUnitState, WeaponProfile } from '../src/types/schema.ts';

const tau = getFactionConfig('tau');
const sm = getFactionConfig('space-marines');

function newBattle(mode: 'own-phone' | 'single-phone' = 'own-phone', firstTurn: 'A' | 'B' = 'A'): ActiveBattleState {
  return createDualPlayerBattle({
    rosterA: structuredClone(tau.starter1000Roster!),
    rosterB: structuredClone(sm.starter1000Roster!),
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'reconnaissance',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'reconnaissance-sweep',
      primaryMissionIdB: 'purge-and-secure',
      layout: 'A',
      twistEnabled: false,
      attacker: 'A',
      defender: 'B',
      firstTurn,
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
    dualViewMode: mode,
  });
}

const squad = (over: Partial<LiveUnitState> = {}): LiveUnitState => ({
  ...newBattle().liveUnits[0],
  maxModels: 5,
  currentModels: 5,
  woundsPerModel: 2,
  currentModelWounds: 2,
  totalMaxWounds: 10,
  ...over,
});

test('擲骰卡：多餘傷害不會溢到下一個模型', () => {
  const two = applyAttackDamage(squad(), [3, 3]);
  assert.equal(two.woundsLost, 4);
  assert.equal(two.modelsLost, 2);
  // 已受傷的模型先承受，剩 1 血只扣 1
  const hurt = applyAttackDamage(squad({ currentModelWounds: 1 }), [2, 1]);
  assert.equal(hurt.woundsLost, 2);
  assert.equal(hurt.unit.currentModels, 4);
  assert.equal(hurt.unit.currentModelWounds, 1);
  // 全滅後不再扣
  const wiped = applyAttackDamage(squad({ currentModels: 1 }), [6, 6]);
  assert.equal(wiped.woundsLost, 2);
  assert.equal(wiped.unit.deploymentStatus, 'destroyed');
});

test('擲骰卡：隨機傷害範圍、熱熔加值與溢出說明', () => {
  assert.deepEqual(getDamageRange('D6+1'), { min: 2, max: 7 });
  assert.deepEqual(getDamageRange('2D6'), { min: 2, max: 12 });
  assert.deepEqual(getDamageRange('3'), { min: 3, max: 3 });
  const weapon: WeaponProfile = {
    id: 'w', nameEn: 'Melta', type: 'ranged', range: '12"', attacks: '1', skill: '3+',
    strength: 9, ap: -4, damage: 'D6', keywords: ['MELTA 2'],
  };
  const base = { weaponCount: 2, targetToughness: 4, targetSave: 3, targetWounds: 2, targetModels: 5, hasCover: false };
  const melta = buildDiceCoachPlan({ ...base, weapon, withinHalfRange: true });
  assert.deepEqual(melta.damageRange, { min: 3, max: 8 });
  const fixed = buildDiceCoachPlan({ ...base, weapon: { ...weapon, damage: '3', keywords: [] }, actualFailedSaves: 2 });
  assert.equal(fixed.steps[3].thresholdLabel, '共 4 傷');
  assert.equal(fixed.carried.failedSaves, 2);
});

test('擲骰卡：每個陣營的武器傷害格式都能解析', () => {
  for (const f of [tau, sm, getFactionConfig('orks'), getFactionConfig('necrons'), getFactionConfig('tyranids')]) {
    for (const u of f.baseline.units) for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
      assert.match(w.damage.trim().toUpperCase().replace(/\s+/g, ''), /^(\d+|\d*D\d+([+-]\d+)?)$/, `${u.nameEn} ${w.nameEn}`);
    }
  }
});

test('對手扣血會扣在視角的另一方', () => {
  const b = newBattle();
  const target = b.players!.B.liveUnits.find((u) => u.currentModels > 1)!;
  const next = applyAttacksToOpponentUnit(b, target.instanceId, [99]);
  const after = next.players!.B.liveUnits.find((u) => u.instanceId === target.instanceId)!;
  assert.equal(after.currentModels, target.currentModels - 1);
  assert.deepEqual(next.players!.A.liveUnits, b.players!.A.liveUnits);
});

test('擲骰卡：武器數會隨陣亡減少', () => {
  assert.equal(scaleWeaponCountToSurvivors(10, 10, 4), 4);
  assert.equal(scaleWeaponCountToSurvivors(6, 3, 2), 4);
  assert.equal(scaleWeaponCountToSurvivors(2, 10, 5), 2);
  assert.equal(scaleWeaponCountToSurvivors(2, 10, 1), 1);
  assert.equal(scaleWeaponCountToSurvivors(1, 1, 1), 1);
});

test('第 1 回合主要分：2026-27 任務牌可以計分，其他任務牌仍鎖 0', () => {
  // 任務資料本身就有第 1 回合得分條件，鎖住會自相矛盾
  assert.ok(PRIMARY_MISSIONS_11E.some((m) => m.scoringBulletsZh.some((b) => b.startsWith('R1'))));
  const store = useAppStore.getState();
  const b = newBattle();
  useAppStore.setState({ battle: b, activeFactionId: 'tau' });
  store.updateRoundScore(1, 'myPrimary', 6);
  assert.equal(useAppStore.getState().battle!.roundScores[0].myPrimary, 6);
  assert.equal(isRound1PrimaryLocked(b), false);
  const legacy = { ...b, missionSetup: undefined };
  assert.equal(isRound1PrimaryLocked(legacy), true);
  useAppStore.setState({ battle: legacy });
  store.updateRoundScore(1, 'myPrimary', 6);
  assert.equal(useAppStore.getState().battle!.roundScores[0].myPrimary, 0);
  useAppStore.getState().resetCurrentBattle('empty');
});

test('任務條件：交換與鏡像變體會反映到雙方任務', () => {
  const setup = newBattle().missionSetup!;
  assert.equal(getEffectivePrimaryMissions(setup).A?.id, 'reconnaissance-sweep');
  assert.equal(getEffectivePrimaryMissions(undefined).A, null);
});

test('接戰範圍統一為 11 版的 2"', () => {
  const guided = fs.readFileSync('src/components/BattleHUD/GuidedBattleView.tsx', 'utf8');
  assert.ok(guided.includes('接戰範圍（2&quot; 內）'));
  assert.equal(guided.includes('接戰範圍（1&quot;'), false);
});

function load(b: ActiveBattleState) {
  useAppStore.setState({ battle: b, activeFactionId: 'tau', battlesByFaction: {}, battleUndoStack: [] });
  return () => useAppStore.getState().battle!;
}

test('各自手機：整局都停在機主視角', () => {
  const cur = load(newBattle('own-phone'));
  for (let turn = 0; turn < 9; turn++) {
    useAppStore.getState().handoffDualTurn();
    assert.equal(cur().viewingPlayer, 'A');
    assert.equal(cur().factionId, 'tau');
    assert.equal(cur().dualViewMode, 'own-phone');
    assert.equal(cur().activeTurn, turn % 2 === 0 ? 'opponent' : 'mine');
  }
  assert.equal(cur().round, 5);
});

test('共用手機：任何階段交棒都直接進入對方的指揮階段', () => {
  const cur = load(newBattle('single-phone'));
  useAppStore.getState().setPhaseDirect('shooting');
  useAppStore.getState().handoffDualTurn();
  assert.equal(cur().phase, 'command');
  assert.equal(cur().viewingPlayer, 'B');
  assert.equal(cur().activeTurn, 'mine');
  assert.equal(cur().round, 1);
  useAppStore.getState().handoffDualTurn();
  assert.equal(cur().viewingPlayer, 'A');
  assert.equal(cur().round, 2);
});

test('第 5 回合最後一個回合結束後宣告對局完成，不會繞回去', () => {
  for (const first of ['A', 'B'] as const) {
    let b = newBattle('own-phone', first);
    for (let i = 0; i < 9; i++) b = endCurrentTurn(b);
    assert.equal(b.round, 5);
    assert.ok(!b.isFinished);
    const done = endCurrentTurn(b);
    assert.equal(done.isFinished, true);
    assert.equal(done.round, 5);
    assert.deepEqual(endCurrentTurn(done), done);
  }
  let b = newBattle('own-phone', 'A');
  for (let i = 0; i < 9; i++) b = endCurrentTurn(b);
  assert.equal(switchToMyTurn(b).isFinished, true);
});

test('戰帥額外 CP：戰輪開始時雙方同時拿，且換視角不會重領', () => {
  const opts = { canClaimWarlordBonus: true, phaseContextZh: '指揮階段' };
  let b = applyCommandPhaseCpClaim(newBattle(), opts).battle;
  assert.deepEqual([b.myCp, b.oppCp], [2, 2]);
  assert.equal(isCommandCpClaimed(b), true);
  b = endCurrentTurn(b);
  assert.equal(isCommandCpClaimed(b), false);
  b = applyCommandPhaseCpClaim(b, opts).battle;
  assert.deepEqual([b.myCp, b.oppCp], [3, 3]);
  // 對手戰帥陣亡後不再拿額外 CP
  const dead = newBattle();
  dead.players!.B.liveUnits = dead.players!.B.liveUnits.map((u) =>
    u.isWarlord ? { ...u, currentModels: 0, deploymentStatus: 'destroyed' as const } : u
  );
  assert.equal(applyCommandPhaseCpClaim(dead, opts).oppAdded, 1);
});

test('戰報永遠以機主陣營為主角', () => {
  const b = newBattle('single-phone');
  b.roundScores[1] = { round: 2, myPrimary: 10, mySecondary: 0, oppPrimary: 4, oppSecondary: 0 };
  load(b);
  useAppStore.getState().switchViewingPlayer('B');
  const rec = useAppStore.getState().archiveCurrentBattle()!;
  assert.equal(rec.factionId, 'tau');
  assert.deepEqual([rec.myTotalVp, rec.oppTotalVp, rec.result], [10, 4, 'WIN']);
  assert.equal(getActivePlayer(useAppStore.getState().battle!), 'A');
  useAppStore.getState().resetCurrentBattle('empty');
});
