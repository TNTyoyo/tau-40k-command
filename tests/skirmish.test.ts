import assert from 'node:assert/strict';
import test from 'node:test';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import type { Rng } from '../src/core/one-minute-demo.ts';
import { getSkirmishCopy, type SkirmishChoice } from '../src/core/skirmish-copy.ts';
import {
  acceptCharge, bestCharge, canReroll, chargeAt, chargeChance, chargeNeed, closest, commandReroll, controlAt, currentSquad, fightWith, figuresOf,
  foeActs, getSkirmishOutcome, getSkirmishScene, holderOf, isEngaged, modelsOf, moveOptions, moveSquad, nextRound, planShots, reachable,
  rollNext, rollRest, saveNeed, shootAt, shootTargets, spotOf, squadOf, startSkirmish, woundNeed,
  type SkirmishState, type SquadId,
} from '../src/core/skirmish.ts';
import { baseRadius, gapBetween, type P2 } from '../src/core/tabletop.ts';
import { getSkirmishUnits, SKIRMISH_MATCHES } from '../src/data/skirmish-sides.ts';
import { nodeAt, SKIRMISH_AREAS, SKIRMISH_BOARD, SKIRMISH_NODES, SKIRMISH_OBJECTIVES, SKIRMISH_WALLS } from '../src/data/skirmish-table.ts';

const seeded = (seed: number): Rng => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const faces = (...list: number[]): Rng => () => ((list.length > 1 ? list.shift()! : list[0]) - 0.5) / 6;
const start = (i = 0) => {
  const { me, foe } = getSkirmishUnits(SKIRMISH_MATCHES[i]);
  return startSkirmish(me, foe, SKIRMISH_MATCHES[i].setup);
};
const put = (s: SkirmishState, at: Partial<Record<SquadId, P2>>, more: Partial<SkirmishState> = {}): SkirmishState => ({
  ...s, ...more, squads: s.squads.map((q) => (at[q.id] ? { ...q, pos: at[q.id]! } : q)),
});
const run = (s: SkirmishState, { action: a }: SkirmishChoice, rng: Rng): SkirmishState => {
  switch (a.kind) {
    case 'move': return moveSquad(s, a.id, a.node);
    case 'shoot': return shootAt(s, a.id, a.target, rng);
    case 'fight': return fightWith(s, a.id, a.target, rng);
    case 'charge': return chargeAt(s, a.id, a.target, rng);
    case 'roll': return rollNext(s, rng);
    case 'rest': return rollRest(s, rng);
    case 'reroll': return commandReroll(s, rng);
    case 'accept': return acceptCharge(s);
    case 'foe': return foeActs(s, rng);
    case 'next': return nextRound(s);
  }
};
/** 只按畫面上有的按鈕，一路打到完 */
function play(i: number, rng: Rng, pick: (c: SkirmishChoice[]) => SkirmishChoice, seen: (s: SkirmishState) => void = () => {}) {
  let s = start(i);
  for (let n = 0; s.phase !== 'over'; n++) {
    assert.ok(n < 150, `一場不會卡住：${s.phase} ${s.turn}`);
    seen(s);
    const { choices } = getSkirmishCopy(s);
    assert.ok(choices.length > 0, `${s.phase} 一定有按鈕`);
    const next = run(s, pick(choices), rng);
    assert.notEqual(next, s, `按鈕一定有反應：${s.phase} ${s.turn}`);
    s = next;
  }
  seen(s);
  return s;
}
const advised = (c: SkirmishChoice[]) => c.find((x) => x.best) ?? c[0];

test('小遭遇戰：隊伍、人數和武器都來自官方資料，兩邊分數差不多', () => {
  const points = (refs: { factionId: string; unitId: string; models: number }[]) => refs.reduce((n, r) => {
    const unit = getFactionConfig(r.factionId).baseline.units.find((u) => u.id === r.unitId)!;
    const tier = unit.pointsTiers.find((t) => t.models === r.models);
    assert.ok(tier, `${unit.nameZh} 沒有 ${r.models} 人的規模`);
    return n + tier.basePoints;
  }, 0);
  for (const m of SKIRMISH_MATCHES) {
    assert.ok(Math.abs(points(m.me) - points(m.foe)) <= 15, m.id);
    for (const r of [...m.me, ...m.foe]) {
      const unit = getFactionConfig(r.factionId).baseline.units.find((u) => u.id === r.unitId)!;
      assert.equal(String(unit.stats.oc), '2', '每人控制力一樣，才能只看人數');
      // 傷害都是 1、攻擊數固定，也沒有畫面上沒講的能力
      for (const w of [...(unit.rangedWeapons ?? []), ...(unit.meleeWeapons ?? [])].filter((x) => x.id === r.meleeId || x.id === r.rangedId)) {
        assert.equal(w.damage, '1', w.id);
        assert.match(w.attacks, /^\d+$/, w.id);
        assert.deepEqual(w.keywords.filter((k) => !['ASSAULT', 'RAPID FIRE 1'].includes(k)), [], w.id);
      }
    }
  }
});

