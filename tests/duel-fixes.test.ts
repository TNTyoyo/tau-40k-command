import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { createDualPlayerBattle } from '../src/core/battle-engine.ts';
import { checkAddableUnits, CORE_RULES } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import {
  canRedrawFree,
  canSwapForCp,
  dropRetiredSecondaries,
  getAllSecondaryVp,
  getSecondaryVpOptions,
} from '../src/core/secondary-deck.ts';
import {
  FIXED_SECONDARY_CATALOG,
  getSecondaryObjectiveMeta,
  SECONDARY_OBJECTIVE_CATALOG,
} from '../src/data/battle-presets.ts';
import { createEmptyRoster } from '../src/core/ready-rosters.ts';
import { getGuideForShot } from '../src/factions/tau/ftgg-engine.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const tau = getFactionConfig('tau');
const store = () => useAppStore.getState();
const battle = () => store().battle!;
const card = (en: string) => SECONDARY_OBJECTIVE_CATALOG.find((c) => c.name.includes(`(${en})`))!;
const patch = (p: object) => useAppStore.setState({ battle: { ...battle(), ...p } });

beforeEach(() => {
  useAppStore.setState({
    battle: createDualPlayerBattle({
      rosterA: structuredClone(tau.starter1000Roster!),
      rosterB: structuredClone(getFactionConfig('space-marines').starter1000Roster!),
      missionSetup: {
        missionDeck: 'chapter-approved-2026-27',
        dispositionA: 'reconnaissance',
        dispositionB: 'purge-the-foe',
        primaryMissionIdA: 'reconnaissance-sweep',
        primaryMissionIdB: 'reconnaissance-sweep',
        layout: 'A',
        twistEnabled: false,
        attacker: 'A',
        defender: 'B',
        firstTurn: 'A',
      },
      secondaryModeA: 'tactical',
      secondaryModeB: 'tactical',
      dualViewMode: 'own-phone',
      simplifiedGame: false,
    }),
    activeFactionId: 'tau',
    battlesByFaction: {},
    battleUndoStack: [],
  });
});

test('選模型清單的標價含預設武器加價，剩下的分數不夠就鎖住', () => {
  const price = (id: string, left = 9999) =>
    checkAddableUnits(createEmptyRoster(tau), tau.baseline, left).get(id)!;
  assert.equal(price('tau-riptide').nextCost, 205);
  assert.equal(price('tau-riptide', 200).canAdd, false);
  assert.equal(price('tau-riptide', 205).canAdd, true);
});

test('次要任務牌組是 11 版的 18 張，固定模式只有 4 張可選', () => {
  assert.equal(SECONDARY_OBJECTIVE_CATALOG.length, 18);
  assert.deepEqual([...CORE_RULES.secondaryDeck].sort(), SECONDARY_OBJECTIVE_CATALOG.map((c) => c.name).sort());
  assert.deepEqual(
    FIXED_SECONDARY_CATALOG.map((c) => c.name.match(/\((.+)\)/)![1]).sort(),
    ['A Grievous Blow', 'Assassination', 'Bring It Down', 'Engage on All Fronts']
  );
  for (const old of ['Recover Assets', 'Area Denial', 'Storm Hostile Objective', 'Sabotage']) {
    assert.equal(card(old), undefined, old);
  }
  for (const c of SECONDARY_OBJECTIVE_CATALOG) {
    assert.ok([...c.myTurnVp, ...c.oppTurnVp].every((vp) => vp >= 2 && vp <= 5), c.name);
  }
});

test('每回合抽 2 張、沒完成的留著、用過的不會再抽到', () => {
  const seen: string[] = [];
  for (let round = 1; round <= 5; round++) {
    patch({ round });
    const before = battle().activeSecondaries.length;
    store().drawTurnSecondaries();
    assert.equal(battle().activeSecondaries.length, before + 2);
    store().drawTurnSecondaries();
    assert.equal(battle().activeSecondaries.length, before + 2, '同一回合不能再抽');
    for (const name of battle().secondaryDeckState!.fresh) {
      assert.equal(seen.includes(name), false);
      seen.push(name);
      if (round === 1) assert.notEqual(name, card('Defend Stronghold').name);
    }
    store().scoreSecondaryCard(battle().activeSecondaries[0], 2, true);
  }
});

