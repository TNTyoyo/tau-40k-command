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
  assert.match(source, /<GlossaryPage \/>/);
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
