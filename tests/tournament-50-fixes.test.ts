import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { attachOpponentRosterToBattle, createBattleFromRoster, switchBattleViewingPlayer } from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { decodeGuidedSpot, encodeGuidedSpot } from '../src/core/guided-spot.ts';
import { getReadyRoster } from '../src/core/ready-rosters.ts';
import { scrollDeltaToShow } from '../src/core/scroll-to-show.ts';
import { getActingGroups, describeWaitingZh } from '../src/core/unit-groups.ts';
import { getUndoneMessage } from '../src/core/undo-label.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ActiveBattleState, LiveUnitState } from '../src/types/schema.ts';

const marines = getFactionConfig('space-marines');
const orks = getFactionConfig('orks');

function sharedBattle(patch: Partial<ActiveBattleState> = {}): ActiveBattleState {
  const mine = getReadyRoster(marines, '1000');
  const b = attachOpponentRosterToBattle(createBattleFromRoster(mine, marines.baseline), getReadyRoster(orks, '1000'), mine);
  return { ...b, round: 2, dualViewMode: 'single-phone', viewingPlayer: 'A', activeTurn: 'mine', ...patch };
}

const unit = (id: string, extra: Partial<LiveUnitState> = {}) =>
  ({ instanceId: id, nameZh: id, deploymentStatus: 'board', currentModels: 1, hasShot: false, ...extra }) as LiveUnitState;

const source = (name: string) => readFileSync(new URL(`../src/components/BattleHUD/${name}`, import.meta.url), 'utf8');

test('共用一支手機：切換視角不會把近戰小步或計分頁重設', () => {
  const view = source('GuidedBattleView.tsx');
  const handler = view.slice(view.indexOf('data-testid={`guided-switch-player-${slotId}`}')).split('</button>')[0];
  assert.match(handler, /switchViewingPlayer\(slotId\)/);
  assert.doesNotMatch(handler, /setFightSubStep|setInScoringStep/);
});

test('切換視角後，近戰小步存的是新視角，重新整理仍回到同一小步', () => {
  const b = switchBattleViewingPlayer(sharedBattle({ phase: 'fight' }), 'B');
  assert.equal(b.phase, 'fight');
  assert.deepEqual(decodeGuidedSpot(b, encodeGuidedSpot(b, { scoring: false, fight: 1 })), { scoring: false, fight: 1 });
});

test('合隊在射擊和近戰清單是一列，隊數和打勾按合隊算', () => {
  const squad = unit('小隊');
  const captain = unit('連長', { attachedToInstanceId: '小隊' });
  const tank = unit('戰車');
  const groups = getActingGroups([squad, captain, tank], [squad, captain, tank], 'hasShot');
  assert.deepEqual(groups.map((g) => [g.nameZh, g.status]), [['小隊＋連長', 'todo'], ['戰車', 'todo']]);
  const done = [{ ...squad, hasShot: true }, { ...captain, hasShot: true }, tank];
  assert.deepEqual(getActingGroups(done, done, 'hasShot').map((g) => g.status), ['done', 'todo']);
});

test('合隊只打了一部分，寫清楚還剩誰', () => {
  const squad = unit('小隊', { hasShot: true });
  const captain = unit('連長', { attachedToInstanceId: '小隊' });
  const [g] = getActingGroups([squad, captain], [squad, captain], 'hasShot');
  assert.equal(g.status, 'partial');
  assert.deepEqual(g.waiting.map((u) => u.nameZh), ['連長']);
  assert.equal(describeWaitingZh(g), '連長：還沒打');
  const left = (u: LiveUnitState) => (u.nameZh === '小隊' ? 2 : 0);
  const [half] = getActingGroups([squad, captain], [squad, captain], 'hasShot', left);
  assert.equal(describeWaitingZh(half, left), '小隊：還有 2 把武器沒打；連長：還沒打');
  const [solo] = getActingGroups([squad], [squad], 'hasShot', left);
  assert.equal(describeWaitingZh(solo, left), '還有 2 把武器沒打');
});

test('沒有槍的角色不會讓合隊永遠打不完；主隊陣亡後角色自己一列', () => {
  const squad = unit('小隊', { hasShot: true });
  const priest = unit('牧師', { attachedToInstanceId: '小隊' });
  const [g] = getActingGroups([squad, priest], [squad], 'hasShot');
  assert.deepEqual([g.nameZh, g.status], ['小隊＋牧師', 'done']);
  const dead = { ...squad, currentModels: 0, deploymentStatus: 'destroyed' } as LiveUnitState;
  assert.deepEqual(getActingGroups([dead, priest], [priest], 'hasShot').map((x) => x.nameZh), ['牧師']);
});

test('整組一起打勾只佔一步復原，復原訊息也算一隊', () => {
  const b = sharedBattle({ phase: 'shooting' });
  const captain = b.liveUnits.find((u) => b.liveUnits.some((x) => x.instanceId === u.attachedToInstanceId));
  assert.ok(captain, '範本軍表要有合隊');
  useAppStore.setState({ battle: b, battleUndoStack: [] });
  const s = () => useAppStore.getState();
  s().asOneStep(() => {
    for (const id of [captain.attachedToInstanceId!, captain.instanceId]) s().updateLiveUnit(id, { hasShot: true });
  });
  const shot = s().battle!;
  assert.equal(shot.liveUnits.filter((u) => u.hasShot).length, 2);
  assert.equal(s().battleUndoStack.length, 1);
  s().undoBattleStep();
  assert.equal(s().battle!.liveUnits.some((u) => u.hasShot), false);
  const msg = getUndoneMessage(shot, b);
  assert.match(msg, /＋/);
  assert.doesNotMatch(msg, /等 2 隊/);
});

test('抽完次要任務：先列完兩張的得分條件，再寫細節，並說在哪記分', () => {
  const src = source('SecondaryHand.tsx');
  assert.ok(src.indexOf('data-testid="secondary-terms"') < src.indexOf('data-testid="secondary-todo"'));
  assert.match(src, /回合結束的「計分」步驟再記/);
});

test('抽完任務後只捲剛好夠的距離，太高就停在開頭', () => {
  assert.equal(scrollDeltaToShow({ top: 430, bottom: 680, viewTop: 56, viewBottom: 696 }), 0);
  assert.equal(scrollDeltaToShow({ top: 580, bottom: 930, viewTop: 56, viewBottom: 696 }), 242);
  assert.equal(scrollDeltaToShow({ top: 200, bottom: 700, viewTop: 56, viewBottom: 300 }), 136);
});

test('扣血清單、動作次數和計分列放不下時換行，名稱留得住寬度', () => {
  for (const name of ['UnitWoundPanel.tsx', 'ActionTally.tsx', 'GuidedBattleView.tsx']) {
    assert.match(source(name), /flex flex-wrap items-center justify-end gap-x-2/, name);
    assert.match(source(name), /flex-1 min-w-\[6\.5rem\]/, name);
  }
});
