import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSIC_FIGHT_STEPS, CONSOLIDATE_BODY, PILE_IN_BODY } from '../src/core/fight-steps.ts';

test('集結：本回合衝鋒過的隊伍也能集結，而且不是強制移動（12.02、12.03）', () => {
  for (const text of [PILE_IN_BODY, CLASSIC_FIGHT_STEPS[0][2]]) {
    assert.match(text, /衝鋒過/);
    assert.match(text, /貼著敵人/);
    assert.doesNotMatch(text, /所有接戰單位|最近敵軍/);
  }
  assert.match(PILE_IN_BODY, /不一定要/);
  assert.match(PILE_IN_BODY, /選 5" 內的敵隊當目標/);
});

test('重整：先敵人後據點，不能任選（12.08）', () => {
  assert.match(CONSOLIDATE_BODY, /照順序看，不能挑/);
  assert.ok(CONSOLIDATE_BODY.indexOf('敵隊') < CONSOLIDATE_BODY.indexOf('據點'));
  assert.match(CLASSIC_FIGHT_STEPS[2][2], /沒有敵人，才能往據點/);
});