test('小遭遇戰：桌面轉 180 度完全對稱，兩邊公平', () => {
  const turn = ([x, y]: P2): P2 => [-x, SKIRMISH_BOARD.depth - y];
  const key = (p: P2) => p.map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join();
  const set = (ps: P2[]) => [...new Set(ps.map(key))].sort();
  assert.deepEqual(set(SKIRMISH_NODES.map((n) => nodeAt('foe', n))), set(SKIRMISH_NODES.map((n) => turn(nodeAt('me', n)))));
  assert.deepEqual(set(SKIRMISH_OBJECTIVES.map((o) => o.at)), set(SKIRMISH_OBJECTIVES.map((o) => turn(o.at))));
  assert.deepEqual(set(SKIRMISH_AREAS.flatMap((a) => a.poly)), set(SKIRMISH_AREAS.flatMap((a) => a.poly.map(turn))));
  assert.deepEqual(set(SKIRMISH_WALLS.flatMap((w) => [w.a, w.b])), set(SKIRMISH_WALLS.flatMap((w) => [turn(w.a), turn(w.b)])));
  assert.equal(nodeAt('foe', 'left')[0], nodeAt('me', 'left')[0], '左邊據點對兩邊是同一個');
});

test('小遭遇戰：站在據點的點位，全隊都算在據點上；兩隊隔著據點不算貼在一起', () => {
  for (let i = 0; i < SKIRMISH_MATCHES.length; i++) {
    for (const o of SKIRMISH_OBJECTIVES) {
      const s = put(start(i), { me0: nodeAt('me', o.id), foe0: nodeAt('foe', o.id) });
      const c = controlAt(s, o.at);
      assert.deepEqual(c, { me: squadOf(s, 'me0').models * 2, foe: squadOf(s, 'foe0').models * 2 }, `${i} ${o.nameZh}`);
      assert.equal(isEngaged(s, squadOf(s, 'me0')), false);
    }
  }
});

test('小遭遇戰：移動不超過移動力，走完不疊人、不出界、不貼著敵人', () => {
  for (let i = 0; i < SKIRMISH_MATCHES.length; i++) for (let g = 0; g < 25; g++) {
    const rng = seeded(g * 31 + 5);
    let before: SkirmishState | null = null;
    play(i, rng, (c) => c[Math.floor(rng() * c.length)], (s) => {
      if (s.event?.kind === 'moved') for (const { id, node } of s.event.moves) {
        const [a, b] = [squadOf(before!, id), squadOf(s, id)];
        assert.ok(Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]) <= a.move + 1e-6);
        if (node) assert.equal(isEngaged(s, b), false, `${id} 走到 ${node}`);
      }
      const all = getSkirmishScene(s).models.filter((m) => !m.down);
      all.forEach((m, k) => {
        assert.ok(Math.abs(m.x) <= SKIRMISH_BOARD.x && m.y >= 0 && m.y <= SKIRMISH_BOARD.depth);
        for (const n of all.slice(k + 1)) assert.ok(Math.hypot(m.x - n.x, m.y - n.y) >= baseRadius(m) + baseRadius(n) - 1e-6, `${m.id} 撞到 ${n.id}`);
      });
      before = s;
    });
  }
});

