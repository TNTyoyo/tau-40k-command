import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const mem = new Map<string, string>();
let blocked = false;
const guard = () => {
  if (blocked) throw new Error('storage blocked');
};
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => (guard(), mem.get(k) ?? null),
  setItem: (k: string, v: string) => (guard(), void mem.set(k, v)),
  removeItem: (k: string) => (guard(), void mem.delete(k)),
};

const { createBattleFromRoster } = await import('../src/core/battle-engine.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');
const trend = await import('../src/core/match-trend.ts');
const { useAppStore } = await import('../src/store/useAppStore.ts');

const tau = getFactionConfig('tau');
const store = () => useAppStore.getState();
const newBattle = () => {
  const b = createBattleFromRoster(structuredClone(tau.starter1000Roster!), tau.baseline);
  useAppStore.setState({ battle: { ...b, setupCompleted: true }, activeFactionId: 'tau' });
};
const entry = (id: string, over = {}) => ({
  id,
  playedAt: '2026-01-01T00:00:00.000Z',
  myFactionId: 'tau',
  myFactionZh: '鈦帝國',
  oppName: '獸人',
  myPrimary: 20,
  mySecondary: 10,
  myTotal: 40,
  oppTotal: 30,
  result: 'win' as const,
  ...over,
});

beforeEach(() => {
  blocked = false;
  mem.clear();
  useAppStore.setState({ matchHistory: [], battle: null, battleUndoStack: [] });
});

test('結算寫入一筆極簡摘要，同一場再結算只更新', () => {
  newBattle();
  store().updateRoundScore(1, 'myPrimary', 12);
  store().archiveCurrentBattle();
  const [e, ...rest] = trend.readMatchTrend();
  assert.equal(rest.length, 0);
  assert.deepEqual(Object.keys(e).sort(), Object.keys(entry('x')).sort());
  assert.deepEqual([e.myFactionId, e.myPrimary, e.mySecondary, e.result], ['tau', 12, 0, 'win']);
  assert.equal(e.myTotal, store().matchHistory[0].myTotalVp);
  store().archiveCurrentBattle();
  assert.equal(trend.readMatchTrend().length, 1);
});

test('最多 10 場，最舊的先掉', () => {
  for (let i = 1; i <= 12; i++) trend.recordMatchTrend(entry(`g${i}`));
  assert.deepEqual(trend.readMatchTrend().map((e) => e.id), [12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((n) => `g${n}`));
  trend.clearMatchTrend();
  assert.deepEqual(trend.readMatchTrend(), []);
});

test('勝率與平均；沒有對局時是 0', () => {
  assert.deepEqual(trend.summarizeMatchTrend([]), { games: 0, wins: 0, winRatePct: 0, avgPrimary: 0, avgSecondary: 0 });
  const s = trend.summarizeMatchTrend([
    entry('a'),
    entry('b', { myPrimary: 25, mySecondary: 5, result: 'loss' }),
    entry('c', { myPrimary: 25, mySecondary: 5, result: 'draw' }),
  ]);
  assert.deepEqual(s, { games: 3, wins: 1, winRatePct: 33, avgPrimary: 23.3, avgSecondary: 6.7 });
});

test('資料壞掉或儲存被擋時不影響結算', () => {
  mem.set(trend.MATCH_TREND_KEY, '{壞掉');
  assert.deepEqual(trend.readMatchTrend(), []);
  mem.set(trend.MATCH_TREND_KEY, JSON.stringify([{ id: 1 }, entry('ok'), null]));
  assert.deepEqual(trend.readMatchTrend().map((e) => e.id), ['ok']);
  blocked = true;
  assert.deepEqual(trend.readMatchTrend(), []);
  assert.doesNotThrow(() => trend.recordMatchTrend(entry('z')));
  assert.doesNotThrow(() => trend.clearMatchTrend());
  assert.equal(trend.isAdvancedHintDismissed(), true);
});

test('進階提示：示範戰報不算場次，關閉後不再出現', () => {
  store().addSampleReport();
  assert.equal(trend.countSettledBattles(store().matchHistory), 0);
  for (let i = 0; i < 3; i++) {
    newBattle();
    useAppStore.setState({ battle: { ...store().battle!, id: `real-${i}` } });
    store().archiveCurrentBattle();
  }
  assert.equal(trend.countSettledBattles(store().matchHistory), 3);
  assert.equal(trend.isAdvancedHintDismissed(), false);
  trend.dismissAdvancedHint();
  assert.equal(trend.isAdvancedHintDismissed(), true);
});

test('切換完整進階會附說明；已在該模式時不動作', () => {
  useAppStore.setState({ noviceMode: true, toast: null });
  store().switchUiMode(false);
  assert.equal(store().noviceMode, false);
  assert.match(store().toast!.message, /完整進階/);
  useAppStore.setState({ toast: null });
  store().switchUiMode(false);
  assert.equal(store().toast, null);
});
