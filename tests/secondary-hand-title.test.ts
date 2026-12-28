import test from 'node:test';
import assert from 'node:assert/strict';
import { getHandTitleZh } from '../src/core/secondary-deck.ts';

test('抽到的兩張次要任務名字列在標題，不用往下捲才知道有第二張', () => {
  assert.equal(
    getHandTitleZh('我', ['劫掠 (Plunder)', '壓倒性武力 (Overwhelming Force)']),
    '我的次要任務（2 張）：劫掠、壓倒性武力',
  );
  assert.equal(getHandTitleZh('我', []), '我的次要任務（0 張）');
});
