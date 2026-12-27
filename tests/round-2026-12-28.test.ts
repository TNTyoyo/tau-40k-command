import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f: string) => fs.readFileSync(new URL(`../src/components/${f}`, import.meta.url), 'utf8');

test('計分畫面的次要任務卡一直寫著幾分要什麼條件', () => {
  const src = read('BattleHUD/SecondaryHand.tsx');
  // Used to show only when there was no button, so「+2 分／+5 分」came with no way to tell which
  assert.match(src, /\{scoring && \(\s*<p data-testid="secondary-score-terms"[^>]*>\s*得分：\{getSecondaryVpSummaryZh/);
});

test('任務動作的計數不會在按之前就寫「已完成」', () => {
  const src = read('BattleHUD/ActionTally.tsx');
  assert.ok(!src.includes('：已完成'));
  assert.ok(src.includes('：做了幾次？'));
});

test('分遣隊清單不用點任何圖示就看得懂 DP', () => {
  const src = read('Builder/DetachmentSection.tsx');
  assert.match(src, /data-testid="detachment-dp-plain"[\s\S]{0,200}DP 是「分遣隊點數」/);
  // Drukhari and others have no 3 DP detachment, so they must not be told they can bring one
  assert.match(src, /faction\.detachments\.some\(\(d\) => d\.dpCost > summary\.dpLimit && isSingle3DpAllowed/);
});

test('分遣隊說明不叫人去找部分分遣隊沒有的「幫助」那一行', () => {
  const src = read('Builder/DetachmentSection.tsx');
  assert.ok(!src.includes('看「幫助」') && !src.includes('「幫助：」那一行'));
});
