import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { CORE_RULES } from '../src/core/builder-engine.ts';
import { getOpponentLiveUnits, QUICK_TARGET_TEMPLATES } from '../src/core/quick-targets.ts';
import { getReactionOptions } from '../src/core/reaction-bar.ts';
import { createRematchBattle } from '../src/core/rematch.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { PhaseId } from '../src/types/schema.ts';

const tau = getFactionConfig('tau');
const roster = tau.starter1000Roster!;
const store = () => useAppStore.getState();
const battle = () => store().battle!;
const patch = (p: object) => useAppStore.setState({ battle: { ...battle(), ...p } });
const options = () => getReactionOptions(battle(), tau.baseline);
const ids = () => options().map((o) => o.strat.id);

beforeEach(() => {
  const b = createBattleFromRoster(structuredClone(roster), tau.baseline);
  useAppStore.setState({
    battle: { ...b, setupCompleted: true, activeTurn: 'opponent', round: 2, myCp: 5 },
    activeFactionId: 'tau',
    battlesByFaction: {},
    battleUndoStack: [],
    touchLocked: false,
  });
});

test('反應快捷列只列官方核心規則允許的時機，每階段 2 顆', () => {
  const expected: Record<PhaseId, string[]> = {
    command: [],
    movement: ['core-overwatch', 'core-rapid-ingress'],
    shooting: ['core-smokescreen', 'core-command-reroll'],
    charge: ['core-heroic-intervention', 'core-command-reroll'],
    fight: ['core-counter-offensive', 'core-command-reroll'],
  };
  for (const [phase, list] of Object.entries(expected)) {
    patch({ phase });
    assert.deepEqual(ids(), list, phase);
  }
  patch({ activeTurn: 'mine', phase: 'movement' });
  assert.deepEqual(ids(), []);
});

test('不能用時說明原因：CP 不足、沒有預備隊、第 1 回合、用過', () => {
  const why = (id: string) => options().find((o) => o.strat.id === id)?.blockedZh;
  patch({ phase: 'movement' });
  assert.equal(why('core-overwatch'), undefined);
  assert.equal(why('core-rapid-ingress'), '你沒有預備隊');
  store().updateLiveUnit(battle().liveUnits[0].instanceId, { deploymentStatus: 'strategic-reserves' });
  assert.equal(why('core-rapid-ingress'), undefined);
  patch({ round: 1 });
  assert.equal(why('core-rapid-ingress'), '第 1 回合不能用');
  patch({ round: 2, phase: 'fight', myCp: 1 });
  assert.match(why('core-counter-offensive')!, /CP 不足，需要 2，目前 1/);
  patch({ phase: 'movement', myCp: 5 });

  assert.equal(store().castStratagem(options()[0].strat).ok, true);
  assert.equal(battle().myCp, 4);
  assert.match(battle().logs[0].message, /發動「火力警戒」/);
  assert.equal(why('core-overwatch'), '這個階段已經用過');
  store().undoLastAction();
  assert.equal(battle().myCp, 5);
  assert.equal(why('core-overwatch'), undefined);
  store().castStratagem(options()[0].strat);
  patch({ round: 3 });
  assert.equal(why('core-overwatch'), undefined);
});

test('有 SMOKE 單位的陣營才亮煙霧彈', () => {
  let withSmoke = 0;
  for (const { id } of FACTION_CATALOG) {
    const cfg = getFactionConfig(id);
    const b = createBattleFromRoster(structuredClone(cfg.starter1000Roster!), cfg.baseline);
    const smoke = getReactionOptions(
      { ...b, activeTurn: 'opponent', phase: 'shooting', myCp: 3 },
      cfg.baseline
    ).find((o) => o.strat.id === 'core-smokescreen')!;
    const has = b.liveUnits.some((u) =>
      cfg.baseline.units.find((d) => d.id === u.unitId)!.keywords.includes('SMOKE')
    );
    assert.equal(smoke.blockedZh === undefined, has, id);
    if (has) withSmoke++;
  }
  assert.ok(withSmoke > 0);
});

