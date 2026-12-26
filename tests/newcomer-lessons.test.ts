import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { gapBetween, getModelSight, isInArea, judgeSight, type SceneModel, type TableScene } from '../src/core/tabletop.ts';
import { createProjector, eyeCamera, tableCamera, VIEW_W } from '../src/core/tabletop-view.ts';
import { GLOSSARY_LESSONS, LESSON_GROUPS, LESSONS } from '../src/data/newcomer-lessons.ts';

const lesson = (id: string) => LESSONS.find((l) => l.id === id)!;

test('看得到嗎：每一題的答案都和程式照官方條文算出來的一樣', () => {
  const sight = LESSONS.filter((l) => l.group === 'sight');
  assert.equal(sight.length, 9);
  for (const l of sight) assert.equal(judgeSight(l.scene!, l.shooter!, l.target!, l.sight), l.answer, l.titleZh);
  assert.deepEqual(new Set(sight.map((l) => l.answer)), new Set(['clear', 'cover', 'none']));
});

test('看得到嗎：改掉關鍵條件，答案就會跟著變', () => {
  const change = (id: string, edit: (s: TableScene) => void, opts = lesson(id).sight) => {
    const scene = structuredClone(lesson(id).scene!) as TableScene;
    edit(scene);
    return judgeSight(scene, 'me', 'target', opts);
  };
  assert.equal(change('one-out', (s) => { s.models.pop(); }), 'cover', '外面那個走進來，整隊就有掩體');
  assert.equal(change('low-wall', (s) => { s.models.forEach((m) => { if (m.team === 'foe') m.y = 7; }); }), 'cover', '站進矮牆的範圍就看得到，而且有掩體');
  assert.equal(change('low-wall', (s) => { s.areas[0].kind = 'exposed'; s.walls[0].kind = 'exposed'; }), 'cover', '開闊地形不會整個遮蔽，只擋住一部分');
  assert.equal(change('hidden', () => {}, { targetShot: true }), 'cover', '開過槍就不能隱藏');
  assert.equal(change('hidden', (s) => { s.models[0].y = 4; }), 'cover', '靠到 15 吋內就看得到');
  assert.equal(change('window', (s) => { s.walls.pop(); }), 'cover', '沒有那面牆就看得到');
  assert.equal(change('tank', (s) => { s.models.forEach((m) => { if (m.team === 'foe') m.fig = 'armor'; }); }), 'cover', '換成步兵就有掩體');
});

test('同一隊不擋視線，別隊會擋；別隊擋住不算掩體', () => {
  const l = lesson('own-squad');
  assert.equal(judgeSight(l.scene!, 'me', 'target', l.sight), 'clear');
  const other = structuredClone(l.scene!) as TableScene;
  Object.assign(other.models[1], { unit: 'another', fig: 'tank', x: 0, y: 5 });
  assert.equal(judgeSight(other, 'me', 'target', l.sight), 'none');
  other.models[1].x = 1.2;
  assert.equal(getModelSight(other, other.models[0], other.models[2], { targetShot: true }).fully, false);
  assert.equal(judgeSight(other, 'me', 'target', l.sight), 'clear');
});

test('圖上標的距離和條件都是真的', () => {
  const at = (id: string, model: string) => lesson(id).scene!.models.find((m) => m.id === model) as SceneModel;
  assert.equal(Math.round(gapBetween(at('charge', 'c1'), at('charge', 'target1')) * 10) / 10, 8);
  assert.ok(Math.abs(gapBetween(at('hidden', 'me'), at('hidden', 'target1')) - 18) < 0.5);
  const squad = lesson('coherency').scene!.models;
  assert.ok(gapBetween(squad[3], squad[4]) > 3 && gapBetween(squad[3], squad[4]) < 4);
  squad.slice(0, 3).forEach((m, i) => assert.ok(gapBetween(m, squad[i + 1]) <= 2));
  const fight = lesson('engaged').scene!;
  assert.ok(gapBetween(fight.models.find((m) => m.id === 'pal0')!, fight.models.find((m) => m.id === 'target0')!) <= 2);
  const tank = lesson('tank').scene!;
  assert.ok(isInArea(tank.models[1], tank.areas[0]));
  for (const l of LESSONS) {
    const ms = l.scene?.models ?? [];
    ms.forEach((a, i) => ms.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 1.05, `${l.id} 模型疊在一起`)));
  }
});

test('兩種視角都把要看的東西放進畫面', () => {
  for (const l of LESSONS.filter((x) => x.scene)) {
    const table = createProjector(tableCamera(l.scene!));
    for (const m of l.scene!.models) {
      const p = table.point([m.x, m.y, 0.8]);
      assert.ok(p && p.x > 0 && p.x < VIEW_W, `${l.id} 桌邊視角`);
    }
    if (!l.shooter) continue;
    const from = l.scene!.models.find((m) => m.id === l.shooter)!;
    const targets = l.scene!.models.filter((m) => m.unit === l.target);
    const eye = createProjector(eyeCamera(from, targets));
    for (const m of targets) {
      const p = eye.point([m.x, m.y, 0.8]);
      assert.ok(p && p.x > 20 && p.x < VIEW_W - 20, `${l.id} 模型視角`);
    }
  }
});

test('每一題都有正確答案、白話原因和條文編號', () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const g of LESSON_GROUPS) assert.ok(LESSONS.filter((l) => l.group === g.id).length >= 5, g.titleZh);
  for (const l of LESSONS) {
    assert.ok(l.choices.some((c) => c.id === l.answer), l.id);
    assert.ok(l.whyZh.length > 15 && l.whyZh.length < 130, `${l.id} ${l.whyZh.length}`);
    assert.match(l.rule, /^\d\d\.\d\d/);
  }
});

test('詞條連過去的題目都存在；窗戶都完整落在同一段牆上', () => {
  const ids = new Set((JSON.parse(fs.readFileSync('src/data/glossary.json', 'utf8')) as { id: string }[]).map((e) => e.id));
  for (const [id, to] of Object.entries(GLOSSARY_LESSONS)) {
    assert.ok(ids.has(id), id);
    if (to.lesson) assert.equal(lesson(to.lesson).group, to.group, id);
  }
  for (const l of LESSONS) {
    for (const w of l.scene?.walls ?? []) {
      const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      for (const hole of w.windows ?? []) {
        const part = (s: number) => Math.floor(s * (w.heights.length - 1));
        assert.equal(part(hole.at - hole.w / 2 / len), part(hole.at + hole.w / 2 / len), l.id);
      }
    }
  }
});

test('高聳：不再寫成能看穿廢墟（11 版 22.05 只有近距離命中好 1 點）', () => {
  const entry = (JSON.parse(fs.readFileSync('src/data/glossary.json', 'utf8')) as { id: string; plainZh: string; coreRule: string }[]).find((e) => e.id === 'towering')!;
  assert.doesNotMatch(entry.plainZh + entry.coreRule, /穿透/);
  assert.match(entry.coreRule, /12"/);
});
