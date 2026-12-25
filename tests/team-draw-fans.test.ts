import assert from 'node:assert/strict';
import test from 'node:test';
import { drawFans, type Fan } from '../scripts/team/draw-fans.ts';

const FACTIONS = Array.from({ length: 29 }, (_, i) => `faction-${i}`);

test('every round has a newcomer and a veteran, and nobody in it shares a trait', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const fans = drawFans(4, seed, FACTIONS);
    assert.ok(fans.some((f) => f.level === 'new') && fans.some((f) => f.level === 'old'));
    for (const key of ['experience', 'goal', 'personality', 'situation', 'device', 'faction'] as const) {
      assert.equal(new Set(fans.map((f) => f[key])).size, 4, `seed ${seed}: repeated ${key}`);
    }
    assert.ok(fans.every((f) => f.faction !== f.opponent));
  }
});

test('the next rounds avoid factions and goals used by the last 12 fans', () => {
  let history: Fan[] = [];
  for (let seed = 1; seed <= 200; seed++) {
    const recent = history.slice(-12);
    const fans = drawFans(4, seed, FACTIONS, history);
    for (const fan of fans) {
      assert.ok(!recent.some((r) => r.faction === fan.faction), `seed ${seed}: faction came back too soon`);
      assert.ok(!recent.some((r) => r.goal === fan.goal), `seed ${seed}: goal came back too soon`);
    }
    history = [...history, ...fans];
  }
});

test('a seed can be replayed, and different seeds give different people', () => {
  assert.deepEqual(drawFans(4, 42, FACTIONS), drawFans(4, 42, FACTIONS));
  const people = new Set<string>();
  for (let seed = 1; seed <= 250; seed++) {
    for (const { id: _id, ...person } of drawFans(4, seed, FACTIONS)) people.add(JSON.stringify(person));
  }
  assert.ok(people.size > 995, `only ${people.size} different people in 1000 draws`);
});
