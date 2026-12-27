import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { DOUBLE_TAP_MS, isDoubleTap } from '../src/core/double-tap.ts';
import { FACTION_CATALOG, getFactionConfig } from '../src/core/faction-registry.ts';
import { getPickGroupId, groupPickUnits, PICK_PAGE, pickPage } from '../src/core/pick-groups.ts';
import { CORE_RULES } from '../src/core/builder-engine.ts';
import { getStratagemBlockZh, RAPID_INGRESS_ID } from '../src/core/reaction-bar.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

const read = (p: string) => fs.readFileSync(p, 'utf8');
const store = () => useAppStore.getState();

test('連點「下一步」：第二下不算，隔一下再按才算', () => {
  assert.equal(isDoubleTap(-Infinity, 0), false);
  assert.equal(isDoubleTap(1000, 1150), true);
  assert.equal(isDoubleTap(1000, 1000 + DOUBLE_TAP_MS), false);
  // 判斷要在換畫面之前，不然近戰的最後一下會連計分頁一起按掉
  const src = read('src/components/BattleHUD/GuidedBattleView.tsx');
  const next = src.slice(src.indexOf('const handleNext = () => {'));
  assert.ok(next.indexOf('isDoubleTap(') > 0 && next.indexOf('isDoubleTap(') < next.indexOf('moveView('));
});

test('對手回合用「快速介入」進場：扣 1 CP、放上桌，復原一次就回到原狀', () => {
  const tau = getFactionConfig('tau');
  const strat = CORE_RULES.coreStratagems.find((s) => s.id === RAPID_INGRESS_ID)!;
  const b = createBattleFromRoster(structuredClone(tau.starter1000Roster!), tau.baseline);
  const id = b.liveUnits[0].instanceId;
  useAppStore.setState({
    battle: {
      ...b,
      setupCompleted: true,
      activeTurn: 'opponent',
      phase: 'movement',
      round: 2,
      myCp: 3,
      liveUnits: b.liveUnits.map((u) => (u.instanceId === id ? { ...u, deploymentStatus: 'strategic-reserves' } : u)),
    },
    activeFactionId: 'tau',
    battlesByFaction: {},
    battleUndoStack: [],
    touchLocked: false,
  });
  store().asOneStep(() => {
    assert.equal(store().castStratagem(strat, id).ok, true);
    store().updateLiveUnit(id, { deploymentStatus: 'board' });
  });
  const unit = () => store().battle!.liveUnits.find((u) => u.instanceId === id)!;
  assert.equal(store().battle!.myCp, 2);
  assert.equal(unit().deploymentStatus, 'board');
  store().undoLastAction();
  assert.equal(store().battle!.myCp, 3);
  assert.equal(unit().deploymentStatus, 'strategic-reserves');

  // 原本的錯誤：先進場，計謀就說「你沒有預備隊」。所以兩個畫面都要在進場當下問
  store().updateLiveUnit(id, { deploymentStatus: 'board' });
  assert.equal(getStratagemBlockZh(store().battle!, tau.baseline, strat), '你沒有預備隊');
  assert.match(read('src/components/BattleHUD/GuidedBattleView.tsx'), /owner=\{side\.mine\}[^>]*onArrive=\{arriveMine\} askRapidIngress=\{stages\.cp && 'mine'\}/);
  assert.match(read('src/components/BattleHUD/BattleHudPage.tsx'), /askRapidIngress="mine"[\s\S]*askRapidIngress="opponent"/);
});

test('選部隊分類：29 個陣營的每個單位剛好出現在一類，不會漏掉', () => {
  for (const f of FACTION_CATALOG) {
    const units = getFactionConfig(f.id).baseline.units.filter((u) => !u.isLegends);
    const ids = groupPickUnits(units).flatMap((g) => g.units.map((u) => u.id));
    assert.equal(ids.length, units.length, f.id);
    assert.equal(new Set(ids).size, new Set(units.map((u) => u.id)).size, f.id);
  }
  assert.equal(getPickGroupId({ role: 'Battleline', keywords: ['VEHICLE'] }), 'battleline');
  assert.equal(getPickGroupId({ role: 'Other', keywords: ['Vehicle', 'Walker'] }), 'vehicle');
});

test('選部隊一次先列幾種，已經選的一定看得到', () => {
  const units = Array.from({ length: 30 }, (_, i) => ({ id: `u${i}` }));
  assert.equal(pickPage(units, new Set()).length, PICK_PAGE);
  assert.ok(pickPage(units, new Set(['u25'])).some((u) => u.id === 'u25'));
  assert.equal(pickPage(units.slice(0, PICK_PAGE + 2), new Set()).length, PICK_PAGE + 2);
});

test('陣營規則面板和詞條的按鈕夠大', () => {
  const css = read('src/index.css');
  assert.match(css, /\.dataslate-army-widget-shell button:not\(\.underline\) \{\s*min-height: 44px;\s*min-width: 44px;/);
  assert.match(css, /\.term-hit::after \{[^}]*inset: -7px -4px;/);
});
