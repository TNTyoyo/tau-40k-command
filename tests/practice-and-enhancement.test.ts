import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map<string, string>();
const storage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
};
Object.assign(globalThis, { localStorage: storage, window: { localStorage: storage } });

const { useAppStore } = await import('../src/store/useAppStore.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');
const { createBattleFromRoster, getRelevantStratagems } = await import('../src/core/battle-engine.ts');
const { CORE_RULES } = await import('../src/core/builder-engine.ts');
const { withStratagemBlocks } = await import('../src/core/reaction-bar.ts');
const { getEnhancementView, enhancementLineZh } = await import('../src/core/enhancement-view.ts');
const { isDeployDone, markDeployDone } = await import('../src/core/guided-spot.ts');
const { FACTION_CATALOG } = await import('../src/core/faction-catalog.ts');

const store = () => useAppStore.getState();
const initial = useAppStore.getInitialState();
const reload = () => {
  const saved = JSON.parse(JSON.stringify(useAppStore.persist.getOptions().partialize!(store())));
  return useAppStore.persist.getOptions().merge!(saved, initial) as ReturnType<typeof store>;
};
const realBattle = (factionId: string) => {
  const c = getFactionConfig(factionId);
  return createBattleFromRoster(structuredClone(c.starter1000Roster!), c.baseline);
};

beforeEach(() => {
  mem.clear();
  useAppStore.setState(initial, true);
});

test('不能用的計謀，不管從哪裡按都不會扣 CP', () => {
  const rapid = CORE_RULES.coreStratagems.find((s) => s.id === 'core-rapid-ingress')!;
  useAppStore.setState({
    battle: { ...realBattle('dark-angels'), activeTurn: 'opponent', phase: 'movement', round: 1, myCp: 2 },
    battleUndoStack: [],
  });
  assert.deepEqual(store().castStratagem(rapid), { ok: false, error: '第 1 回合不能用' });
  assert.equal(store().battle!.myCp, 2);
  assert.equal(store().battleUndoStack.length, 0);

  useAppStore.setState((s) => ({ battle: { ...s.battle!, round: 2 } }));
  assert.equal(store().castStratagem(rapid).error, '你沒有預備隊');
  useAppStore.setState((s) => ({
    battle: {
      ...s.battle!,
      liveUnits: s.battle!.liveUnits.map((u, i) => (i === 0 ? { ...u, deploymentStatus: 'strategic-reserves' as const } : u)),
    },
  }));
  assert.equal(store().castStratagem(rapid).ok, true);
  assert.equal(store().castStratagem(rapid).error, '這個階段已經用過');
  assert.equal(store().battle!.myCp, 1);
});

test('計謀清單一個都不漏：能用的在前，不能用的寫原因', () => {
  const { baseline } = getFactionConfig('dark-angels');
  const b = { ...realBattle('dark-angels'), activeTurn: 'opponent' as const, phase: 'fight' as const, myCp: 1 };
  const all = getRelevantStratagems(b, baseline);
  const listed = withStratagemBlocks(b, baseline, all);
  assert.ok(all.length > 4);
  assert.deepEqual(new Set(listed.map((o) => o.strat.id)), new Set(all.map((s) => s.id)));
  const firstBlocked = listed.findIndex((o) => o.blockedZh);
  assert.ok(firstBlocked > 0 && listed.slice(firstBlocked).every((o) => o.blockedZh));
  assert.match(listed.find((o) => o.strat.id === 'core-counter-offensive')!.blockedZh!, /CP 不足，需要 2/);
});

test('練習局切到別的陣營再切回來，同一場還在，中途重開也一樣', () => {
  store().startPracticeFromPreset('space-marines', 'leagues-of-votann');
  store().setPhaseDirect('movement');
  const game = store().battle!;
  store().setActiveFactionId('blood-angels');
  assert.equal(store().battle, null);
  useAppStore.setState(reload());
  store().setActiveFactionId('space-marines');
  assert.equal(store().battle!.id, game.id);
  assert.equal(store().battle!.phase, 'movement');
  assert.equal(store().battle!.players!.B.factionId, 'leagues-of-votann');
  assert.equal(store().battle!.isPracticePresetBattle, true);
  assert.deepEqual(store().parkedPractice, {});
});

test('留著的練習局不會蓋掉正式對戰，也不會越存越多', () => {
  const real = { ...realBattle('space-marines'), setupCompleted: true };
  useAppStore.setState({ activeFactionId: 'space-marines', battle: real, battlesByFaction: { 'space-marines': real } });
  store().startPracticeFromPreset('space-marines');
  store().setActiveFactionId('tau');
  store().setActiveFactionId('space-marines');
  assert.equal(store().battle!.isPracticePresetBattle, true);
  store().exitPracticeBattle();
  assert.equal(store().battle!.id, real.id);

  for (const { id } of FACTION_CATALOG.slice(0, 9)) store().startPracticeFromPreset(id);
  assert.ok(Object.keys(store().parkedPractice).length <= 4);
});

test('練習中匯入別的陣營軍表，練習局不會被當成正式對戰存起來', () => {
  store().startPracticeFromPreset('space-marines');
  const id = store().battle!.id;
  store().setRoster(structuredClone(getFactionConfig('tau').starter1000Roster!));
  assert.ok(!store().battlesByFaction['space-marines']);
  store().setActiveFactionId('space-marines');
  assert.equal(store().battle!.id, id);
});

test('舊存檔沒有留著的練習局，照樣能開；壞掉的那一場略過', () => {
  const merge = useAppStore.persist.getOptions().merge!;
  assert.deepEqual((merge({}, initial) as typeof initial).parkedPractice, {});
  const st = merge({ parkedPractice: { tau: { battle: 'x' }, orks: null } }, initial) as typeof initial;
  assert.deepEqual(st.parkedPractice, {});
});

test('做完部署就記住，換對戰互不影響', () => {
  markDeployDone('a', true);
  assert.equal(isDeployDone('a'), true);
  assert.equal(isDeployDone('b'), false);
  markDeployDone('a', false);
  assert.equal(isDeployDone('a'), false);
});

test('部隊卡：選了強化寫名稱和效果，能選卻沒選也講明，其他部隊不提', () => {
  const { baseline } = getFactionConfig('tau');
  const unit = (id: string) => baseline.units.find((u) => u.id === id);
  const chosen = getEnhancementView(baseline, unit('tau-coldstar'), 'enh-exemplar-kauyon')!;
  assert.ok(chosen.chosen && chosen.textZh.length > 10 && chosen.points > 0);
  assert.match(enhancementLineZh(chosen), /^強化：.+/);
  assert.equal(enhancementLineZh(getEnhancementView(baseline, unit('tau-coldstar'), undefined)!), '強化：沒有選');
  assert.equal(getEnhancementView(baseline, unit('tau-devilfish'), undefined), null);
});

test('開打後每個陣營範本裡的強化，部隊卡都查得到內容', () => {
  for (const { id } of FACTION_CATALOG) {
    const cfg = getFactionConfig(id);
    for (const u of realBattle(id).liveUnits.filter((x) => x.enhancementId)) {
      const v = getEnhancementView(cfg.baseline, cfg.baseline.units.find((d) => d.id === u.unitId), u.enhancementId);
      assert.ok(v?.chosen && v.textZh, `${id}：${u.nameZh}`);
    }
  }
});
