import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, pickDetachment } from '../src/core/builder-engine.ts';
import { FACTION_CATALOG } from '../src/core/faction-catalog.ts';
import { getFactionById, getFactionConfig } from '../src/core/faction-registry.ts';
import { describeLoadoutZh } from '../src/core/loadout-summary.ts';
import { createEmptyRoster, nameImportedRoster } from '../src/core/ready-rosters.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { PRIMARY_MISSIONS_11E } from '../src/data/mission-deck-11e.ts';
import {
  createInitialCodeChivalricState,
  fulfilCodeChivalricOath,
  isOathChosen,
  selectCodeChivalricDeed,
  selectCodeChivalricQuality,
} from '../src/factions/imperial-knights/code-chivalric-engine.ts';
import { DEFAULT_IK_ROSTER } from '../src/factions/imperial-knights/default-roster.ts';
import type { Detachment } from '../src/types/schema.ts';

test('a share code still imports with chat text around it or line breaks inside it', () => {
  const code = encodeRosterShareCode(DEFAULT_IK_ROSTER);
  const units = DEFAULT_IK_ROSTER.units.length;
  const wrapped = code.replace(/(.{60})/g, '$1\n');
  for (const text of [
    `這是我的軍表 ${code}`,
    `這是我的軍表：${code}`,
    `阿明: 明天打這隊！\n${code}\n記得帶骰子 see you`,
    `我的軍表 ${wrapped}`,
    wrapped,
    `「${code}」`,
  ]) {
    assert.equal(decodeRosterShareCode(text).units.length, units, text.slice(0, 30));
  }
  assert.throws(() => decodeRosterShareCode('明天幾點打？'), /只收本站的代碼/);
  assert.throws(() => decodeRosterShareCode(`x${'A'.repeat(3_000_000)}`));
});

test("an imported list is not called 'mine', and a name the sender chose is kept", () => {
  const sent = createEmptyRoster(getFactionConfig('orks'));
  assert.match(sent.name, /我的模型軍表$/);
  assert.match(nameImportedRoster(sent).name, /・匯入的軍表$/);
  assert.equal(nameImportedRoster({ ...sent, name: '綠潮' }).name, '綠潮');
});

test('picking a detachment always does something the player can see', () => {
  const det = (id: string, dpCost: number, exclusiveTag?: string) => ({ id, dpCost, exclusiveTag }) as Detachment;
  const [one, two, three] = [det('one', 1), det('two', 2), det('three', 3)];
  const pick = (selected: Detachment[], d: Detachment) => pickDetachment('incursion', selected, d);

  assert.deepEqual(pick([], two).ids, ['two']);
  assert.deepEqual(pick([one], det('b', 1)).ids, ['one', 'b']);
  // Over the DP limit: the new one goes in, the old one comes out
  assert.deepEqual(pick([two], det('b', 2)), { ids: ['b'], removed: [two] });
  // A small game may take a single 3 DP detachment
  assert.deepEqual(pick([two], three).ids, ['three']);
  assert.deepEqual(pick([one, three], det('b', 1)).ids.at(-1), 'b');
  assert.deepEqual(pick([det('x', 1, 'T')], det('y', 1, 'T')).ids, ['y']);
  const tooBig = pick([one], det('huge', 4));
  assert.deepEqual(tooBig.ids, ['one']);
  assert.match(tooBig.blockedZh!, /4 DP/);
});

test('the closed unit card names every weapon the player swapped in', () => {
  const missing: string[] = [];
  let checked = 0;
  const bare = (s: string) => s.replace(/\s*[（(].*$/, '');
  for (const { id } of FACTION_CATALOG) {
    for (const unit of getFactionById(id).units) {
      const base = createDefaultRosterUnit(unit);
      const names = (ru: typeof base) => {
        const l = resolveUnitLoadout(unit, ru, id);
        return new Set(
          [...l.rangedWeapons, ...l.meleeWeapons]
            .filter((e) => !e.weapon.sourceNote && e.equippedCount > 0)
            .map((e) => bare(e.weapon.nameZh ?? e.weapon.nameEn))
        );
      };
      const before = names(base);
      for (const opt of unit.wargearOptions.filter((o) => o.kind === 'weapon-swap')) {
        for (const c of opt.choices.filter((x) => x.id !== opt.defaultChoiceId)) {
          const ru = structuredClone(base);
          if (opt.scope === 'unit-wide') ru.unitWideChoices = { ...ru.unitWideChoices, [opt.id]: c.id };
          else if (ru.modelSelections[0]) ru.modelSelections[0].choices[opt.id] = c.id;
          const line = describeLoadoutZh(unit, ru, resolveUnitLoadout(unit, ru, id), id);
          for (const n of names(ru)) {
            if (before.has(n)) continue;
            checked++;
            if (!line.includes(n)) missing.push(`${id}/${unit.id}: ${n}`);
          }
        }
      }
    }
  }
  assert.ok(checked > 200, `only ${checked} swaps checked`);
  assert.deepEqual(missing, []);
});

test('the knight oath waits for the player, and old saves keep the oath they had', () => {
  const fresh = createBattleFromRoster(DEFAULT_IK_ROSTER, getFactionById('imperial-knights'));
  assert.equal(isOathChosen(fresh.codeChivalric!), false);
  assert.equal(fulfilCodeChivalricOath(fresh).cpGained, 0, 'no CP for an oath nobody swore');

  const half = selectCodeChivalricDeed(fresh, 'lay-low');
  assert.equal(isOathChosen(half.codeChivalric!), false);
  const full = selectCodeChivalricQuality(half, 'martial-valour');
  assert.equal(fulfilCodeChivalricOath(full).cpGained, 1);

  const oldSave = {
    ...createInitialCodeChivalricState(),
    selectedDeed: 'lay-low' as const,
    selectedQuality: 'martial-valour' as const,
  };
  assert.equal(isOathChosen(oldSave), true);
});

test("one word, one meaning: 先攻 is Fights First only, and names are translated one way", () => {
  for (const p of [
    'src/components/SetupWizard/SetupWizardPage.tsx',
    'src/components/BattleHUD/RematchDialog.tsx',
    'src/components/Tools/ToolsPage.tsx',
  ]) {
    assert.doesNotMatch(fs.readFileSync(p, 'utf8'), /先攻/, p);
  }
  const factionFiles = fs
    .readdirSync('src/factions', { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.(ts|json)$/.test(f));
  for (const f of factionFiles) assert.doesNotMatch(fs.readFileSync(`src/factions/${f}`, 'utf8'), /噴射背包/, f);
  for (const m of PRIMARY_MISSIONS_11E) assert.doesNotMatch(m.nameZh, /[(（]/, m.nameZh);
});
