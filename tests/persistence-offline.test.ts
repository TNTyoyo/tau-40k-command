import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: globalThis.localStorage, matchMedia: () => ({ matches: true }) },
});
const { useAppStore } = await import('../src/store/useAppStore.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');

async function reload() {
  const saved = mem.get('tau-tactical-command-store-v4')!;
  useAppStore.setState({ battle: null, activeTab: 'builder' });
  mem.set('tau-tactical-command-store-v4', saved);
  await useAppStore.persist.rehydrate();
  return useAppStore.getState();
}

test('練習對戰重新整理後接續，且不寫進正式對局', async () => {
  useAppStore.getState().startPracticeFromPreset('tau');
  useAppStore.getState().advancePhase();
  useAppStore.getState().adjustCp('mine', 3, '測試');
  const s = await reload();
  assert.equal(s.battle?.isPracticePresetBattle, true);
  assert.equal(s.battle?.phase, 'movement');
  assert.equal(s.battle?.myCp, 3);
  assert.equal(s.activeTab, 'battle');
  assert.equal(s.battlesByFaction.tau, undefined);
  useAppStore.getState().exitPracticeBattle();
  const after = await reload();
  assert.equal(after.battle, null);
  assert.equal(after.activeTab, 'builder');
});

test('打完或已存戰報的對局，重新開啟時不會強制跳回實戰頁', async () => {
  useAppStore.getState().startPracticeFromPreset('tau');
  useAppStore.getState().archiveCurrentBattle();
  useAppStore.getState().archiveCurrentBattle();
  const s = await reload();
  assert.equal(s.activeTab, 'builder');
  assert.ok(s.battle?.archivedAt);
  assert.equal(s.matchHistory.length, 1, '同一局重複存檔只更新同一份戰報');
});

test('Service Worker 安裝時就快取首頁引用的 JS 與 CSS', () => {
  const sw = fs.readFileSync('public/sw.js', 'utf8');
  assert.match(sw, /'install'[\s\S]*cacheAppShell\(index\)/);
  assert.ok(sw.indexOf('cache.add(href)') < sw.indexOf("cache.put('./index.html'"));
});

test('舊版自動塞入的軍表會清成空的，玩家自己載入或正在對戰的保留', async () => {
  const auto = structuredClone(getFactionConfig('tau').starter1000Roster!);
  const start = (roster: typeof auto) =>
    useAppStore.setState({
      activeFactionId: 'tau',
      roster,
      rostersByFaction: {},
      battle: null,
      battlesByFaction: {},
    });
  start(auto);
  assert.equal((await reload()).roster.units.length, 0);

  start({ ...auto, updatedAt: new Date().toISOString() });
  assert.equal((await reload()).roster.units.length, auto.units.length);

  start(auto);
  useAppStore.getState().startQuickBattle();
  assert.equal((await reload()).roster.units.length, auto.units.length);
});

test('存檔只帶最近 3 步復原紀錄，提示不寫進存檔', () => {
  const store = useAppStore.getState();
  store.startPracticeFromPreset('tau');
  store.adjustCp('mine', 1, 'x');
  assert.equal(useAppStore.getState().battleUndoStack.length, 1);
  for (let i = 0; i < 6; i++) store.adjustCp('mine', 1, 'x');
  const saved = useAppStore.persist.getOptions().partialize!(useAppStore.getState()) as {
    savedUndo: unknown[];
  };
  assert.deepEqual(Object.keys(saved).filter((k) => /undo|toast/i.test(k)), ['savedUndo']);
  assert.equal(saved.savedUndo.length, 3);
  store.exitPracticeBattle();
});
