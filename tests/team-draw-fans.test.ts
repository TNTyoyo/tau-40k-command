import assert from 'node:assert/strict';
import test from 'node:test';
import { drawFans, LOW_TECH, OWN_ARMY, type Fan } from '../scripts/team/draw-fans.ts';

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

test('每輪至少一位不擅長用軟體的人，至少一半的人從零組軍', () => {
  let knowsTheGame = 0;
  let ready = 0;
  for (const count of [2, 3, 4]) {
    for (let seed = 1; seed <= 300; seed++) {
      const fans = drawFans(count, seed, FACTIONS);
      const clumsy = fans.filter((f) => (LOW_TECH as readonly string[]).includes(f.tech!));
      assert.ok(clumsy.length >= 1, `seed ${seed}`);
      if (clumsy.some((f) => f.level !== 'new')) knowsTheGame++;
      assert.ok(fans.filter((f) => f.army === OWN_ARMY).length >= count / 2, `seed ${seed}`);
      if (fans.some((f) => f.army !== OWN_ARMY)) ready++;
    }
  }
  assert.ok(knowsTheGame > 600, '多數時候要有懂戰鎚但不擅長用軟體的人');
  assert.ok(ready > 0, '偶爾也要有人用範本');
});

test('每輪至少一半是新人，同一種新人不會很快又出現', () => {
  for (const count of [2, 3, 4, 6]) {
    let history: Fan[] = [];
    for (let seed = 1; seed <= 150; seed++) {
      const fans = drawFans(count, seed, FACTIONS, history);
      assert.ok(fans.filter((f) => f.level === 'new').length >= count / 2, `seed ${seed}`);
      const lastNew = history.filter((f) => f.level === 'new').slice(-10).map((f) => f.experience);
      for (const f of fans.filter((x) => x.level === 'new')) {
        assert.ok(!lastNew.includes(f.experience), `seed ${seed}: ${f.experience}`);
      }
      history = [...history, ...fans];
    }
  }
  const allNew = drawFans(4, 7, FACTIONS, [], 4);
  assert.ok(allNew.every((f) => f.level === 'new'));
});