test('卡片自己的免費換牌條件，和整場 1 次的 1 CP 換牌', () => {
  const forward = card('Forward Position').name;
  const none = card('No Prisoners').name;
  patch({
    round: 1,
    myCp: 1,
    activeSecondaries: [forward, none],
    secondaryDeckState: { used: [], drawnRound: 1, fresh: [forward, none] },
  });
  assert.equal(canRedrawFree(battle(), forward), true);
  assert.equal(canRedrawFree(battle(), none), false);
  store().replaceSecondary(forward, 'free');
  assert.equal(battle().activeSecondaries.includes(forward), false);
  assert.equal(battle().secondaryDeckState!.used.includes(forward), false, '洗回牌庫');
  assert.equal(battle().myCp, 1);

  store().replaceSecondary(none, 'cp');
  assert.equal(battle().myCp, 0);
  assert.equal(battle().activeSecondaries.length, 2);
  assert.ok(battle().secondaryDeckState!.used.includes(none));
  patch({ myCp: 5 });
  assert.equal(canSwapForCp(battle()), false);

  patch({ round: 2, activeSecondaries: [forward], secondaryDeckState: { used: [], drawnRound: 2, fresh: [forward] } });
  assert.equal(canRedrawFree(battle(), forward), false, '只有第 1 回合能換');
});

test('我方回合結束棄牌換 1 CP：不受戰帥 CP 影響，同一回合棄幾張都只換 1 點', () => {
  const cards = ['No Prisoners', 'Cleanse', 'Outflank'].map((en) => card(en).name);
  patch({ round: 2, myCp: 3, extraCpEarnedRounds: [1, 2], activeSecondaries: cards });
  assert.equal(store().discardSecondaryForCp(cards[0]).cpGranted, true);
  assert.equal(store().discardSecondaryForCp(cards[1]).cpGranted, false);
  assert.equal(battle().myCp, 4);
  assert.deepEqual(battle().activeSecondaries, [cards[2]]);
  patch({ round: 3 });
  assert.equal(store().discardSecondaryForCp(cards[2]).cpGranted, true);
  assert.equal(battle().myCp, 5);
});

test('計分按鈕只在卡片寫的時機出現，固定模式用固定模式的分數', () => {
  const now = (en: string) => getSecondaryVpOptions(battle(), card(en));
  assert.deepEqual(now('Cleanse'), [2, 5]);
  assert.deepEqual(now('Beacon'), []);
  assert.deepEqual(now('Display of Might'), [2]);
  patch({ activeTurn: 'opponent' });
  assert.deepEqual(now('Cleanse'), []);
  assert.deepEqual(now('Beacon'), [3, 5]);
  assert.deepEqual(now('Display of Might'), [5]);
  assert.deepEqual(now('No Prisoners'), [2, 4, 5]);
  // Last turn of the battle is mine when I went second
  patch({ activeTurn: 'mine', goingFirst: false, round: 5 });
  assert.deepEqual(now('Beacon'), [3, 5]);
  patch({ secondaryMode: 'fixed' });
  assert.deepEqual(now('Engage on All Fronts'), [2, 4]);
  assert.deepEqual(getAllSecondaryVp(battle(), card('Assassination')), [3, 4]);
});

test('舊存檔裡 11 版沒有的次要任務會被清掉，其他卡保留', () => {
  const keep = card('Cleanse').name;
  const b = dropRetiredSecondaries({ ...battle(), activeSecondaries: ['回收資產 (Recover Assets)', keep] });
  assert.deepEqual(b.activeSecondaries, [keep]);
  assert.equal(getSecondaryObjectiveMeta('回收資產 (Recover Assets)'), null);
});

test('先標記再開火：打被標記的目標自動有加成，標記的隊伍自己沒有（探路者例外）', () => {
  const units = battle().liveUnits;
  const ds = (id: string) => tau.baseline.units.find((u) => u.id === id);
  const target = battle().players!.B.liveUnits[0];
  const [observer, shooter] = units.filter((u) => !u.attachedToInstanceId && u.unitId !== 'tau-pathfinders');
  const guide = (u: typeof observer) => getGuideForShot(battle(), u, ds('tau-breachers'), target.instanceId);
  assert.equal(guide(shooter), null);
  store().addFtggSpot(observer.instanceId, target.nameZh, true, { enemyInstanceId: target.instanceId });
  assert.deepEqual(guide(shooter), { ignoresCover: true });
  assert.equal(guide(observer), null);
  assert.equal(getGuideForShot(battle(), shooter, ds('tau-kroot-carnivores'), target.instanceId), null);
  store().removeFtggSpot(battle().ftgg.spottedTargets[0].id);
  store().addFtggSpot(observer.instanceId, target.nameZh, false, {
    enemyInstanceId: target.instanceId,
    isPathfinderSelfUpload: true,
  });
  assert.deepEqual(guide(observer), { ignoresCover: true });
  assert.deepEqual(guide(shooter), { ignoresCover: false });
});
