import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProblemReport, buildReportFormUrl, describeReportContext, PROBLEM_KINDS } from '../src/core/problem-report.ts';

const context = describeReportContext({
  page: 'battle',
  siteVersion: '0.11.0',
  dataUpdatedAt: '2026-12-09',
  factionName: '星際戰士',
  battle: { round: 2, phase: 'shooting', activeTurn: 'opponent', isFinished: false },
  screenWidth: 390,
});

test('回報內容用中文寫出類型、說明、頁面和對戰進度', () => {
  const text = buildProblemReport('score', '  扣 2 血卻少了 3 血 ', context);
  assert.match(text, /分數或血量算錯\n扣 2 血卻少了 3 血\n/);
  assert.match(text, /頁面：實戰中/);
  assert.match(text, /第 2 回合・對手射擊階段/);
  assert.match(text, /網站版本：0\.11\.0/);
});

test('不在對戰頁就不附對戰進度', () => {
  const lines = describeReportContext({ page: 'builder', siteVersion: '1', dataUpdatedAt: 'x', factionName: '鈦帝國', battle: null, screenWidth: 390 });
  assert.ok(!lines.some((l) => l.startsWith('對戰')));
  assert.ok(PROBLEM_KINDS.every((k) => k.label && k.hint));
});

test('回報按鈕在 App 裡開表單，不會直接把玩家帶到 GitHub', () => {
  const footer = fs.readFileSync(new URL('../src/components/common/LegalFooterBar.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(footer, /github\.com/);
  assert.match(footer, /onClick=\{onReport\}/);
});

test('送出回報：開啟已填好的表單，特殊符號和長內容都不會跑掉', () => {
  const text = buildProblemReport('broken', `100% & #1 <script>?=${'字'.repeat(470)}`, context);
  const url = new URL(buildReportFormUrl(text));
  assert.equal(url.origin, 'https://docs.google.com');
  assert.equal(url.searchParams.get('entry.1554464043'), text);
  assert.ok(url.href.length < 8000, `網址太長：${url.href.length}`);
});
