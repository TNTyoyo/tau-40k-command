import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getToastPlacement } from '../src/components/common/toast-placement.ts';

const battle = { setupCompleted: true };

test('引導對戰的提示條放在頂列上，其他畫面位置不變', () => {
  assert.equal(getToastPlacement({ activeTab: 'battle', hudViewMode: 'guided', battle }), 'header');
  assert.equal(getToastPlacement({ activeTab: 'battle', hudViewMode: 'classic', battle }), 'below-header');
  assert.equal(getToastPlacement({ activeTab: 'builder', hudViewMode: 'guided', battle }), 'above-bars');
  assert.equal(getToastPlacement({ activeTab: 'battle', hudViewMode: 'guided', battle: null }), 'above-bars');
  assert.equal(
    getToastPlacement({ activeTab: 'battle', hudViewMode: 'guided', battle: { setupCompleted: false } }),
    'above-bars'
  );
});

test('提示條在頂列上時只有按鈕接收點擊，底下的頂列按鈕仍可點', () => {
  const src = fs.readFileSync(path.resolve('src/components/common/GlobalToast.tsx'), 'utf8');
  assert.ok(src.includes("'top-0 min-h-14 items-center'"));
  assert.ok(src.includes("inHeader ? 'py-1' : 'pointer-events-auto py-2.5'"));
  assert.equal(src.match(/<button[\s\S]*?className="pointer-events-auto /g)?.length, 2);
});
