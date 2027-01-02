import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { buildLiveUnitsFromRoster, createDualPlayerBattle } from '../src/core/battle-engine.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { applyOpeningFormation } from '../src/core/formation-engine.ts';
import { createRematchBattle } from '../src/core/rematch.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ActiveBattleState } from '../src/types/schema.ts';

const store = () => useAppStore.getState();
const battle = () => store().battle!;
const tick = () => new Promise<void>((r) => queueMicrotask(r));

function newBattle(a = 'tau', b = 'space-marines', dualViewMode: 'own-phone' | 'single-phone' = 'own-phone') {
  const cfgA = getFactionConfig(a);
  const rosterA = structuredClone(cfgA.starter1000Roster!);
  const units = buildLiveUnitsFromRoster(rosterA, cfgA.baseline);
  units[1] = { ...units[1], deploymentStatus: 'strategic-reserves' };
  units[2] = { ...units[2], deploymentStatus: 'deep-strike' };
  return createDualPlayerBattle({
    rosterA,
    rosterB: structuredClone(getFactionConfig(b).starter1000Roster!),
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'reconnaissance',
      dispositionB: 'purge-the-foe',
      primaryMissionIdA: 'reconnaissance-sweep',
      primaryMissionIdB: 'reconnaissance-sweep',
      layout: 'B',
      twistEnabled: false,
      attacker: 'B',
      defender: 'A',
      firstTurn: 'B',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'fixed',
    liveUnitsA: units,
    dualViewMode,
  });
}

beforeEach(() => {
  store().dismissToast();
  const b = newBattle();
  useAppStore.setState({
    battle: b,
    activeFactionId: 'tau',
    roster: structuredClone(b.players!.A.rosterSnapshot),
    rostersByFaction: {},
    replacedRoster: null,
    opponentRoster: null,
    battlesByFaction: { tau: b },
    battleUndoStack: [],
    touchLocked: false,
    hudViewMode: 'classic',
    matchHistory: [],
  });
});

/** Everything that identifies or timestamps a battle rather than describing it. */
const comparable = (b: ActiveBattleState) =>
  JSON.parse(JSON.stringify({ ...b, id: '', startedAt: '', logs: b.logs.length })) as unknown;

test('原軍表再戰一局：編組、任務、軍表照舊，過程全部歸零', () => {
  const fresh = structuredClone(battle());
  store().adjustCp('mine', 5, 'x');
  store().adjustUnitWounds(battle().liveUnits[0].instanceId, -99);
  store().updateLiveUnit(battle().liveUnits[1].instanceId, { deploymentStatus: 'board', hasMoved: true });
  store().updateLiveUnit(battle().liveUnits[2].instanceId, { isBattleShocked: true });
  store().adjustOpponentUnitWounds(battle().players!.B.liveUnits[0].instanceId, -3);
  store().addFtggSpot(battle().liveUnits[3].instanceId, 'x', true);
  store().updateRoundScore(1, 'mySecondary', 5);
  store().drawTurnSecondaries();
  store().switchToMyTurn();
  store().startRematch('quick');
  assert.deepEqual(comparable(battle()), comparable(fresh));
  assert.notEqual(battle().liveUnits, fresh.liveUnits);
  assert.equal(battle().liveUnits[1].deploymentStatus, 'strategic-reserves');
  assert.equal(battle().liveUnits[2].deploymentStatus, 'deep-strike');
  assert.equal(battle().goingFirst, false);
  assert.equal(store().battleUndoStack.length, 0);
  assert.equal(store().battlesByFaction.tau, battle());
});

test('29 個陣營再戰一局都回到剛開戰的狀態（含陣營資源）', () => {
  for (const { id } of FACTION_CATALOG) {
    const fresh = newBattle(id, id === 'space-marines' ? 'tau' : 'space-marines');
    const played = structuredClone(fresh);
    played.round = 4;
    played.myCp = 7;
    played.phase = 'fight';
    for (const u of played.liveUnits) u.currentModels = 1;
    assert.deepEqual(comparable(createRematchBattle(played, played.players!.A.rosterSnapshot)), comparable(fresh), id);
  }
});

test('共用一支手機、畫面停在對手時再戰一局，雙方不會對調', () => {
  const b = newBattle('tau', 'necrons', 'single-phone');
  assert.equal(b.viewingPlayer, 'B');
  const again = createRematchBattle(b, b.players!.A.rosterSnapshot);
  assert.equal(again.players!.A.factionId, 'tau');
  assert.equal(again.players!.A.secondaryMode, 'tactical');
  assert.equal(again.players!.B.secondaryMode, 'fixed');
  assert.deepEqual(again.openingFormation, b.openingFormation);
});

test('重新執行開戰精靈：帶著原軍表和編組；期間改過的軍表可以復原', () => {
  const formation = battle().openingFormation;
  const original = battle().players!.A.rosterSnapshot;
  const edited = { ...structuredClone(store().roster), units: store().roster.units.slice(1) };
  useAppStore.setState({ roster: edited });
  store().startRematch('wizard');
  assert.equal(battle().setupCompleted, false);
  assert.deepEqual(battle().openingFormation, formation);
  assert.equal(store().roster.units.length, original.units.length);
  assert.equal(store().replacedRoster, edited);
  assert.equal(store().opponentRoster!.factionId, 'space-marines');
});

