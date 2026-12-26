import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAttackDamage, applyAttacksToGroup, applyAttacksToOpponentUnit, attachOpponentRosterToBattle, calculateScoreTotals, createBattleFromRoster, switchBattleViewingPlayer } from '../src/core/battle-engine.ts';
import { BOARD_H, BOARD_W, describeArea, getBattlefieldMap, insidePoly, listBattlefieldMaps } from '../src/core/battlefield-map.ts';
import { getFeelNoPain, removeIgnoredWounds } from '../src/core/feel-no-pain.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { getBattleShockTests, isAtOrBelowHalfStrength } from '../src/core/formation-engine.ts';
import { decodeGuidedSpot, encodeGuidedSpot } from '../src/core/guided-spot.ts';
import { getReactionOptions } from '../src/core/reaction-bar.ts';
import { getReadyRoster } from '../src/core/ready-rosters.ts';
import { buildResultText } from '../src/core/result-text.ts';
import { clampRoundVp, planQuickVp } from '../src/core/round-score.ts';
import { PRIMARY_MISSIONS_11E } from '../src/data/mission-deck-11e.ts';
import type { ActiveBattleState } from '../src/types/schema.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import { getToastPlacement } from '../src/components/common/toast-placement.ts';

const orks = getFactionConfig('orks');
const wolves = getFactionConfig('space-wolves');
function newBattle(patch: Partial<ActiveBattleState> = {}): ActiveBattleState {
  const mine = getReadyRoster(orks, '1000');
  const b = attachOpponentRosterToBattle(createBattleFromRoster(mine, orks.baseline), getReadyRoster(wolves, '1000'), mine);
  return {
    ...b,
    round: 2,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'take-and-hold',
      dispositionB: 'purge-the-foe',
      layout: 'A',
      attacker: 'A',
      defender: 'B',
      firstTurn: 'A',
    } as ActiveBattleState['missionSetup'],
    ...patch,
  };
}

test('熟手清單加分只加到選的那一種，不會把次要分記成主要分', () => {
  const b = newBattle();
  assert.deepEqual(planQuickVp(b, 'opponent', 'secondary', 5), { field: 'oppSecondary', value: 5 });
  assert.deepEqual(planQuickVp(b, 'opponent', 'primary', 5), { field: 'oppPrimary', value: 5 });
  const nearlyFull = { ...b, roundScores: b.roundScores.map((r) => ({ ...r, oppPrimary: 13 })) };
  const plan = planQuickVp(nearlyFull, 'opponent', 'primary', 5);
  assert.ok('field' in plan && plan.value === 15 && /只加了 2/.test(plan.warnZh ?? ''), '加不滿時要說清楚');
  const full = { ...b, roundScores: b.roundScores.map((r) => ({ ...r, oppPrimary: 15 })) };
  assert.ok(!('field' in planQuickVp(full, 'opponent', 'primary', 1)), '滿了就不加，也不塞到次要');
});

test('戰鬥結束時的主要分不受每回合 15 分限制，整場仍以 45 分為上限', () => {
  assert.equal(clampRoundVp(5, 'myPrimary', 25), 25);
  assert.equal(clampRoundVp(4, 'myPrimary', 25), 15);
  assert.equal(clampRoundVp(5, 'mySecondary', 25), 15);
  const b = newBattle();
  const scored = { ...b, roundScores: b.roundScores.map((r) => ({ ...r, myPrimary: r.round === 5 ? 25 : 10 })) };
  assert.equal(calculateScoreTotals(scored).myPrimary, 45);
});

test('共用一支手機：一方用過的反應計謀，不會鎖住另一方', () => {
  useAppStore.setState({ battle: { ...newBattle(), activeTurn: 'opponent', phase: 'shooting', myCp: 3 }, battleUndoStack: [] });
  const find = (b: ActiveBattleState) =>
    getReactionOptions(b, getFactionConfig(b.factionId).baseline).find((o) => o.strat.id === 'core-command-reroll')!;
  const before = useAppStore.getState().battle!;
  const reroll = find(before);
  assert.equal(reroll.blockedZh, undefined);
  assert.equal(useAppStore.getState().castStratagem(reroll.strat).ok, true);
  const after = useAppStore.getState().battle!;
  assert.match(find(after).blockedZh ?? '', /已經用過/, '同一方同一階段只能用一次');
  // 換對方看：輪到對方防守的同一回合、同一階段
  const other = switchBattleViewingPlayer(after, 'B');
  const theirs = { ...other, activeTurn: 'opponent' as const, myCp: 3 };
  assert.equal(find(theirs).blockedZh, undefined);
});

