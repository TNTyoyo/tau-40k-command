import test from 'node:test';
import assert from 'node:assert/strict';
import { getFactionById } from '../src/core/faction-registry.ts';
import {
  findGlossaryEntry,
  formatKeywordZh,
  formatRoleZh,
} from '../src/core/glossary-dict.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import type { RosterUnit } from '../src/types/schema.ts';

const tau = getFactionById('tau');

test('Wahapedia 11e Coldstar rules: allows 4x Fusion, allows Shield + both Support Systems, blocks 2x Airburst, Battlesuit Fists A=3', () => {
  const coldstar = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const fists = coldstar.meleeWeapons.find((w) => w.nameEn.toLowerCase().includes('battlesuit fists'))!;
  assert.equal(fists.attacks, '3', 'Battlesuit fists must have A=3 per 11e Wahapedia datasheet');

  // 1. 4x Fusion Blaster -> legal
  const quadFusion: RosterUnit = {
    instanceId: 'cs-4f',
    unitId: 'tau-coldstar',
    modelCount: 1,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: [
      {
        modelIndex: 1,
        label: '冷星 #1',
        choices: {
          'opt-cs-hp-1': 'cs-fusion',
          'opt-cs-hp-2': 'cs-fusion',
          'opt-cs-hp-3': 'cs-fusion',
          'opt-cs-hp-4': 'cs-fusion',
        },
      },
    ],
    selectedDrones: ['shield', 'shield'],
  };
  const quadRes = resolveUnitLoadout(coldstar, quadFusion, 'tau');
  assert.equal(quadRes.issues.length, 0);
  const fusionEntry = quadRes.rangedWeapons.find((e) => e.weapon.id === 'cs-w-fusion')!;
  assert.equal(fusionEntry.equippedCount, 4);

  // 2. Cyclic Ion Blaster + Shield Generator + Battlesuit Support System + Weapon Support System -> legal
  const supportBuild: RosterUnit = {
    ...quadFusion,
    instanceId: 'cs-sup',
    modelSelections: [
      {
        modelIndex: 1,
        label: '冷星 #1',
        choices: {
          'opt-cs-hp-1': 'cs-cyclic',
          'opt-cs-hp-2': 'cs-shield-gen',
          'opt-cs-hp-3': 'cs-bss',
          'opt-cs-hp-4': 'cs-wss',
        },
      },
    ],
  };
  const supRes = resolveUnitLoadout(coldstar, supportBuild, 'tau');
  assert.equal(supRes.issues.length, 0);
  assert.equal(supRes.effectiveInvuln, '4+');
  assert.ok(supRes.rangedWeapons.some((e) => e.weapon.id === 'cs-w-cyclic-std'));
  assert.ok(supRes.rangedWeapons.some((e) => e.weapon.id === 'cs-w-cyclic'));

  // 3. 2x Airbursting Fragmentation Projector -> MUST be blocked (has * no-duplicate rule)
  const dupAirburst: RosterUnit = {
    ...quadFusion,
    instanceId: 'cs-ab',
    modelSelections: [
      {
        modelIndex: 1,
        label: '冷星 #1',
        choices: {
          'opt-cs-hp-1': 'cs-airburst',
          'opt-cs-hp-2': 'cs-airburst',
          'opt-cs-hp-3': 'cs-fusion',
          'opt-cs-hp-4': 'cs-fusion',
        },
      },
    ],
  };
  const abRes = resolveUnitLoadout(coldstar, dupAirburst, 'tau');
  assert.ok(
    abRes.issues.some((i) => i.code === 'WARGEAR_MAX_PER_MODEL'),
    '2x Airbursting Fragmentation Projector must trigger WARGEAR_MAX_PER_MODEL'
  );
});

test('100% of unit roles, unit keywords, and weapon keywords in tau.json translate to Chinese and open clickable glossary annotations', () => {
  for (const u of tau.units) {
    assert.match(formatRoleZh(u.role), /[\u4e00-\u9fff]/, `Role "${u.role}" should translate to Chinese`);
    for (const kw of u.keywords) {
      const zh = formatKeywordZh(kw);
      assert.match(zh, /[\u4e00-\u9fff]/, `Unit keyword "${kw}" -> "${zh}" must be Chinese`);
      assert.ok(findGlossaryEntry(kw), `Unit keyword "${kw}" must have a clickable glossary entry`);
    }
    for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
      for (const kw of w.keywords) {
        const zh = formatKeywordZh(kw);
        assert.match(zh, /[\u4e00-\u9fff]/, `Weapon keyword "${kw}" -> "${zh}" must be Chinese`);
        assert.ok(findGlossaryEntry(kw), `Weapon keyword "${kw}" must have a clickable glossary entry`);
      }
    }
  }
});
