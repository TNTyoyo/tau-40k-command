import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { addResolvedWeapon, countUnresolvedWeapons, getDefaultWeaponId, getResolvedIds } from '../src/core/weapon-marks.ts';
import type { LiveUnitState } from '../src/types/schema.ts';

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: globalThis.localStorage, matchMedia: () => ({ matches: true }) },
});
const { useAppStore } = await import('../src/store/useAppStore.ts');

const store = () => useAppStore.getState();
const unit = () => store().battle!.liveUnits[0];
const id = () => unit().instanceId;

beforeEach(() => {
  const cfg = getFactionConfig('tau');
  const b = createBattleFromRoster(structuredClone(cfg.starter1000Roster!), cfg.baseline);
  useAppStore.setState({ battle: b, activeFactionId: 'tau', battlesByFaction: { tau: b }, battleUndoStack: [], touchLocked: false });
});

/** What the dice card's finish button does for one weapon. */
const finish = (weaponId: string) =>
  store().asOneStep(() => {
    store().updateLiveUnit(id(), { hasShot: true });
    store().updateLiveUnit(id(), { resolvedWeaponIds: addResolvedWeapon(unit().resolvedWeaponIds, weaponId) });
  });

test('打完第一把後重開，射擊預選第二把而不是又停在第一把', () => {
  const ids = ['a', 'b', 'c'].map((x) => ({ id: x, nameEn: x }));
  assert.equal(getDefaultWeaponId('ranged', ids), 'a');
  finish('a');
  assert.equal(getDefaultWeaponId('ranged', ids, unit().resolvedWeaponIds), 'b');
  assert.equal(countUnresolvedWeapons(ids, unit().resolvedWeaponIds), 2);
  finish('b');
  finish('b');
  assert.deepEqual(unit().resolvedWeaponIds, ['a', 'b']);
  assert.equal(countUnresolvedWeapons(ids, unit().resolvedWeaponIds), 1);
  // 全打過退回第一把；近戰維持現行預設
  assert.equal(getDefaultWeaponId('ranged', ids, ['a', 'b', 'c']), '');
  assert.equal(getDefaultWeaponId('melee', ids, ['a']), '');
});

test('同一把槍的其他射擊模式一起算打過', () => {
  const weapons = [
    { id: 'pistol', nameEn: 'Bolt Pistol' },
    { id: 'focus', nameEn: 'Bolt Rifle - Focused Fire' },
    { id: 'sat', nameEn: 'Bolt Rifle - Saturation' },
    { id: 'ion', nameEn: '2x Twin Ion Rifle (Overcharge)' },
    { id: 'ion-std', nameEn: '2x Twin Ion Rifle - standard' },
  ];
  assert.equal(countUnresolvedWeapons(weapons), 3);
  assert.deepEqual(getResolvedIds(weapons, ['focus']), ['focus', 'sat']);
  assert.equal(getDefaultWeaponId('ranged', weapons, ['pistol', 'focus']), 'ion');
  assert.equal(countUnresolvedWeapons(weapons, ['pistol', 'focus', 'ion-std']), 0);
});

test('結算紀錄和標記已射擊是同一個復原步驟', () => {
  finish('a');
  assert.equal(store().battleUndoStack.length, 1);
  store().undoLastAction();
  assert.equal(unit().hasShot, false);
  assert.equal(unit().resolvedWeaponIds, undefined);
});

test('取消已射擊或已近戰會清掉該隊紀錄', () => {
  finish('a');
  store().updateLiveUnit(id(), { hasShot: false });
  assert.equal(unit().resolvedWeaponIds, undefined);
  finish('a');
  store().updateLiveUnit(id(), { hasFought: false });
  assert.equal(unit().resolvedWeaponIds, undefined);
  finish('a');
  store().recordGuidedShot(id(), { unitDisplayName: 'x', targetName: 'y', buffSummary: '', fired: false });
  assert.equal(unit().resolvedWeaponIds, undefined);
});

test('換階段和換回合清掉紀錄', () => {
  const changes = {
    advancePhase: () => store().advancePhase(),
    setPhaseDirect: () => store().setPhaseDirect('fight'),
    switchToOpponentTurn: () => store().switchToOpponentTurn(),
    switchToMyTurn: () => {
      useAppStore.setState({ battle: { ...store().battle!, activeTurn: 'opponent' } });
      store().switchToMyTurn();
    },
  };
  for (const [name, change] of Object.entries(changes)) {
    finish('a');
    change();
    assert.equal(unit().resolvedWeaponIds, undefined, name);
    useAppStore.setState({ battle: { ...store().battle!, phase: 'shooting', activeTurn: 'mine' } });
  }
});

test('換階段連對手那一軍的紀錄也清掉', () => {
  const cfg = getFactionConfig('tau');
  const b = createBattleFromRoster(structuredClone(cfg.starter1000Roster!), cfg.baseline);
  const marked: LiveUnitState = { ...b.liveUnits[0], resolvedWeaponIds: ['a'] };
  const slot = { liveUnits: [marked] } as never;
  useAppStore.setState({ battle: { ...b, players: { A: slot, B: slot } } });
  store().setPhaseDirect('fight');
  assert.equal(store().battle!.players!.B.liveUnits[0].resolvedWeaponIds, undefined);
});

test('紀錄撐得過存檔，沒有這個欄位的舊存檔照常使用', () => {
  assert.equal(unit().resolvedWeaponIds, undefined);
  assert.equal(getDefaultWeaponId('ranged', [{ id: 'a', nameEn: 'a' }], unit().resolvedWeaponIds), 'a');
  finish('a');
  const options = useAppStore.persist.getOptions();
  const saved = JSON.parse(JSON.stringify(options.partialize!(store())));
  const restored = options.merge!(saved, store()) as ReturnType<typeof store>;
  assert.deepEqual(restored.battle!.liveUnits[0].resolvedWeaponIds, ['a']);
});

test('按「上一步」再回到同一階段，打過的紀錄還在（傷害沒退，不能再打一次）', () => {
  store().setPhaseDirect('shooting');
  finish('a');
  store().setPhaseDirect('movement');
  assert.equal(unit().hasShot, false);
  store().advancePhase();
  assert.equal(unit().hasShot, true);
  assert.deepEqual(unit().resolvedWeaponIds, ['a']);
  // 往後走到別的階段再退回來也一樣
  store().advancePhase();
  assert.equal(unit().resolvedWeaponIds, undefined);
  store().setPhaseDirect('shooting');
  assert.deepEqual(unit().resolvedWeaponIds, ['a']);
});

test('取消已射擊後再倒退回來，不會又變回已射擊', () => {
  store().setPhaseDirect('shooting');
  finish('a');
  store().setPhaseDirect('movement');
  store().setPhaseDirect('shooting');
  store().updateLiveUnit(id(), { hasShot: false });
  store().setPhaseDirect('movement');
  store().setPhaseDirect('shooting');
  assert.equal(unit().hasShot, false);
  assert.equal(unit().resolvedWeaponIds, undefined);
});

test('換回合後，上一回合的紀錄不會跑回來', () => {
  store().setPhaseDirect('shooting');
  finish('a');
  store().setPhaseDirect('movement');
  store().switchToOpponentTurn();
  store().setPhaseDirect('shooting');
  assert.equal(unit().hasShot, false);
  assert.equal(unit().resolvedWeaponIds, undefined);
});