test('45 張官方地圖：都在 44×60 桌面內、180 度對稱，本陣據點在自己的部署區', () => {
  const maps = listBattlefieldMaps();
  assert.equal(maps.length, 45);
  assert.equal(new Set(maps.map((m) => m.id)).size, 45);
  for (const m of maps) {
    for (const [x, y] of m.areas.flat()) {
      assert.ok(x > -0.3 && x < BOARD_W + 0.3 && y > -0.3 && y < BOARD_H + 0.3, `${m.id} 地形超出桌面 ${x},${y}`);
    }
    const near = ([x, y]: [number, number]) =>
      m.areas.some((p) => p.some(([a, b]) => Math.hypot(a - (BOARD_W - x), b - (BOARD_H - y)) < 0.05));
    assert.ok(m.areas.flat().every(near), `${m.id} 不對稱`);
    const home = (kind: string) => m.objectives.filter((o) => o.kind === kind);
    assert.equal(home('home-attacker').length, 1, m.id);
    assert.equal(home('home-defender').length, 1, m.id);
    assert.ok(insidePoly([home('home-attacker')[0].x, home('home-attacker')[0].y], m.attackerZone), m.id);
    assert.ok(insidePoly([home('home-defender')[0].x, home('home-defender')[0].y], m.defenderZone), m.id);
  }
  const one = getBattlefieldMap('take-and-hold', 'purge-the-foe', 'B');
  assert.equal(one, getBattlefieldMap('purge-the-foe', 'take-and-hold', 'B'), '方針先後不影響地圖');
  assert.match(describeArea(one!.areas[0]), /^\(-?[\d.]+", -?[\d.]+"\)、/);
});

test('每張主要任務卡都寫出能拿幾分', () => {
  for (const m of PRIMARY_MISSIONS_11E) {
    assert.ok(m.scoringBulletsZh.some((l) => /\d+ ?VP/.test(l)), `${m.nameZh} 沒寫分數`);
  }
});

test('重開 App 會回到近戰的同一小步，換回合就不沿用', () => {
  const b = newBattle({ phase: 'fight' });
  const saved = encodeGuidedSpot(b, { scoring: true, fight: 2 });
  assert.deepEqual(decodeGuidedSpot(b, saved), { scoring: true, fight: 2 });
  assert.equal(decodeGuidedSpot({ ...b, round: 3 }, saved), null);
  assert.equal(decodeGuidedSpot({ ...b, phase: 'command' }, saved), null);
  assert.equal(decodeGuidedSpot(b, '{壞掉的'), null);
  assert.equal(decodeGuidedSpot(b, null), null);
});

test('對手的震懾、進場與動作次數可以記錄，也能復原', () => {
  const b = newBattle();
  useAppStore.setState({ battle: b, battleUndoStack: [] });
  const s = () => useAppStore.getState();
  const foe = b.players!.B.liveUnits[0].instanceId;
  s().updateOpponentUnit(foe, { isBattleShocked: true });
  assert.equal(s().battle!.players!.B.liveUnits[0].isBattleShocked, true);
  s().adjustActionTally('cleanse', 1);
  s().adjustActionTally('cleanse', -5);
  s().adjustActionTally('cleanse', 1);
  assert.equal(s().battle!.actionTally?.['A:cleanse'], 1);
  s().undoBattleStep();
  assert.equal(s().battle!.actionTally?.['A:cleanse'], 0);
});

