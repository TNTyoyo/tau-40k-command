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
});

test('開戰設定的提示條放在頂列上，不蓋住攻守、先手和方針按鈕', () => {
  for (const hudViewMode of ['guided', 'classic']) {
    assert.equal(getToastPlacement({ activeTab: 'battle', hudViewMode, battle: null }), 'header');
    assert.equal(getToastPlacement({ activeTab: 'battle', hudViewMode, battle: { setupCompleted: false } }), 'header');
  }
});

test('提示條在頂列上時不讓點擊穿透到看不見的按鈕，點卡片可提早關掉', () => {
  const src = fs.readFileSync(path.resolve('src/components/common/GlobalToast.tsx'), 'utf8');
  assert.ok(src.includes("'top-[var(--safe-top)] min-h-14 items-center'"));
  assert.match(
    fs.readFileSync(path.resolve('src/index.css'), 'utf8'),
    /--safe-top: env\(safe-area-inset-top, 0px\)/
  );
  assert.ok(src.includes("className={`pointer-events-auto ${inHeader ? 'py-1 cursor-pointer' : 'py-2.5'}"));
  assert.ok(src.includes("closest('button')) dismissToast();"));
});
