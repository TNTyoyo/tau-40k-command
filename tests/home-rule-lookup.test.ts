import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const source = readFileSync(
  new URL('../src/components/Onboarding/OnboardingGate.tsx', import.meta.url),
  'utf8'
);

test('首頁有「查一條規則」入口，按下後在首頁內顯示詞典', () => {
  assert.match(source, /data-testid="onboarding-rule-lookup"/);
  assert.match(source, /看不懂遊戲裡的詞？打字搜尋/);
  assert.match(source, /setIntent\('rule-lookup'\)/);
  assert.match(source, /<GlossaryPage lookupOnly \/>/);
});

test('查規則畫面有自己的標題，返回鍵回首頁而非選陣營', () => {
  assert.match(source, /intent === 'rule-lookup'\s*\?\s*'查一條規則'/);
  assert.match(source, /setIntent\(intent === 'confirm-practice' \? 'pick-preset' : 'menu'\)/);
  assert.match(source, /intent === 'rule-lookup' \? '返回首頁' : '返回上一題'/);
});

test('首頁仍說明勝利條件與需要準備的物品', () => {
  assert.match(source, /任務分數高的人獲勝/);
  assert.match(source, /模型、一把六面骰和英吋量尺/);
});

test('首頁查規則使用通用詞典：不帶陣營內容，也不提供改新手模式的按鈕', () => {
  const glossary = readFileSync(
    new URL('../src/components/Glossary/GlossaryPage.tsx', import.meta.url),
    'utf8'
  );
  assert.match(source, /<GlossaryPage lookupOnly \/>/);
  assert.match(glossary, /!entry\.factionId && entry\.category !== 'tau' && entry\.category !== 'faction'/);
  assert.match(glossary, /const coreOnly = lookupOnly \|\| shownId === CORE_ONLY;/);
  assert.match(glossary, /coreOnly \? null : getGlossaryTipForFaction/);
  assert.match(glossary, /!coreOnly && \(\s*<button\s+type="button"\s+onClick=\{\(\) => setPrioritizeFaction/);
  assert.match(glossary, /lookupOnly \? null : noviceMode \?/);
});