test('常見目標：4 組數值、重複加入、改名、移除', () => {
  assert.deepEqual(
    QUICK_TARGET_TEMPLATES.map((t) => [t.toughness, t.save, t.invuln, t.wounds, t.models]),
    [
      [4, '3+', undefined, 2, 5],
      [5, '2+', '4+', 3, 5],
      [10, '2+', undefined, 12, 1],
      [12, '3+', undefined, 16, 1],
    ]
  );
  store().addQuickTarget('elite');
  store().addQuickTarget('elite');
  const [a, b] = getOpponentLiveUnits(battle());
  assert.deepEqual([a.nameZh, b.nameZh], ['重裝精銳／終結者', '重裝精銳／終結者 #2']);
  assert.notEqual(a.instanceId, b.instanceId);
  store().renameQuickTarget(a.instanceId, '  阿哲的終結者  ');
  assert.equal(getOpponentLiveUnits(battle())[0].nameZh, '阿哲的終結者');
  const depth = store().battleUndoStack.length;
  store().renameQuickTarget(a.instanceId, '   ');
  assert.equal(store().battleUndoStack.length, depth, '空白名字不算一次操作');
  store().removeQuickTarget(b.instanceId);
  assert.equal(getOpponentLiveUnits(battle()).length, 1);
});

test('常見目標跟匯入的活卡用同一套扣血、復原；貼上代碼後換成真的軍表', () => {
  store().addQuickTarget('elite');
  const id = getOpponentLiveUnits(battle())[0].instanceId;
  store().applyAttacksToOpponent(id, [2, 2, 2]);
  let u = getOpponentLiveUnits(battle())[0];
  assert.deepEqual([u.currentModels, u.currentModelWounds], [4, 1], '傷害不外溢');
  assert.match(store().toast!.message, /對手「重裝精銳／終結者」扣 5 血/);
  assert.equal(store().toast!.action, 'undo');
  store().undoLastAction();
  assert.equal(getOpponentLiveUnits(battle())[0].currentModels, 5);
  store().adjustOpponentUnitWounds(id, -99);
  u = getOpponentLiveUnits(battle())[0];
  assert.equal(u.deploymentStatus, 'destroyed');

  const again = createRematchBattle(battle(), roster);
  assert.equal(again.quickTargets![0].currentModels, 5);
  assert.equal(again.quickTargets![0].deploymentStatus, 'board');

  store().attachOpponentRosterMidBattle(structuredClone(getFactionConfig('orks').starter1000Roster!));
  assert.equal(battle().quickTargets, undefined);
  assert.equal(battle().players!.B.factionId, 'orks');
});

test('核心計謀的時機、費用與名稱照 11 版官方核心規則 15.02–15.12', () => {
  const rows = CORE_RULES.coreStratagems.map((s) => [s.id, s.nameEn, s.cp, s.turn, s.phases.join()]);
  assert.deepEqual(rows, [
    ['core-command-reroll', 'COMMAND RE-ROLL', 1, 'either', 'command,movement,shooting,charge,fight'],
    ['core-overwatch', 'FIRE OVERWATCH', 1, 'opponent', 'movement'],
    ['core-rapid-ingress', 'RAPID INGRESS', 1, 'opponent', 'movement'],
    ['core-smokescreen', 'SMOKESCREEN', 1, 'opponent', 'shooting'],
    ['core-grenades', 'EXPLOSIVES', 1, 'your', 'shooting'],
    ['core-tank-shock', 'CRUSHING IMPACT', 1, 'your', 'charge'],
    ['core-heroic-intervention', 'HEROIC INTERVENTION', 1, 'opponent', 'charge'],
    ['core-counter-offensive', 'COUNTEROFFENSIVE', 2, 'opponent', 'fight'],
    ['core-insane-bravery', 'INSANE BRAVERY', 1, 'your', 'command'],
    ['core-epic-challenge', 'EPIC CHALLENGE', 1, 'either', 'fight'],
  ]);
  const text = (id: string) => JSON.stringify(CORE_RULES.coreStratagems.find((s) => s.id === id));
  assert.match(text('core-heroic-intervention'), /12\\"/);
  assert.match(text('core-tank-shock'), /每個 1 則己方單位受 1 點致命傷/);
  assert.doesNotMatch(text('core-overwatch'), /TORRENT|自動命中/);
  assert.doesNotMatch(JSON.stringify(CORE_RULES), /坦克衝撞|Shock Disembark/);
});