test('成績文字有雙方總分、主次要分與勝方，塗裝分有算才寫', () => {
  const b = newBattle({ isFinished: true, round: 5 });
  useAppStore.setState({
    battle: { ...b, roundScores: b.roundScores.map((r) => ({ ...r, myPrimary: 5, oppSecondary: 3 })) },
    battleUndoStack: [],
    matchHistory: [],
  });
  const plain = buildResultText(useAppStore.getState().archiveCurrentBattle()!);
  assert.match(plain, /25 分（主要 25・次要 0）/);
  assert.doesNotMatch(plain, /塗裝/);
  useAppStore.getState().setPaintedBonus('mine', true);
  assert.equal(useAppStore.getState().battleUndoStack.length, 0, '塗裝開關不佔用「回上一步」');
  const painted = buildResultText(useAppStore.getState().archiveCurrentBattle()!);
  assert.match(painted, /35 分（主要 25・次要 0・塗裝 10）/);
  assert.match(painted, /歐克.*勝$/m);
});

test('共用手機的熟手清單，提示訊息不蓋住切換玩家的按鈕', () => {
  const at = (dualViewMode?: string) =>
    getToastPlacement({ activeTab: 'battle', hudViewMode: 'classic', battle: { setupCompleted: true, dualViewMode } });
  assert.equal(at('single-phone'), 'header');
  assert.equal(at('own-phone'), 'below-header');
  // 對手部隊活卡是全螢幕，關閉鈕在右上角：提示要讓開
  const src = (f: string) => fs.readFileSync(new URL(`../src/components/${f}`, import.meta.url), 'utf8');
  assert.match(src('BattleHUD/OpponentUnitsDrawer.tsx'), /data-toast-below/);
  assert.match(src('common/GlobalToast.tsx'), /:has\(\[data-toast-below\]\)_&\]:top-auto/);
});

test('不知痛：只認「每點傷害都能擋」的能力，擋下的點數不會多扣', () => {
  assert.equal(getFeelNoPain({ abilities: [{ nameEn: 'Feel No Pain 5+' }] } as never), 5);
  assert.equal(getFeelNoPain({ abilities: [{ nameEn: 'Feel No Pain 4+ against mortal wounds' }] } as never), null);
  assert.equal(getFeelNoPain(undefined), null);
  assert.deepEqual(removeIgnoredWounds([1, 1, 1], 2), [0, 0, 1]);
  assert.deepEqual(removeIgnoredWounds([1], 0), [1]);
  const u = { ...newBattle().liveUnits[0], maxModels: 1, currentModels: 1, woundsPerModel: 5, currentModelWounds: 5, totalMaxWounds: 5 };
  assert.equal(applyAttackDamage(u, removeIgnoredWounds([1, 1, 1], 2)).woundsLost, 1);
});

test('戰鬥震懾：剛好剩一半也要測；合編單位合起來算；預備隊也要測（官方核心規則 01.02）', () => {
  const base = { ...newBattle().liveUnits[0], attachedToInstanceId: undefined, isBattleShocked: false, deploymentStatus: 'board' as const };
  const squad = (id: string, max: number, now: number, extra = {}) => ({ ...base, instanceId: id, maxModels: max, currentModels: now, woundsPerModel: 2, currentModelWounds: 2, ...extra });
  assert.equal(isAtOrBelowHalfStrength(squad('a', 10, 5), []), true, '10 剩 5 要測');
  assert.equal(isAtOrBelowHalfStrength(squad('a', 10, 6), []), false);
  assert.equal(isAtOrBelowHalfStrength(squad('t', 1, 1, { woundsPerModel: 12, currentModelWounds: 6 }), []), true, '12 血剩 6 要測');
  assert.equal(isAtOrBelowHalfStrength(squad('t', 1, 1, { woundsPerModel: 11, currentModelWounds: 6 }), []), false);
  // 官方例子：隊長 1 人帶 5 人，起始 6 人
  const guard = (now: number) => squad('g', 5, now, now === 0 ? { deploymentStatus: 'destroyed' } : {});
  const cap = squad('c', 1, 1, { attachedToInstanceId: 'g', woundsPerModel: 5, currentModelWounds: 5 });
  assert.deepEqual(getBattleShockTests([guard(3), cap]).map((u) => u.instanceId), [], '剩 4 人不用測');
  assert.deepEqual(getBattleShockTests([guard(2), cap]).map((u) => u.instanceId), ['g'], '剩 3 人要測，只列一次');
  assert.deepEqual(getBattleShockTests([guard(0), cap]).map((u) => u.instanceId), ['c'], '只剩滿血隊長也要測');
  assert.deepEqual(getBattleShockTests([squad('r', 10, 5, { deploymentStatus: 'strategic-reserves' })]).length, 1);
});

