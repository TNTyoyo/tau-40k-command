import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getDefaultWeaponId } from '../src/core/weapon-marks.ts';

// 卡迪安突擊兵：雷射手槍只有 1 人拿、排在清單最前面，九人份的雷射步槍不能藏在選單裡
const cadians = [
  { id: 'laspistol', nameEn: 'Laspistol', count: 1, keywords: ['CLOSE-QUARTERS'] },
  { id: 'lasgun', nameEn: 'Lasgun', count: 9, keywords: ['RAPID FIRE 1'] },
];

test('擲骰卡預選拿的人最多的主武器，不是清單第一把手槍', () => {
  assert.equal(getDefaultWeaponId('ranged', cadians), 'lasgun');
  assert.equal(getDefaultWeaponId('ranged', cadians, ['lasgun']), 'laspistol');
});

test('手槍和步槍一樣多時先挑步槍', () => {
  const marines = [
    { id: 'pistol', nameEn: 'Bolt Pistol', count: 10, keywords: ['PISTOL'] },
    { id: 'rifle', nameEn: 'Bolt Rifle', count: 10, keywords: [] },
  ];
  assert.equal(getDefaultWeaponId('ranged', marines), 'rifle');
});

test('只有手槍時照拿的人數挑，同數量照原順序', () => {
  const pistols = [
    { id: 'plasma', nameEn: 'Plasma Pistol', count: 1, keywords: ['PISTOL'] },
    { id: 'heavy', nameEn: 'Heavy Bolt Pistol', count: 4, keywords: ['PISTOL'] },
  ];
  assert.equal(getDefaultWeaponId('ranged', pistols), 'heavy');
  assert.equal(getDefaultWeaponId('ranged', [{ id: 'a', nameEn: 'A' }, { id: 'b', nameEn: 'B' }]), 'a');
});

test('同一把武器有危險模式時預選安全的那種', () => {
  const smite = [
    { id: 'pistol', nameEn: 'Bolt Pistol', count: 1, keywords: ['PISTOL'] },
    { id: 'focused', nameEn: 'Smite - Focused Witchfire', count: 1, keywords: ['HAZARDOUS', 'PSYCHIC'] },
    { id: 'witch', nameEn: 'Smite - Witchfire', count: 1, keywords: ['PSYCHIC'] },
  ];
  assert.equal(getDefaultWeaponId('ranged', smite), 'witch');
});
