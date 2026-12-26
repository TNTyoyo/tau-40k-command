import assert from 'node:assert/strict';
import test from 'node:test';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { getDemoCopy } from '../src/core/one-minute-copy.ts';
import {
  advanceDemo, chooseSpot, foeModels, getDemoOutcome, hitNeeded, moveUp, myModels, saveNeeded, startDemo, woundNeeded,
  type DemoState, type Rng,
} from '../src/core/one-minute-demo.ts';
import { baseRadius, gapBetween, isInArea, judgeSight, OBJECTIVE_MARKER_RADIUS, type SceneModel } from '../src/core/tabletop.ts';
import { DEMO_OBJECTIVE, getDemoScene } from '../src/data/one-minute-table.ts';
import { getOneMinuteSquads, ONE_MINUTE_SIDES } from '../src/data/one-minute-sides.ts';

const seeded = (seed: number): Rng => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const always = (face: number): Rng => () => (face - 0.5) / 6;
const play = (s: DemoState, rng: Rng, up = false, seen: (s: DemoState) => void = () => {}) => {
  for (let i = 0; s.step !== 'result'; i++) {
    assert.ok(i < 10, '一局不會卡住');
    seen(s);
    s = advanceDemo(up ? moveUp(s) : s, rng);
  }
  seen(s);
  return s;
};

test('1 分鐘體驗：隊伍人數是官方可選的規模，武器沒有畫面上沒講的加成', () => {
  // 突擊不影響這裡的射擊；速射有算進發數，也有在畫面上說
  const harmless = new Set(['ASSAULT', 'RAPID FIRE 1']);
  for (const side of ONE_MINUTE_SIDES) {
    const { me, foe } = getOneMinuteSquads(side);
    assert.equal(me.oc, foe.oc, '兩邊每人控制力相同，才能說「比人數」');
    for (const [factionId, ref] of [[side.id, side.me], [side.foeId, side.foe]] as const) {
      const unit = getFactionConfig(factionId).baseline.units.find((u) => u.id === ref.unitId)!;
      assert.ok(unit.pointsTiers.some((t) => t.models === ref.models), `${unit.nameZh} ${ref.models}`);
      const weapon = unit.rangedWeapons!.find((w) => w.id === ref.weaponId)!;
      assert.equal(weapon.damage, '1');
      assert.match(weapon.attacks, /^\d+$/);
      assert.deepEqual(weapon.keywords.filter((k) => !harmless.has(k)), []);
      const squad = side.id === factionId ? me : foe;
      assert.equal(squad.rapidFire, weapon.keywords.includes('RAPID FIRE 1') ? 1 : 0);
    }
  }
});

test('1 分鐘體驗：門檻照核心規則算，掩體讓對手命中難 1 點', () => {
  const { me, foe } = getOneMinuteSquads(ONE_MINUTE_SIDES[0]);
  assert.deepEqual([hitNeeded(me, false), woundNeeded(me, foe), saveNeeded(me, foe)], [3, 4, 4]);
  assert.deepEqual([hitNeeded(foe, false), hitNeeded(foe, true), woundNeeded(foe, me), saveNeeded(foe, me)], [3, 4, 4, 4]);
});

test('1 分鐘體驗：什麼骰子都打得完，每一步都說得出現在做什麼', () => {
  for (const side of ONE_MINUTE_SIDES) {
    const { me, foe } = getOneMinuteSquads(side);
    for (const spot of ['objective', 'ruins'] as const) {
      for (const rng of [always(1), always(4), always(6), ...Array.from({ length: 200 }, (_, i) => seeded(i + 1))]) {
        const end = play(chooseSpot(startDemo(me, foe), spot), rng, false, (s) => {
          const copy = getDemoCopy(s);
          assert.ok(copy.nowZh && !/undefined|NaN|\b0 顆/.test(JSON.stringify(copy)), JSON.stringify(copy));
          assert.ok(copy.buttonZh || s.step === 'result' || (s.step === 'volley' && s.spot === 'ruins'));
          assert.ok(myModels(s) >= 0 && foeModels(s) >= 0);
        });
        if (spot === 'ruins') assert.notEqual(getDemoOutcome(end).outcome, 'win');
      }
    }
  }
});

