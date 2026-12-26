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
const KEY = 'tau-tactical-command-store-v4';
const { useAppStore } = await import('../src/store/useAppStore.ts');
const { getFactionConfig } = await import('../src/core/faction-registry.ts');
const { calculateScoreTotals, switchBattleViewingPlayer } = await import('../src/core/battle-engine.ts');
const { describeDpUsage } = await import('../src/core/builder-engine.ts');
const { createSampleDebriefReport, generatePostMatchDebrief } = await import('../src/core/debrief-engine.ts');
const { summarizeReport } = await import('../src/core/report-summary.ts');
const { getSaveLabels } = await import('../src/core/save-labels.ts');
const { getSideLabels } = await import('../src/core/side-labels.ts');
const { describeUndoableChange } = await import('../src/core/undo-label.ts');

const store = () => useAppStore.getState();
const read = (p: string) => fs.readFileSync(p, 'utf8');

function startGame(mode: 'own-phone' | 'single-phone' = 'own-phone') {
  store().startPracticeFromPreset('tau', 'space-marines');
  // A normal game with the full rules, not the simplified practice game
  useAppStore.setState((s) => ({
    battle: { ...s.battle!, isPracticePresetBattle: false, simplifiedGame: false, dualViewMode: mode },
    battleUndoStack: [],
    matchHistory: [],
  }));
}

async function reload(edit?: (state: Record<string, unknown>) => void) {
  const saved = JSON.parse(mem.get(KEY)!);
  edit?.(saved.state);
  useAppStore.setState({ battle: null, battleUndoStack: [], activeTab: 'builder', glossarySearchQuery: '' });
  mem.set(KEY, JSON.stringify(saved));
  await useAppStore.persist.rehydrate();
  return store();
}

test('重新整理後還能復原剛記的分數，也能直接改前面回合的分數', async () => {
  startGame();
  store().updateRoundScore(1, 'mySecondary', 5);
  store().updateRoundScore(1, 'mySecondary', 10);
  await reload();
  assert.equal(calculateScoreTotals(store().battle!).mySecondary, 10);
  assert.equal(store().battleUndoStack.length, 2);
  store().undoLastAction();
  assert.equal(calculateScoreTotals(store().battle!).mySecondary, 5);

  const guided = read('src/components/BattleHUD/GuidedBattleView.tsx');
  assert.match(guided, /data-testid="guided-edit-score"/);
  assert.match(read('src/components/BattleHUD/ScoreEditSheet.tsx'), /r\.round <= battle\.round/);
});

test('0.9 以前的存檔沒有復原紀錄也讀得進來；別場的紀錄不會混進來', async () => {
  startGame();
  store().updateRoundScore(1, 'mySecondary', 5);
  const old = await reload((s) => {
    for (const k of ['savedUndo', 'glossarySearchQuery', 'glossaryFactionId', 'lastTab']) delete s[k];
  });
  assert.equal(calculateScoreTotals(old.battle!).mySecondary, 5);
  assert.deepEqual(old.battleUndoStack, []);
  assert.equal(old.activeTab, 'battle');
  assert.equal(old.glossarySearchQuery, '');

  store().updateRoundScore(1, 'mySecondary', 6);
  const mixed = await reload((s) => {
    (s.savedUndo as { id: string }[])[0].id = 'battle-of-another-day';
  });
  assert.deepEqual(mixed.battleUndoStack, []);
});

test('詞典重新整理後保留分頁和搜尋文字；離開詞典就不保留', async () => {
  store().setGlossarySearchQuery('掩體');
  store().setActiveTab('glossary');
  const kept = await reload();
  assert.equal(kept.activeTab, 'glossary');
  assert.equal(kept.glossarySearchQuery, '掩體');
  store().setActiveTab('builder');
  assert.equal((await reload()).glossarySearchQuery, '');
});

