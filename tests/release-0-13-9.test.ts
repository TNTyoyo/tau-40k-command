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
const { getUndoneMessage, getUndoneViewMessage } = await import('../src/core/undo-label.ts');

const store = () => useAppStore.getState();
const battle = () => store().battle!;
const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('src/index.css');
const demoCss = read('src/styles/grimdark.css');

/** 做一件事再按復原，回傳提示寫了什麼 */
function undoneAfter(run: () => void): string {
  const before = structuredClone(battle());
  run();
  store().undoLastAction();
  assert.deepEqual(battle(), before, '復原後要和操作前一樣');
  return store().toast!.message;
}

// 一支手機輪流用：提示寫陣營名；各用各的手機寫「我方／對手」（沿用 getSideLabels）
const sharePhone = () => useAppStore.setState({ battle: { ...battle(), dualViewMode: 'single-phone' } });
test.beforeEach(() => {
  store().startPracticeFromPreset('tau', 'space-marines');
  sharePhone();
});

// 0.13.12 起，數字寫退回之後是多少：寫「扣 1 血」「0 → 5」有人看反
test('復原的提示寫出復原了哪一隊、回到多少血', () => {
  const mine = battle().liveUnits[0];
  const foe = battle().players!.B.liveUnits[0];
  const back = (u: typeof foe) => (u.maxModels === 1 ? `回到剩 ${u.currentModelWounds} 血` : `回到剩 ${u.currentModels} 個模型`);
  assert.equal(undoneAfter(() => store().adjustUnitWounds(mine.instanceId, -2)), `已復原：鈦帝國「${mine.nameZh}」回到剩 ${mine.currentModelWounds} 血`);
  assert.equal(undoneAfter(() => store().adjustOpponentUnitWounds(foe.instanceId, -1)), `已復原：星際戰士「${foe.nameZh}」${back(foe)}`);
  useAppStore.setState({ battle: { ...battle(), dualViewMode: 'own-phone' } });
  assert.equal(undoneAfter(() => store().adjustOpponentUnitWounds(foe.instanceId, -1)), `已復原：對手「${foe.nameZh}」${back(foe)}`);
});

test('復原的提示也說得出標記、回合分數和換階段', () => {
  const mine = battle().liveUnits[0];
  assert.equal(undoneAfter(() => store().updateLiveUnit(mine.instanceId, { hasShot: true })), `已復原：鈦帝國「${mine.nameZh}」標記「已射擊」`);
  assert.equal(undoneAfter(() => store().updateRoundScore(1, 'myPrimary', 5)), '已復原：第 1 輪鈦帝國主要分回到 0');
  assert.equal(undoneAfter(() => store().setPhaseDirect('charge')), '已復原：切到衝鋒階段');
});

test('多隊一起掉血、陣亡也寫得出來', () => {
  const now = structuredClone(battle());
  now.liveUnits[0].currentModels = 0;
  assert.match(getUndoneMessage(battle(), now), /^已復原：鈦帝國「.+」回到剩 \d+ 血$/);
  now.liveUnits[1].currentModels = 0;
  assert.match(getUndoneMessage(battle(), now), /^已復原：鈦帝國 2 隊的血量$/);
});

test('說不出是什麼時，用原本的句子', () => {
  const now = { ...structuredClone(battle()), id: 'other' };
  assert.equal(getUndoneMessage(battle(), now), '已復原上一步操作');
});

test('簡化模式看不到指揮點，復原時也不提指揮點', () => {
  const now = structuredClone({ ...battle(), simplifiedGame: true });
  const back = structuredClone(now);
  now.myCp += 1;
  assert.doesNotMatch(getUndoneMessage(back, now), /CP|指揮點/);
});

test('舊存檔的復原紀錄少了後來才有的欄位，按復原仍正常', () => {
  const old = structuredClone(battle());
  const bare = old as unknown as Record<string, unknown>;
  for (const k of ['players', 'viewingPlayer', 'secondaryDeckState', 'activeSecondaries', 'dualViewMode', 'teachingStages']) delete bare[k];
  old.liveUnits.forEach((u) => {
    const unit = u as unknown as Record<string, unknown>;
    for (const k of ['hasCharged', 'chargeFailed', 'hasPerformedAction']) delete unit[k];
  });
  const now = structuredClone(old);
  now.liveUnits[0].hasCharged = false;
  assert.equal(getUndoneMessage(old, now), '已復原上一步操作');
  now.liveUnits[0].hasMoved = true;
  assert.match(getUndoneMessage(old, now), /標記「已移動」$/);
});

test('引導畫面自己換的步驟，復原時說出是哪一步', () => {
  const at = (p: object) => ({ deploy: false, scoring: false, fight: 0 as const, ...p });
  assert.equal(getUndoneViewMessage(at({}), at({ fight: 1 })), '已復原：換到近戰第 2 步「交替作戰」');
  assert.equal(getUndoneViewMessage(at({ fight: 2 }), at({ fight: 2, scoring: true })), '已復原：換到計分頁');
  assert.equal(getUndoneViewMessage(at({ deploy: true }), at({})), '已復原：部署完成');
  assert.equal(getUndoneViewMessage(at({}), at({ deploy: true })), '已復原：回到部署');
  assert.doesNotMatch(read('src/components/BattleHUD/GuidedBattleView.tsx'), /已復原上一步操作/);
});

test('「來源」連結和詞典分類按鈕至少 40px 高', () => {
  assert.match(read('src/components/Builder/ReferenceListsSection.tsx'), /data-testid="reference-source"\s+className="[^"]*min-h-\[40px\]/);
  assert.match(read('src/components/Glossary/GlossaryPage.tsx'), /glossary-cat-\$\{id\}`\}\s+onClick=\{[^\n]+\}\s+className=\{`min-h-\[40px\]/);
});

test('句子裡的詞條：上下擴大可按範圍，但自己的字永遠在最上層', () => {
  assert.match(css, /\.term-hit::after \{[^}]*inset: -7px -4px;/);
  assert.match(css, /\.term-hit::before \{[^}]*inset: 0;[^}]*z-index: 1;/);
});

test('頂部陣營名不截斷，空間不夠先省略陣營數', () => {
  const src = read('src/components/common/FactionPickerModal.tsx');
  const trigger = src.slice(src.indexOf('data-testid="header-faction-trigger"'), src.indexOf('</button>', src.indexOf('data-testid="header-faction-trigger"')));
  assert.doesNotMatch(trigger, /\btruncate\b/);
  assert.match(trigger, /切換<span className="header-faction-count">/);
  assert.match(css, /\.header-row \{ container-type: inline-size;/);
  assert.match(css, /@container header-row \(max-width: 22rem\) \{ \.header-faction-count \{ display: none; \} \}/);
});

test('小遭遇戰：血條兩欄，放不下退回一欄；結尾的按鈕不浮在說明上', () => {
  assert.match(demoCss, /\.demo-armies \{ display: grid; grid-template-columns: 1fr 1fr;/);
  assert.match(demoCss, /@container \(max-width: 17\.5rem\) \{\s+\.demo-armies \{ grid-template-columns: 1fr; \}/);
  assert.match(demoCss, /@media \(min-width: 600px\) \{[^@]*\.demo-long > \.demo-many \{ grid-auto-flow: column;/);
  const src = read('src/components/Onboarding/SkirmishDemo.tsx');
  assert.match(src, /className="demo-actions demo-end space-y-2"/);
  assert.doesNotMatch(demoCss, /\.demo-end[^}]*sticky/);
});