test('小遭遇戰：射擊照核心規則——射程、掩體、貼在一起不能開槍', () => {
  const s = start();
  const face = put(s, { me0: nodeAt('me', 'centre'), foe0: nodeAt('foe', 'centre') });
  const [me, foe] = [squadOf(face, 'me0'), squadOf(face, 'foe0')];
  assert.deepEqual(planShots(face, me, foe), [{ dice: 15, need: 3, cover: false }], '一半射程內，速射每人多 1 發');
  assert.deepEqual([woundNeed(me.ranged!, foe), saveNeed(me.ranged!, foe)], [4, 4]);
  // 整隊在廢墟裡：難 1 點
  const hiding = put(face, { foe0: nodeAt('foe', 'ruins') });
  assert.ok(planShots(hiding, squadOf(hiding, 'me0'), squadOf(hiding, 'foe0')).every((g) => g.cover && g.need === 4));
  // 貼住的兩隊都不能開槍，也不能被選來射
  const stuck = put(face, { foe1: [0, 10.8] });
  assert.equal(isEngaged(stuck, squadOf(stuck, 'me0')), true);
  assert.deepEqual(planShots(stuck, squadOf(stuck, 'me0'), squadOf(stuck, 'foe0')), []);
  assert.deepEqual(planShots(stuck, squadOf(stuck, 'foe0'), squadOf(stuck, 'me0')), []);
  // 蟲群的槍只有 18 吋
  const far = put(start(2), { me0: [-9, 0.5], foe0: [9, 21] });
  assert.deepEqual(planShots(far, squadOf(far, 'me0'), squadOf(far, 'foe0')), []);
});

test('小遭遇戰：衝鋒要進到 2 吋內；衝到就先打，沒衝到留在原地', () => {
  const s = put(start(), { me1: nodeAt('me', 'right'), foe0: nodeAt('foe', 'ruins'), me0: nodeAt('me', 'left') }, { phase: 'charge' });
  const [me, foe] = [squadOf(s, 'me1'), squadOf(s, 'foe0')];
  const need = chargeNeed(me, foe);
  assert.equal(need, Math.max(2, Math.ceil(closest(me, foe).gap - 2)));
  const ready = { ...s, squads: s.squads.map((q) => (q.id === 'me0' ? { ...q, done: { ...q.done, charge: true } } : q)) };
  const ok = chargeAt(ready, 'me1', 'foe0', faces(6));
  assert.equal(squadOf(ok, 'me1').charged, true);
  assert.ok(isEngaged(ok, squadOf(ok, 'me1')));
  assert.equal(currentSquad(ok)!.id, 'me1', '剛衝鋒的先打');
  const miss = acceptCharge(chargeAt(ready, 'me1', 'foe0', faces(1)));
  assert.deepEqual(squadOf(miss, 'me1').pos, me.pos);
  assert.equal(chargeChance(2), 1);
  assert.equal(chargeChance(7), 21 / 36);
  assert.equal(chargeChance(12), 1 / 36);
});

test('小遭遇戰：指揮重擲花 1 點、只換 1 顆、每階段一次；衝鋒兩顆一起換', () => {
  const base = put(start(), { me0: nodeAt('me', 'centre'), foe0: nodeAt('foe', 'centre') }, { phase: 'shoot' });
  const hit = shootAt(base, 'me0', 'foe0', faces(1, 1, 5, 2));
  assert.equal(hit.rolls[0].successes, 1);
  assert.ok(canReroll(hit));
  const redo = commandReroll(hit, faces(6));
  assert.equal(redo.cp, hit.cp - 1);
  assert.equal(redo.rolls[0].values.filter((v, i) => v !== hit.rolls[0].values[i]).length, 1);
  assert.equal(redo.attack!.pending, 2);
  assert.equal(canReroll(redo), false);
  assert.equal(commandReroll(redo, faces(6)), redo);
  // 對手的骰子不能幫他重擲
  const foeShot = put(base, {}, { turn: 'foe', phase: 'shoot' });
  assert.equal(canReroll(foeActs(foeShot, faces(3, 3, 3))), false);
  // 沒擋下的護甲重擲成功，少扣 1
  const saving = rollNext(foeActs(foeShot, faces(6)), faces(1));
  assert.equal(saving.attack!.stage, 'apply');
  const wounds = squadOf(saving, 'me0').wounds;
  const saved = commandReroll(saving, faces(6));
  assert.equal(squadOf(saved, 'me0').wounds, Math.max(0, wounds - (saving.attack!.pending - 1)));

  const near = put(start(), { me1: nodeAt('me', 'right'), foe0: nodeAt('foe', 'ruins') }, { phase: 'charge' });
  const q = currentSquad(near)!;
  const tried = chargeAt(near, q.id, 'foe0', faces(1));
  assert.ok(tried.charge && canReroll(tried));
  const again = commandReroll(tried, faces(6));
  assert.deepEqual(again.event?.kind === 'charged' && again.event.dice, [6, 6]);
});

