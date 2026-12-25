import assert from 'node:assert/strict';
import test from 'node:test';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { GLOSSARY_ENTRIES } from '../src/core/glossary-dict.ts';
import { hasUnverifiedStats, plainPendingText } from '../src/core/pending-data.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

test('Players never see the TODO marker, and hardly any pending data is left', () => {
  assert.equal(plainPendingText('強化。（// TODO: 待勘誤核對 (11E) 完整條文與點數）'), '強化。（完整條文與點數待官方確認）');
  assert.equal(plainPendingText('TODO: 待勘誤核對 (11E) 待查證：以原文為準。'), '待官方確認：以原文為準。');
  let pending = 0;
  for (const { id } of FACTION_CATALOG) {
    const cfg = getFactionConfig(id);
    const text = JSON.stringify([cfg.baseline, cfg.units, cfg.detachments, cfg.stratagems, cfg.enhancements]);
    assert.equal(/TODO|待勘誤核對/.test(text), false, id);
    pending += text.split('待官方確認').length - 1;
  }
  assert.ok(pending <= 5, `${pending} pending texts left`);
  assert.equal(/TODO/.test(JSON.stringify(GLOSSARY_ENTRIES)), false);
  // Every datasheet has been checked against the 11th edition source
  for (const { id } of FACTION_CATALOG) assert.deepEqual(getFactionConfig(id).units.filter(hasUnverifiedStats).map((u) => u.id), [], id);
});

test('Unit names carry no sales blurbs and stay distinguishable within a faction', () => {
  for (const { id } of FACTION_CATALOG) {
    const names = getFactionConfig(id).units.map((u) => u.nameZh ?? u.nameEn);
    for (const name of names) assert.equal(/[！＋]|11E|\d+ 分/.test(name), false, name);
    assert.equal(new Set(names).size, names.length, `${id}: ${names.filter((n, i) => names.indexOf(n) !== i)}`);
  }
});

test('Any replaced list can be restored, even after browsing several ready-made ones', () => {
  const s = () => useAppStore.getState();
  s().setActiveFactionId('tau');
  s().clearRoster();
  useAppStore.setState({ replacedRoster: null, readyMadeStamp: null });
  s().addUnitToRoster(getFactionConfig('tau').units[0]);
  const mine = s().roster;
  s().loadReferenceRoster(structuredClone(getFactionConfig('tau').defaultRoster));
  s().loadReadyRoster('500');
  assert.deepEqual(s().replacedRoster, mine);
  s().restoreReplacedRoster();
  assert.deepEqual(s().roster.units, mine.units);
  assert.equal(s().replacedRoster, null);
});