test('1 分鐘體驗：站上據點多半會贏但不是必贏；先躲再走上去也贏得了', () => {
  for (const side of ONE_MINUTE_SIDES) {
    const { me, foe } = getOneMinuteSquads(side);
    for (const spot of ['objective', 'ruins'] as const) {
      const rng = seeded(7);
      const wins = Array.from({ length: 2000 }, () => play(chooseSpot(startDemo(me, foe), spot), rng, true))
        .filter((s) => getDemoOutcome(s).outcome === 'win').length / 2000;
      assert.ok(wins > 0.6 && wins < 0.97, `${side.id} ${spot} ${wins}`);
    }
  }
});

test('1 分鐘體驗：走上據點只能從廢墟、只在第二輪', () => {
  const { me, foe } = getOneMinuteSquads(ONE_MINUTE_SIDES[0]);
  const hiding = chooseSpot(startDemo(me, foe), 'ruins');
  assert.equal(moveUp(hiding).spot, 'ruins');
  assert.equal(moveUp({ ...hiding, step: 'volley' }).spot, 'objective');
});

test('1 分鐘體驗：桌上的移動、距離、據點和視線都照規則', () => {
  for (const side of ONE_MINUTE_SIDES) {
    const { me, foe } = getOneMinuteSquads(side);
    const start = startDemo(me, foe);
    const at = (spot: DemoState['spot']) => getDemoScene({ ...start, spot });
    const team = (scene: ReturnType<typeof at>, t: 'me' | 'foe') => scene.models.filter((m) => m.team === t);
    const move = getFactionConfig(side.id).baseline.units.find((u) => u.id === side.me.unitId)!.stats.m;
    for (const [from, to] of [[null, 'objective'], [null, 'ruins'], ['ruins', 'objective']] as const) {
      const before = team(at(from), 'me');
      team(at(to), 'me').forEach((m, i) => assert.ok(Math.hypot(m.x - before[i].x, m.y - before[i].y) <= parseInt(String(move), 10), `${side.id} ${from}→${to}`));
    }
    const onMarker = (m: SceneModel) => 
      Math.hypot(m.x - DEMO_OBJECTIVE[0], m.y - DEMO_OBJECTIVE[1]) - baseRadius(m) - OBJECTIVE_MARKER_RADIUS <= 3;
    for (const spot of [null, 'objective', 'ruins'] as const) {
      const scene = at(spot);
      const mine = team(scene, 'me');
      const theirs = team(scene, 'foe');
      assert.ok(theirs.every(onMarker), '對手都在據點上');
      assert.equal(mine.every(onMarker), spot === 'objective');
      if (spot !== 'objective') assert.ok(!mine.some(onMarker));
      mine.forEach((m) => theirs.forEach((t) => assert.ok(gapBetween(m, t) > 2, '沒有衝鋒就不能走進 2 吋內')));
      if (!spot) continue;
      mine.forEach((m) => assert.equal(isInArea(m, scene.areas[0]), spot === 'ruins'));
      const range = (id: string, unitId: string, weaponId: string) =>
        parseInt(getFactionConfig(id).baseline.units.find((u) => u.id === unitId)!.rangedWeapons!.find((w) => w.id === weaponId)!.range, 10);
      const near = (a: SceneModel, bs: SceneModel[]) => Math.min(...bs.map((b) => gapBetween(a, b)));
      for (const m of mine) {
        assert.equal(judgeSight(scene, m.id, 'foe', { targetShot: true }), 'clear', `${side.id} ${spot} 我打對手`);
        assert.ok(near(m, theirs) <= range(side.id, side.me.unitId, side.me.weaponId) / (me.rapidFire ? 2 : 1));
      }
      for (const t of theirs) {
        assert.equal(judgeSight(scene, t.id, 'me', { targetShot: true }), spot === 'ruins' ? 'cover' : 'clear', `${side.id} ${spot} 對手打我`);
        assert.ok(near(t, mine) <= range(side.foeId, side.foe.unitId, side.foe.weaponId) / (foe.rapidFire ? 2 : 1));
      }
    }
  }
});