test('小遭遇戰：怎麼按都打得完，血量分數不會亂跳，每一步都說得出話', () => {
  for (let i = 0; i < SKIRMISH_MATCHES.length; i++) for (let g = 0; g < 40; g++) {
    const rng = seeded(g * 97 + i);
    let last: SkirmishState | null = null;
    const end = play(i, rng, (c) => c[Math.floor(rng() * c.length)], (s) => {
      const copy = getSkirmishCopy(s);
      assert.doesNotMatch(JSON.stringify(copy), /undefined|NaN|Infinity|\b0 顆/);
      assert.ok(copy.choices.length <= 4);
      if (copy.choices.length) assert.equal(copy.choices.filter((c) => c.best).length, 1, `${s.phase} 要有一個建議`);
      assert.ok(s.cp >= 0);
      if (last) for (const q of s.squads) assert.ok(q.wounds >= 0 && q.wounds <= squadOf(last, q.id).wounds);
      last = s;
    });
    assert.ok(end.round <= 3);
    assert.ok(end.score.me + end.score.foe <= 45);
  }
});

test('小遭遇戰：每輪結束算一次分，一個據點 5 分', () => {
  const s = put(start(), { me0: nodeAt('me', 'left'), me1: nodeAt('me', 'right'), foe0: nodeAt('foe', 'centre'), foe1: nodeAt('foe', 'right') });
  assert.deepEqual(SKIRMISH_OBJECTIVES.map((o) => holderOf(s, o.at)), ['me', 'foe', undefined], '人數一樣多，誰都沒站住');
  let rounds = 0;
  const end = play(0, seeded(3), advised, (x) => { if (x.phase === 'round-end') rounds++; });
  assert.ok(rounds >= 1 && rounds <= 3);
  assert.equal(end.score.me % 5, 0);
});

test('小遭遇戰：照建議玩多半會贏但不是必贏，三支軍隊都一樣', () => {
  for (let i = 0; i < SKIRMISH_MATCHES.length; i++) {
    const n = 120;
    let wins = 0;
    for (let g = 0; g < n; g++) if (getSkirmishOutcome(play(i, seeded(g * 7919 + 13), advised)) === 'win') wins++;
    assert.ok(wins / n > 0.45 && wins / n < 0.85, `${SKIRMISH_MATCHES[i].id} ${wins / n}`);
  }
});

test('小遭遇戰：不是輪到你、或選不合法的目標時，什麼都不會發生', () => {
  const s = start();
  assert.equal(moveSquad(s, 'me1', 'right'), s, '一次一隊');
  assert.equal(moveSquad(s, 'foe0', 'left'), s);
  assert.equal(moveSquad(s, 'me0', 'right'), s, '走不到');
  assert.equal(shootAt(s, 'me0', 'foe0'), s);
  assert.equal(foeActs(s), s);
  assert.equal(nextRound(s), s);
  assert.ok(reachable(s, squadOf(s, 'me0')).includes('left'));
  assert.ok(moveOptions(s, squadOf(s, 'me0')).some((o) => o.node === null));
  assert.equal(figuresOf(squadOf(s, 'me0')).length, modelsOf(squadOf(s, 'me0')));
  assert.equal(bestCharge(s, squadOf(s, 'me0')), undefined);
  assert.ok(shootTargets(s, squadOf(s, 'me0')).length >= 1);
  const [a, b] = figuresOf(squadOf(s, 'me0'));
  assert.ok(gapBetween(a, b) > 0);
});

/** 照建議和亂按各打幾場，把走過的每個畫面交給 check */
const everyScreen = (check: (s: SkirmishState, c: ReturnType<typeof getSkirmishCopy>) => void) => {
  for (let i = 0; i < SKIRMISH_MATCHES.length; i++) for (let g = 0; g < 14; g++) {
    const rng = seeded(g * 101 + i);
    play(i, rng, g % 2 ? advised : (c) => c[Math.floor(rng() * c.length)], (s) => check(s, getSkirmishCopy(s)));
  }
};

