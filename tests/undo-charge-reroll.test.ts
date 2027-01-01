import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { isPaymentUndone } from '../src/core/charge-roll.ts';

test('花 CP 重擲後復原：扣點紀錄消失，衝鋒骰子要跟著退回', () => {
  assert.equal(isPaymentUndone('cp-1', [{ id: 'cp-1' }, { id: 'cp-0' }]), false);
  // 之後又加減 CP 不算復原
  assert.equal(isPaymentUndone('cp-1', [{ id: 'cp-2' }, { id: 'cp-1' }]), false);
  assert.equal(isPaymentUndone('cp-1', [{ id: 'cp-0' }]), true);
  const src = readFileSync(new URL('../src/components/BattleHUD/ChargeRollList.tsx', import.meta.url), 'utf8');
  assert.match(src, /onUsed=\{commandReroll\}/);
  assert.match(src, /setRoll\(paid\.before\)/);
});
