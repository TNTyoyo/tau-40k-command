import assert from 'node:assert/strict';
import test from 'node:test';
import { isUnitEligibleForEnhancement } from '../src/core/builder-engine.ts';
import { createBattleFromRoster, getRelevantStratagems } from '../src/core/battle-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';

const enh = (faction: string, name: string) =>
  getFactionConfig(faction).detachments.flatMap((d) => d.enhancements).find((e) => e.nameEn === name)!;
const unit = (faction: string, id: string) => getFactionConfig(faction).units.find((u) => u.id === id)!;

test('Every [Upgrade] enhancement can be taken by at least one listed unit', () => {
  for (const { id } of FACTION_CATALOG) {
    for (const e of getFactionConfig(id).detachments.flatMap((d) => d.enhancements).filter((x) => x.isUpgrade)) {
      assert.ok((e.eligibleUnitIds?.length ?? 0) + (e.eligibleKeywords?.length ?? 0) > 0, `${id}: ${e.nameEn}`);
    }
  }
});

test('Detachments that name non-Characters or Epic Heroes let exactly those units take the enhancement', () => {
  const howl = enh('chaos-knights', 'Final Howl (Aura)');
  assert.equal(isUnitEligibleForEnhancement(unit('chaos-knights', 'ck-war-dog-karnivore'), howl), true);
  assert.equal(isUnitEligibleForEnhancement(unit('chaos-knights', 'ck-knight-despoiler'), howl), false);
  const damper = enh('necrons', 'Animus Damper');
  assert.equal(isUnitEligibleForEnhancement(unit('necrons', 'nec-ctan-void-dragon'), damper), true);
  assert.equal(isUnitEligibleForEnhancement(unit('necrons', 'nec-ctan-deceiver'), damper), false);
});

test("'Your Shooting phase or the Fight phase' stratagems hide in the opponent's Shooting phase only", () => {
  const { defaultRoster, baseline } = getFactionConfig('leagues-of-votann');
  const battle = createBattleFromRoster({ ...defaultRoster, selectedDetachmentIds: ['lov-mercenary-oathband'] }, baseline);
  const shown = (phase: 'shooting' | 'fight', activeTurn: 'mine' | 'opponent') =>
    getRelevantStratagems({ ...battle, phase, activeTurn }, baseline).some((s) => s.id === 'lov-st-mo-aux');
  assert.equal(shown('shooting', 'mine'), true);
  assert.equal(shown('shooting', 'opponent'), false);
  assert.equal(shown('fight', 'mine'), true);
  assert.equal(shown('fight', 'opponent'), true);
});