test('共用一支手機時，兩邊都用陣營名稱稱呼；各自手機維持我方／對手', () => {
  startGame('single-phone');
  const b = store().battle!;
  assert.deepEqual(getSideLabels(b), { mine: '鈦帝國', opponent: '星際戰士' });
  assert.deepEqual(getSideLabels(switchBattleViewingPlayer(b, 'B')), { mine: '星際戰士', opponent: '鈦帝國' });
  assert.deepEqual(getSideLabels({ ...b, dualViewMode: 'own-phone' }), { mine: '我方', opponent: '對手' });

  const mirror = structuredClone(b);
  mirror.players!.B.factionNameZh = '鈦帝國';
  assert.deepEqual(getSideLabels(mirror), { mine: '鈦帝國 A', opponent: '鈦帝國 B' });

  const guided = read('src/components/BattleHUD/GuidedBattleView.tsx');
  assert.doesNotMatch(guided, /'我方回合'|'對手回合'|換對手回合|換我方回合/);
});

test('共用手機存的戰報，事件記在正確的那一方', () => {
  startGame('single-phone');
  store().handoffDualTurn();
  store().handoffDualTurn();
  const messages = store().battle!.logs.map((l) => l.message);
  assert.ok(messages.includes('進入第 1 回合 — 星際戰士回合'), messages.join('\n'));
  assert.ok(messages.includes('進入第 2 回合 — 鈦帝國回合'), messages.join('\n'));
  const rec = store().archiveCurrentBattle()!;
  assert.ok(rec.keyLogs.includes('[R2] 進入第 2 回合 — 鈦帝國回合'));
  assert.equal(rec.keyLogs.some((l) => /我方回合|對手回合/.test(l)), false);
});

test('簡化模式還沒教 CP，就不會跳出 CP 的提示', () => {
  startGame();
  const before = store().battle!;
  const after = { ...before, myCp: before.myCp + 1, oppCp: before.oppCp + 1 };
  assert.equal(describeUndoableChange(before, after), `我方 CP ${before.myCp} → ${after.myCp}`);
  const simple = { simplifiedGame: true, teachingStages: undefined };
  assert.equal(describeUndoableChange({ ...before, ...simple }, { ...after, ...simple }), null);
});

test('還沒打完就存的戰報，不拿沒打的回合當缺點', () => {
  startGame();
  store().adjustCp('mine', 5, '測試');
  const r1 = store().archiveCurrentBattle()!;
  assert.equal(r1.completedRounds, 0);
  assert.deepEqual(generatePostMatchDebrief(r1).map((a) => a.id), ['unfinished-game']);

  store().handoffDualTurn();
  store().handoffDualTurn();
  const r2 = store().archiveCurrentBattle()!;
  assert.equal(r2.completedRounds, 1);
  const ids = generatePostMatchDebrief(r2).map((a) => a.id);
  assert.ok(ids.includes('unfinished-game'));
  assert.ok(ids.includes('cp-zero-r1'));
  assert.equal(ids.includes('cp-zero-r2'), false);
  assert.equal(ids.includes('cp-hoard'), false);

  // Rules that were never switched on are not a mistake either
  const taught = { cp: false, armyRules: false, secondaries: false };
  const simple = generatePostMatchDebrief({ ...r2, completedRounds: 5, stagesInPlay: taught });
  assert.equal(simple.some((a) => a.category === 'cp' || a.category === 'ftgg'), false);
  // Reports saved before 0.9 keep their old advice
  const { completedRounds: _c, stagesInPlay: _s, ...legacy } = r2;
  assert.ok(generatePostMatchDebrief(legacy).some((a) => a.id === 'cp-hoard'));
});

test('扣血面板看得到護甲和無敵豁免，含裝備給的', () => {
  startGame();
  const { A, B } = store().battle!.players!;
  for (const slot of [A, B]) {
    const labels = getSaveLabels(slot.liveUnits, slot.rosterSnapshot, slot.factionId);
    const sheets = getFactionConfig(slot.factionId).baseline.units;
    for (const u of slot.liveUnits) {
      const ds = sheets.find((d) => d.id === u.unitId)!;
      assert.ok(labels[u.instanceId].startsWith(`護甲 ${ds.stats.sv}`), labels[u.instanceId]);
      if (ds.stats.invuln) assert.match(labels[u.instanceId], /無敵 \d\+/);
    }
  }
});