test('練習局再戰一局不會動到已存的對戰', () => {
  const saved = battle();
  store().startPracticeFromPreset('tau');
  store().startRematch('wizard');
  assert.equal(battle().isPracticePresetBattle, true);
  assert.equal(battle().simplifiedGame, true);
  assert.equal(battle().setupCompleted, true);
  assert.equal(store().battlesByFaction.tau, saved);
});

test('舊存檔沒有開局編組時，仍保留誰帶誰', () => {
  const b = structuredClone(battle());
  delete b.openingFormation;
  b.liveUnits[0].attachedToInstanceId = b.liveUnits[3].instanceId;
  const again = createRematchBattle(b, b.players!.A.rosterSnapshot);
  assert.equal(again.liveUnits[0].attachedToInstanceId, b.liveUnits[3].instanceId);
  assert.equal(applyOpeningFormation(b.liveUnits, undefined), b.liveUnits);
});

test('高風險操作的提示都帶復原鈕，按下就回到操作前', async () => {
  const unit = battle().liveUnits[0].instanceId;
  const foe = battle().players!.B.liveUnits[0].instanceId;
  const nameOf = (list: { instanceId: string; nameZh: string }[], id: string) => list.find((u) => u.instanceId === id)!.nameZh;
  const back = (list: ReturnType<typeof battle>['liveUnits'], id: string) => {
    const u = list.find((x) => x.instanceId === id)!;
    return u.maxModels === 1 ? `回到剩 ${u.currentModelWounds} 血` : `回到剩 ${u.currentModels} 個模型`;
  };
  const steps: [string, () => void, string][] = [
    ['切回我方回合', () => store().switchToMyTurn(), '換到第 1 輪我方回合'],
    ['切至對手回合', () => store().switchToOpponentTurn(), '換到第 2 輪對手回合'],
    ['切階段', () => store().setPhaseDirect('fight'), '切到近戰階段'],
    ['CP', () => store().adjustCp('mine', 1, 'x'), `我方 CP 回到 ${battle().myCp}`],
    ['扣血', () => store().adjustUnitWounds(unit, -1), `我方「${nameOf(battle().liveUnits, unit)}」${back(battle().liveUnits, unit)}`],
    ['對手扣血', () => store().adjustOpponentUnitWounds(foe, -1), `對手「${nameOf(battle().players!.B.liveUnits, foe)}」${back(battle().players!.B.liveUnits, foe)}`],
    ['陣營資源', () => store().addFtggSpot(unit, '目標', false), '陣營規則的變更'],
  ];
  for (const [name, run, undone] of steps) {
    const before = structuredClone(battle());
    const depth = store().battleUndoStack.length;
    run();
    await tick();
    assert.equal(store().toast?.action, 'undo', name);
    store().undoLastAction();
    assert.deepEqual(battle(), before, name);
    assert.equal(store().battleUndoStack.length, depth, name);
    assert.equal(store().toast?.message, `已復原：${undone}`, name);
    assert.equal(store().toast?.action, undefined);
    run();
    await tick();
  }
});

test('自己跳的提示會接手復原鈕；之後做了別的事，舊的復原鈕就收掉', async () => {
  store().adjustCp('mine', 1, 'x');
  store().showToast('已領取指揮點', 'success');
  assert.deepEqual([store().toast!.message, store().toast!.action], ['已領取指揮點', 'undo']);
  await tick();
  store().showToast('不相干的提示');
  assert.equal(store().toast!.action, undefined);
  store().adjustCp('mine', 1, 'x');
  await tick();
  store().updateRoundScore(1, 'mySecondary', 5);
  assert.equal(store().toast, null);
});

test('一次點擊做兩件事只算一步；沒有變化的操作不佔一步；最多 10 步', () => {
  const unit = battle().liveUnits[0].instanceId;
  const before = structuredClone(battle());
  store().asOneStep(() => {
    store().adjustUnitWounds(unit, -1);
    store().updateLiveUnit(unit, { hasShot: true });
  });
  assert.equal(store().battleUndoStack.length, 1);
  store().updateBattleWithUndo((b) => b);
  assert.equal(store().battleUndoStack.length, 1);
  store().undoLastAction();
  assert.deepEqual(battle(), before);
  for (let i = 0; i < 15; i++) store().adjustCp('mine', 1, 'x');
  assert.equal(store().battleUndoStack.length, 10);
});

test('防誤觸鎖定時不能復原，提示上直接解鎖', () => {
  store().adjustCp('mine', 1, 'x');
  store().setTouchLocked(true);
  store().undoLastAction();
  assert.equal(battle().myCp, 1);
  assert.equal(store().toast?.action, 'unlock');
  store().setTouchLocked(false);
  assert.equal(store().toast, null);
  store().undoLastAction();
  assert.equal(battle().myCp, 0);
});
