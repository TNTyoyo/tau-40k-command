import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateQuickAttack11e } from '../src/core/math-engine.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { WeaponProfile } from '../src/types/schema.ts';

test('Novice Slimming #1: Global noviceMode defaults to true and toggles cleanly in store', () => {
  const initial = useAppStore.getState();
  assert.equal(initial.noviceMode, true, 'noviceMode must default to true for first-time users');

  initial.setNoviceMode(false);
  assert.equal(useAppStore.getState().noviceMode, false);

  useAppStore.getState().setNoviceMode(true);
  assert.equal(useAppStore.getState().noviceMode, true);
});

test('Novice Slimming #2: Melee weapons ignore Cover and never worsen WS or emit Cover tags in math-engine', () => {
  const meleeWeapon: WeaponProfile = {
    id: 'test-power-klaw',
    nameEn: 'Power Klaw',
    nameZh: '動力爪',
    type: 'melee',
    range: 'Melee',
    attacks: '4',
    skill: '3+',
    strength: 10,
    ap: -2,
    damage: '2',
    keywords: [],
  };

  const withCover = calculateQuickAttack11e({
    weapon: meleeWeapon,
    weaponCount: 1,
    targetToughness: 4,
    targetSave: 3,
    targetWounds: 2,
    targetModels: 5,
    hasCover: true,
    isGuided: false,
    observerHasMarkerlight: true,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
    extraKeywords: ['IGNORES COVER'],
  });

  assert.equal(withCover.effectiveSkill, '3+', 'Melee WS must NEVER be worsened by Cover');
  assert.equal(
    withCover.activeTags.some((t) => t.includes('掩體')),
    false,
    `Melee attack must never emit Cover tags, got: ${withCover.activeTags.join(', ')}`
  );
});
