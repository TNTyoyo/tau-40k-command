import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createDefaultRosterUnit } from '../src/core/builder-engine.ts';
import { commandRerollRange, pickDie } from '../src/core/dice-tray.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { createProjector, orbitCamera, overviewCamera, tableCamera, VIEW_H, VIEW_W } from '../src/core/tabletop-view.ts';
import { describeUnitRoleZh } from '../src/core/unit-role.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { LESSONS } from '../src/data/newcomer-lessons.ts';

// 2026-12-29 真人新手試用後的回饋

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('撕裂者蟲群原本沒有槍，簡介不能說能射', () => {
  const u = getFactionConfig('tyranids').baseline.units.find((x) => x.nameEn === 'Ripper Swarms')!;
  const zh = describeUnitRoleZh(u, 'tyranids');
  assert.match(zh, /只能近戰，加裝遠程武器後才能射/);
  assert.doesNotMatch(zh, /能射也能打近戰/);
});

test('所有單位：預設沒有遠程武器的，簡介都要說清楚；有的射程只算預設帶的', () => {
  for (const f of FACTION_CATALOG) {
    for (const u of getFactionConfig(f.id).baseline.units) {
      const carried = resolveUnitLoadout(u, createDefaultRosterUnit(u), f.id).rangedWeapons.filter((e) => e.equippedCount > 0);
      const zh = describeUnitRoleZh(u, f.id);
      if (carried.length === 0) {
        assert.doesNotMatch(zh, /能射也能打近戰|主要靠射擊|只靠射擊/, `${f.id} ${u.nameZh}`);
        continue;
      }
      const reach = Math.max(...carried.map((e) => parseInt(e.weapon.range, 10) || 0));
      const said = zh.match(/最遠射? ?(\d+)"/);
      if (said) assert.equal(Number(said[1]), reach, `${f.id} ${u.nameZh}`);
    }
  }
});

test('指揮重擲只能選 1 顆，擲完就鎖住；別的重擲規則照樣能選好幾顆', () => {
  let one = pickDie(new Set(), 2, 'ready');
  one = pickDie(one, 5, 'ready');
  assert.deepEqual([...one], [5]);
  assert.deepEqual([...pickDie(one, 5, 'ready')], []);
  assert.equal(pickDie(one, 1, 'done').size, 0);
  assert.deepEqual([...pickDie(new Set([2]), 5)], [2, 5]);
});

test('自己擲骰、用按鈕改數字：指揮重擲後最多差 1 顆，連擊再加它多給的', () => {
  assert.deepEqual(commandRerollRange(3, 1), { min: 3, max: 4 });
  assert.deepEqual(commandRerollRange(3, -1), { min: 2, max: 3 });
  assert.deepEqual(commandRerollRange(0, -1), { min: 0, max: 0 });
  assert.deepEqual(commandRerollRange(3, 1, 2), { min: 3, max: 6 });
});

test('拖曳轉視角：看的點和距離不變，不會鑽到桌面下，也不會翻過頭頂', () => {
  const scene = LESSONS.find((l) => l.scene)!.scene!;
  const from = tableCamera(scene, 38, -80);
  const dist = (c: typeof from) => Math.hypot(...c.eye.map((v, i) => v - c.look[i]));
  for (const [yaw, pitch] of [[90, 0], [-200, 60], [30, -90], [0, 400]]) {
    const c = orbitCamera(from, yaw, pitch);
    assert.deepEqual(c.look, from.look);
    assert.ok(Math.abs(dist(c) - dist(from)) < 1e-6);
    assert.ok(c.eye[2] > c.look[2]);
    assert.ok(Math.hypot(c.eye[0] - c.look[0], c.eye[1] - c.look[1]) > 1);
  }
});

test('看全局：每一題的每個模型都在畫面裡', () => {
  for (const { scene, titleZh } of LESSONS) {
    if (!scene) continue;
    const pr = createProjector(overviewCamera(scene));
    for (const m of scene.models) {
      const p = pr.point([m.x, m.y, 0]);
      assert.ok(p && p.x > 0 && p.x < VIEW_W && p.y > 0 && p.y < VIEW_H, titleZh);
    }
  }
});

test('回首頁改由左上角的盾徽，設定選單不再重複放一顆', () => {
  const app = read('src/App.tsx');
  assert.match(app, /data-testid="header-home"[\s\S]{0,120}onClick=\{openOnboardingHome\}/);
  assert.doesNotMatch(app, /open-onboarding-home/);
  assert.doesNotMatch(read('src/components/Onboarding/OnboardingGate.tsx'), /⚙️ 設定，再按/);
});

test('花了指揮重擲又自己擲實體骰，就不能再用手機整組重擲；點數復原才解鎖', () => {
  const sheet = read('src/components/BattleHUD/DiceStepCoachSheet.tsx');
  assert.ok(sheet.includes('if (rerollHere && ![hitTray, woundTray, saveTray][stepIdx]) return null;'));
  assert.ok(sheet.includes('totalCp(battle) > commandReroll.cpLeft'));
  assert.equal((sheet.match(/<CommandRerollHint onUsed=\{startCommandReroll\}/g) ?? []).length, 4);
});