test('小遭遇戰：沒有敵人貼著的隊伍，不會只剩「留在原地」可以按', () => {
  let heading = 0;
  everyScreen((s, c) => {
    if (s.phase !== 'move' || s.turn !== 'me') return;
    assert.ok(c.choices.length > 1, `第 ${s.round} 輪 ${c.nowZh}`);
    for (const { action: a, labelZh } of c.choices) {
      if (a.kind !== 'move' || !a.node || !labelZh.startsWith('往')) continue;
      heading++;
      const q = squadOf(s, a.id);
      const to = squadOf(moveSquad(s, a.id, a.node), a.id).pos;
      const walked = Math.hypot(to[0] - q.pos[0], to[1] - q.pos[1]);
      assert.ok(walked > 0 && walked <= q.move + 1e-6, `最多走 ${q.move} 吋，走了 ${walked}`);
      assert.deepEqual(spotOf(s, a.id, a.node), to, '桌上標的位置就是會走到的位置');
    }
  });
  assert.ok(heading > 0, '試玩中真的遇得到');
});

test('小遭遇戰：移動建議的理由都是真的', () => {
  const seen = new Set<string>();
  everyScreen((s) => {
    if (s.phase !== 'move' || s.turn !== 'me') return;
    const q = currentSquad(s)!;
    const [{ node, reason }] = moveOptions(s, q);
    seen.add(reason);
    const at = spotOf(s, q.id, node);
    const after = put(s, { [q.id]: at });
    const without = { ...s, squads: s.squads.filter((o) => o.id !== q.id) };
    if (reason === 'shoot') assert.ok(shootTargets({ ...after, phase: 'shoot' }, squadOf(after, q.id)).length > 0, '說打得到就真的打得到');
    if (reason === 'contest') assert.ok(SKIRMISH_OBJECTIVES.some((o) => holderOf(without, o.at) === 'foe' && !holderOf(after, o.at)), '這一隊過去，對手才從有分變沒分');
    if (reason === 'take') assert.ok(SKIRMISH_OBJECTIVES.some((o) => holderOf(without, o.at) !== 'me' && holderOf(after, o.at) === 'me'));
  });
  assert.ok(seen.has('take'));
});

test('小遭遇戰：沒拿到分會說原因，和桌上的人數一樣', () => {
  const end = (at: Partial<Record<SquadId, P2>>, gained: { me: number; foe: number }) =>
    getSkirmishCopy(put(start(), at, { phase: 'round-end', gained })).nowZh;
  const far = { foe0: nodeAt('foe', 'start-left'), foe1: nodeAt('foe', 'start-right') };
  assert.match(end({ me0: nodeAt('me', 'centre'), foe0: nodeAt('foe', 'centre'), foe1: far.foe1 }, { me: 0, foe: 0 }), /中央據點兩邊人數一樣，那裡誰都沒分/);
  assert.match(end(far, { me: 0, foe: 0 }), /你沒有人站在據點上/);
  assert.doesNotMatch(end({ ...far, me0: nodeAt('me', 'left') }, { me: 5, foe: 0 }), /沒分/);
  const s = put(start(), { me0: nodeAt('me', 'centre'), foe0: nodeAt('foe', 'centre'), foe1: far.foe1 }, { phase: 'round-end', gained: { me: 0, foe: 5 } });
  s.squads = s.squads.map((q) => (q.id === 'me0' ? { ...q, wounds: 2 } : q));
  assert.match(getSkirmishCopy(s).nowZh, /中央據點對手的人比較多，你沒分/);
});

test('小遭遇戰：扣的血和倒下的人數對得起來，指揮重擲會說結果', () => {
  let [hits, rerolls] = [0, 0];
  everyScreen((s, c) => {
    const e = s.event;
    if (e?.kind === 'attacked' && e.lost > 0 && e.left > 0 && squadOf(s, e.to).woundsEach > 1) {
      hits++;
      assert.match(c.happenedZh!, new RegExp(`扣 ${e.lost} 滴血，每人有 2 滴：`));
    }
    const row = s.rolls.find((r) => r.rerolled !== undefined);
    if (row) {
      rerolls++;
      assert.match(c.happenedZh!, new RegExp(`^重擲出 ${row.values[row.rerolled!]}，${row.values[row.rerolled!] >= row.need ? '過了' : '還是沒過'}`));
    }
    if (e?.kind === 'charged' && e.rerolled) assert.match(c.happenedZh!, /重擲出/);
  });
  assert.ok(hits > 0 && rerolls > 0);
});

test('小遭遇戰：蟲群先動的那一場，第一個畫面就說清楚', () => {
  const s = start(1);
  assert.equal(s.turn, 'foe');
  assert.match(getSkirmishCopy(s).nowZh, /這場對手先動/);
  assert.equal(start(0).turn, 'me');
});