test('引導模式：自己移動、射擊、衝鋒時都能直接記自己掉的血，也能記對手快速介入進場', () => {
  const src = fs.readFileSync(new URL('../src/components/BattleHUD/GuidedBattleView.tsx', import.meta.url), 'utf8');
  const step = (name: string, next: string) => {
    const from = src.lastIndexOf(`if (activeStep === '${name}')`);
    return src.slice(from, src.indexOf(`if (activeStep === '${next}')`, from));
  };
  assert.match(step('movement', 'shooting'), /myWoundPanel\(false\)/);
  assert.match(step('movement', 'shooting'), /owner=\{side\.opponent\}/);
  assert.match(step('shooting', 'charge'), /myWoundPanel\(false\)/);
  assert.match(step('charge', 'fight'), /myWoundPanel\(false\)/);
  const defense = src.slice(src.indexOf('const renderDefensePhase'), src.indexOf('const renderPhaseContent'));
  assert.equal(defense.match(/myWoundPanel\(/g)?.length, 3, '對手的移動、射擊、衝鋒也都能記');
});

test('擲骰卡扣血：護衛隊全滅後，剩下的攻擊落到同隊領袖（官方核心規則 05.04.01）', () => {
  const base = useAppStore.getState().activeBattle?.liveUnits[0] ?? ({ deploymentStatus: 'board' } as never);
  const unit = (id: string, now: number, w: number, extra = {}) =>
    ({ ...(base as object), instanceId: id, nameZh: id, deploymentStatus: 'board', attachedToInstanceId: undefined, maxModels: 5, currentModels: now, woundsPerModel: w, currentModelWounds: w, totalMaxWounds: 5 * w, ...extra }) as never;
  const army = [unit('護衛', 1, 2), unit('領袖', 1, 5, { maxModels: 1, attachedToInstanceId: '護衛' }), unit('別隊', 5, 2)];
  const hit = applyAttacksToGroup(army, '護衛', [3, 2, 2]);
  assert.equal(hit.woundsLost, 6, '護衛 2 血（多的 1 點不算）＋領袖 4 血');
  assert.deepEqual(hit.spilledTo, ['領袖']);
  assert.equal(hit.units[1].currentModelWounds, 1);
  assert.equal(hit.units[2], army[2], '別隊不受影響');
  assert.equal(applyAttacksToGroup(army, '護衛', [2]).spilledTo.length, 0, '攻擊用完就不會打到領袖');

  const precise = applyAttacksToGroup(army, '領袖', [3, 3, 2]);
  assert.equal(precise.woundsLost, 7, '精準：領袖 5 血打完，剩下的攻擊打護衛 2 血');
  assert.deepEqual(precise.spilledTo, ['護衛']);

  const battle = { quickTargets: army } as unknown as ActiveBattleState;
  const after = applyAttacksToOpponentUnit(battle, '護衛', [3, 2, 2]);
  assert.equal(after.quickTargets?.[1].currentModelWounds, 1, '存進對局的結果和預覽一樣');
});

test('擲骰卡：上一次勾的「在一半射程內」不會留到下一次攻擊', () => {
  const src = fs.readFileSync(new URL('../src/components/BattleHUD/DiceStepCoachSheet.tsx', import.meta.url), 'utf8');
  const reset = src.slice(src.indexOf('setRollAgain(false);'), src.indexOf('}, [isOpen, mode, selectedUnitId]);'));
  assert.match(reset, /setWithinHalfRange\(false\)/);
  assert.match(reset, /setMoved3OrLess\(true\)/, '回到預設值');
});