test('小型對戰單選 3 DP 分遣隊時說明原因，不寫成像超標的 3/2', () => {
  assert.match(describeDpUsage('incursion', [{ dpCost: 3 }], 2), /^3 DP（.*可以單選/);
  assert.equal(describeDpUsage('incursion', [{ dpCost: 2 }, { dpCost: 1 }], 2), '3/2 DP');
  assert.equal(describeDpUsage('strike-force', [{ dpCost: 3 }], 3), '3/3 DP');
});

test('詞典：接戰範圍有自己的詞條，衝鋒例子用 2" 並說明兩顆相加', () => {
  const entries = JSON.parse(read('src/data/glossary.json')) as { id: string; terms: string[]; [k: string]: unknown }[];
  const list = Array.isArray(entries) ? entries : (entries as { entries: typeof entries }).entries;
  const byId = (id: string) => list.find((e) => e.id === id)!;
  assert.deepEqual(byId('engagement-range').terms, ['接戰範圍', '交戰範圍', 'Engagement Range']);
  assert.match(String(byId('charge').plainZh), /加起來/);
  assert.doesNotMatch(String(byId('charge').tableExampleZh), /1" 內/);
  assert.doesNotMatch(JSON.stringify(byId('ae-battle-focus')), /本輪|本回合|v1\.7 更新：/);
});

test('安裝到 iPhone 主畫面後，固定在上方的列都避開瀏海', () => {
  assert.match(read('src/App.tsx'), /<header className="gd-header sticky top-0 z-40 pt-\[var\(--safe-top\)\]/);
  assert.match(read('src/components/Builder/BuilderPage.tsx'), /top-\[calc\(3\.5rem\+var\(--safe-top\)\)\]/);
  for (const f of [
    'Onboarding/OnboardingGate.tsx',
    'BattleHUD/DiceStepCoachSheet.tsx',
    'BattleHUD/OpponentUnitsDrawer.tsx',
    'BattleHUD/MissionMapModal.tsx',
    'common/FactionPickerModal.tsx',
  ]) {
    assert.match(read(`src/components/${f}`), /var\(--safe-top\)/, f);
  }
});

test('擲骰卡：輸入顆數排在補充說明前面，武器都打完就不再請人擲', () => {
  const src = read('src/components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.ok(src.indexOf('{renderActualCounter()}') < src.indexOf('{/* Step Reminders */}'));
  assert.match(src, /const currentStep = needsTarget \|\| unitDone \? undefined/);
  assert.match(src, /還有 \$\{left\} 把沒打/);
});

test('頁尾的網站版本取自 package.json，package-lock 一致', () => {
  const { version } = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.match(read('src/App.tsx'), /import \{ version as siteVersion \} from '\.\.\/package\.json'/);
  assert.match(read('src/components/common/LegalFooterBar.tsx'), /網站版本：\{siteVersion\}/);
});

test('兵種徽記：飛行器和工事優先於載具，29 個陣營每張單位表都有圖案', async () => {
  const { getUnitSigilId } = await import('../src/core/unit-sigil.ts');
  const { FACTION_CATALOG } = await import('../src/core/faction-catalog.ts');
  assert.equal(getUnitSigilId(['Vehicle', 'Aircraft', 'Fly']), 'aircraft');
  assert.equal(getUnitSigilId(['Infantry', 'Character']), 'infantry');
  assert.equal(getUnitSigilId(['Beasts']), 'beast');
  const art = read('src/components/common/GrimArt.tsx');
  for (const { id } of FACTION_CATALOG) {
    for (const u of getFactionConfig(id).baseline.units) {
      assert.ok(art.includes(`\n  ${getUnitSigilId(u.keywords)}: `), `${id} ${u.nameEn}`);
    }
  }
});

test('戰報的勝負用中文，亮色主題的金色與青色按鈕不再配黑字', () => {
  const report = read('src/components/Report/ReportPage.tsx');
  const sample = createSampleDebriefReport();
  for (const [result, zh] of [['WIN', '勝利'], ['LOSS', '敗北'], ['DRAW', '平手']] as const) {
    assert.equal(summarizeReport({ ...sample, result }).verdictZh, zh);
  }
  assert.match(report, /\{summary\.verdictZh\}/);
  assert.doesNotMatch(report, /VICTORY|DEFEAT/);
  assert.doesNotMatch(report, /bg-\[var\(--accent-(gold|cyan)\)\] text-black/);
});
