import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { DEFAULT_BA_ROSTER, STARTER_1000_BA_ROSTER } from '../src/factions/blood-angels/default-roster.ts';
import { DEFAULT_BT_ROSTER, STARTER_1000_BT_ROSTER } from '../src/factions/black-templars/default-roster.ts';
import { DEFAULT_DA_ROSTER, STARTER_1000_DA_ROSTER } from '../src/factions/dark-angels/default-roster.ts';
import { DEFAULT_DW_ROSTER, STARTER_1000_DW_ROSTER } from '../src/factions/deathwatch/default-roster.ts';
import { DEFAULT_SM_ROSTER, STARTER_1000_SM_ROSTER } from '../src/factions/space-marines/default-roster.ts';
import { DEFAULT_SW_ROSTER, STARTER_1000_SW_ROSTER } from '../src/factions/space-wolves/default-roster.ts';
import { DEFAULT_UM_ROSTER, STARTER_1000_UM_ROSTER } from '../src/factions/ultramarines/default-roster.ts';
import type { ArmyRoster, UnitDatasheet } from '../src/types/schema.ts';

function getTier(unit: UnitDatasheet | undefined, models: number) {
  assert.ok(unit, 'unit should exist');
  const tier = unit.pointsTiers.find((t) => t.models === models);
  assert.ok(tier, `${unit.id} missing ${models}-model tier`);
  return tier;
}

function getChoiceDelta(unit: UnitDatasheet | undefined, optId: string, choiceId: string) {
  assert.ok(unit, 'unit should exist');
  const opt = unit.wargearOptions?.find((o) => o.id === optId);
  assert.ok(opt, `${unit.id} missing option ${optId}`);
  const ch = opt.choices.find((c) => c.id === choiceId);
  assert.ok(ch, `${unit.id}.${optId} missing choice ${choiceId}`);
  return ch.pointsDelta;
}

test('MFM v1.7 Batch 1: metadata synced across all 7 Space Marine factions', () => {
  const factionIds = [
    'space-marines',
    'ultramarines',
    'dark-angels',
    'blood-angels',
    'space-wolves',
    'black-templars',
    'deathwatch',
  ] as const;

  for (const id of factionIds) {
    const cfg = getFactionConfig(id);
    assert.equal(cfg.baseline.updatedAt, '2026-12-25', `${id} updatedAt`);
    assert.match(cfg.baseline.sourceLabel ?? '', /MFM v1\.7/, `${id} sourceLabel`);
    assert.match(cfg.baseline.sourceLabel ?? '', /App v2\.9\.0/, `${id} App version`);
  }
});

test('MFM v1.7 Batch 1: Space Marines core pool prices, repetition tax, Storm Shield +10 & enhancements', () => {
  const sm = getFactionConfig('space-marines');
  const byId = new Map(sm.units.map((u) => [u.id, u]));

  // Decreases
  assert.equal(getTier(byId.get('sm-intercessor-squad'), 5).basePoints, 80);
  assert.equal(getTier(byId.get('sm-intercessor-squad'), 10).basePoints, 150);
  assert.equal(getTier(byId.get('sm-assault-intercessor-squad'), 5).basePoints, 80);
  assert.equal(getTier(byId.get('sm-assault-intercessor-squad'), 10).basePoints, 160);
  assert.equal(getTier(byId.get('sm-assault-intercessors-jump-packs'), 5).basePoints, 90);
  assert.equal(getTier(byId.get('sm-assault-intercessors-jump-packs'), 10).basePoints, 180);
  assert.equal(getTier(byId.get('sm-land-raider-crusader'), 1).basePoints, 220);
  assert.equal(getTier(byId.get('sm-vanguard-veteran-squad-jump-packs'), 5).basePoints, 100);
  assert.equal(getTier(byId.get('sm-vanguard-veteran-squad-jump-packs'), 10).basePoints, 210);

  // Key increases & repetitionTax
  assert.equal(getTier(byId.get('sm-ancient-terminator'), 1).basePoints, 95);
  assert.equal(getTier(byId.get('sm-impulsor'), 1).basePoints, 90);
  assert.equal(getTier(byId.get('sm-iron-father-feirros'), 1).basePoints, 105);
  assert.equal(getTier(byId.get('sm-marneus-calgar'), 1).basePoints, 200);
  assert.equal(getTier(byId.get('sm-wardens-of-ultramar'), 6).basePoints, 135);
  assert.equal(getTier(byId.get('sm-roboute-guilliman'), 1).basePoints, 430);
  assert.equal(getTier(byId.get('sm-outrider-squad'), 3).basePoints, 90);
  assert.equal(getTier(byId.get('sm-outrider-squad'), 6).basePoints, 180);

  const thunderstrike = getTier(byId.get('sm-storm-speeder-thunderstrike'), 1);
  assert.equal(thunderstrike.basePoints, 155);
  assert.deepEqual(thunderstrike.repetitionTax, [0, 0, 15]);

  const hammerstrike = getTier(byId.get('sm-storm-speeder-hammerstrike'), 1);
  assert.equal(hammerstrike.basePoints, 140);
  assert.deepEqual(hammerstrike.repetitionTax, [0, 0, 15]);

  const companyHeroes = getTier(byId.get('sm-company-heroes'), 4);
  assert.equal(companyHeroes.basePoints, 135);
  assert.deepEqual(companyHeroes.repetitionTax, [0, 20]);

  assert.equal(getTier(byId.get('sm-terminator-assault-squad'), 10).basePoints, 360);
  assert.equal(getChoiceDelta(byId.get('sm-terminator-assault-squad'), 'sm-terminator-assault-squad-opt1', 'sm-terminator-assault-squad-opt1-1'), 10);
  assert.equal(getTier(byId.get('sm-terminator-squad'), 10).basePoints, 400);
  assert.equal(getTier(byId.get('sm-land-raider-redeemer'), 1).basePoints, 260);
  assert.equal(getTier(byId.get('sm-aggressor-squad'), 3).basePoints, 95);
  assert.equal(getTier(byId.get('sm-aggressor-squad'), 6).basePoints, 190);
  assert.equal(getTier(byId.get('sm-bladeguard-veteran-squad'), 3).basePoints, 95);
  assert.equal(getTier(byId.get('sm-bladeguard-veteran-squad'), 6).basePoints, 190);
  assert.equal(getTier(byId.get('sm-caanok-var'), 1).basePoints, 110);
  assert.equal(getTier(byId.get('sm-chaplain-on-bike'), 1).basePoints, 85);
  assert.equal(getTier(byId.get('sm-eradicator-squad-melta-rifles'), 3).basePoints, 110);
  assert.equal(getTier(byId.get('sm-invictor-tactical-warsuit'), 1).basePoints, 145);
  assert.equal(getTier(byId.get('sm-land-speeder'), 1).basePoints, 115);
  assert.equal(getTier(byId.get('sm-librarian-phobos'), 1).basePoints, 85);
  assert.equal(getTier(byId.get('sm-redemptor-dreadnought'), 1).basePoints, 180);
  assert.equal(getTier(byId.get('sm-repulsor-executioner'), 1).basePoints, 270);
  assert.equal(getTier(byId.get('sm-repulsor'), 1).basePoints, 200);
  assert.equal(getTier(byId.get('sm-incursor-squad'), 5).basePoints, 95);
  assert.equal(getTier(byId.get('sm-rhino'), 1).basePoints, 75);

  const assaultBrethren = sm.detachments.find((d) => d.id === 'sm-assault-brethren');
  assert.ok(assaultBrethren);
  assert.equal(assaultBrethren.enhancements.find((e) => e.id === 'enh-sm-imperiums-sword')?.points, 30);
  assert.equal(assaultBrethren.enhancements.find((e) => e.id === 'enh-sm-furious-assault')?.points, 15);
});

test('MFM v1.7 Batch 1: Chapter-specific points, repetition tax, Storm Shields & enhancements', () => {
  // Dark Angels
  const da = getFactionConfig('dark-angels');
  const daById = new Map(da.units.map((u) => [u.id, u]));
  assert.equal(getTier(daById.get('da-lion-eljonson'), 1).basePoints, 385);
  assert.equal(daById.get('da-lion-eljonson')?.stats.invuln, '4+');
  assert.equal(getTier(daById.get('da-ravenwing-darkshroud'), 1).basePoints, 110);
  assert.equal(getTier(daById.get('da-deathwing-terminator-squad'), 10).basePoints, 400);
  assert.equal(getTier(daById.get('da-ravenwing-command-squad'), 3).basePoints, 135);
  assert.deepEqual(getTier(daById.get('da-ravenwing-command-squad'), 3).repetitionTax, [0, 20]);
  assert.equal(getTier(daById.get('da-land-speeder-vengeance'), 1).basePoints, 160);
  assert.deepEqual(getTier(daById.get('da-land-speeder-vengeance'), 1).repetitionTax, [0, 0, 15]);
  assert.equal(getTier(daById.get('da-nephilim-jetfighter'), 1).basePoints, 210);

  // Blood Angels
  const ba = getFactionConfig('blood-angels');
  const baById = new Map(ba.units.map((u) => [u.id, u]));
  assert.equal(getTier(baById.get('ba-death-company-jump-packs'), 5).basePoints, 120);
  assert.equal(getTier(baById.get('ba-death-company-jump-packs'), 10).basePoints, 240);
  assert.equal(getTier(baById.get('ba-mephiston'), 1).basePoints, 160);
  assert.equal(getTier(baById.get('ba-dante'), 1).basePoints, 130);
  assert.equal(getTier(baById.get('ba-the-sanguinor'), 1).basePoints, 110);
  assert.equal(getTier(baById.get('ba-sanguinary-guard'), 3).basePoints, 135);
  assert.deepEqual(getTier(baById.get('ba-sanguinary-guard'), 3).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(baById.get('ba-sanguinary-guard'), 6).basePoints, 290);
  assert.deepEqual(getTier(baById.get('ba-sanguinary-guard'), 6).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(baById.get('ba-baal-predator'), 1).basePoints, 145);

  // Black Templars
  const bt = getFactionConfig('black-templars');
  const btById = new Map(bt.units.map((u) => [u.id, u]));
  assert.equal(getTier(btById.get('bt-sword-brethren-squad'), 4).basePoints, 105);
  assert.equal(getTier(btById.get('bt-sword-brethren-squad'), 5).basePoints, 130);
  assert.equal(getTier(btById.get('bt-sword-brethren-squad'), 9).basePoints, 235);
  assert.equal(getTier(btById.get('bt-sword-brethren-squad'), 10).basePoints, 260);
  assert.equal(getTier(btById.get('bt-castellan'), 1).basePoints, 65);
  assert.equal(getTier(btById.get('bt-chaplain-grimaldus'), 4).basePoints, 110);
  assert.equal(getTier(btById.get('bt-high-marshal-helbrecht'), 1).basePoints, 115);
  assert.equal(getTier(btById.get('bt-impulsor'), 1).basePoints, 90);
  assert.equal(getTier(btById.get('bt-repulsor'), 1).basePoints, 200);
  assert.equal(getTier(btById.get('bt-repulsor-executioner'), 1).basePoints, 270);

  // Space Wolves
  const sw = getFactionConfig('space-wolves');
  const swById = new Map(sw.units.map((u) => [u.id, u]));
  assert.equal(getTier(swById.get('sw-wulfen-storm-shields'), 5).basePoints, 130);
  assert.equal(getTier(swById.get('sw-wulfen-storm-shields'), 10).basePoints, 275);
  assert.equal(getTier(swById.get('sw-logan-grimnar'), 1).basePoints, 170);
  assert.equal(getTier(swById.get('sw-wolf-guard-terminators'), 10).basePoints, 385);
  assert.equal(getChoiceDelta(swById.get('sw-wolf-guard-terminators'), 'sw-wolf-guard-terminators-opt2', 'sw-wolf-guard-terminators-opt2-1'), 10);
  assert.equal(getTier(swById.get('sw-thunderwolf-cavalry'), 6).basePoints, 240);
  assert.equal(getChoiceDelta(swById.get('sw-thunderwolf-cavalry'), 'sw-thunderwolf-cavalry-opt2', 'sw-thunderwolf-cavalry-opt2-1'), 10);
  assert.equal(getTier(swById.get('sw-venerable-dreadnought'), 1).basePoints, 140);
  const beastslayer = sw.detachments.find((d) => d.id === 'sw-saga-of-the-beastslayer');
  assert.ok(beastslayer);
  assert.equal(beastslayer.enhancements.find((e) => e.id === 'enh-sw-wolf-touched')?.points, 25);

  // Deathwatch
  const dw = getFactionConfig('deathwatch');
  const dwById = new Map(dw.units.map((u) => [u.id, u]));
  assert.equal(getTier(dwById.get('dw-terminator-squad'), 10).basePoints, 400);
  assert.equal(getChoiceDelta(dwById.get('dw-terminator-squad'), 'dw-terminator-squad-opt1', 'dw-terminator-squad-opt1-3'), 10);

  // Ultramarines inherits SM v1.7 points
  const um = getFactionConfig('ultramarines');
  const umById = new Map(um.units.map((u) => [u.id, u]));
  assert.equal(getTier(umById.get('sm-marneus-calgar'), 1).basePoints, 200);
  assert.equal(getTier(umById.get('sm-roboute-guilliman'), 1).basePoints, 430);
  assert.equal(getTier(umById.get('sm-wardens-of-ultramar'), 6).basePoints, 135);
});

test('MFM v1.7 Batch 1: all 14 starter rosters valid, 0 errors, within 960-1000 / 1950-2000', () => {
  const cases: Array<[string, ArmyRoster, number, number]> = [
    ['space-marines', STARTER_1000_SM_ROSTER, 960, 1000],
    ['space-marines', DEFAULT_SM_ROSTER, 1950, 2000],
    ['ultramarines', STARTER_1000_UM_ROSTER, 960, 1000],
    ['ultramarines', DEFAULT_UM_ROSTER, 1950, 2000],
    ['dark-angels', STARTER_1000_DA_ROSTER, 960, 1000],
    ['dark-angels', DEFAULT_DA_ROSTER, 1950, 2000],
    ['blood-angels', STARTER_1000_BA_ROSTER, 960, 1000],
    ['blood-angels', DEFAULT_BA_ROSTER, 1950, 2000],
    ['space-wolves', STARTER_1000_SW_ROSTER, 960, 1000],
    ['space-wolves', DEFAULT_SW_ROSTER, 1950, 2000],
    ['black-templars', STARTER_1000_BT_ROSTER, 960, 1000],
    ['black-templars', DEFAULT_BT_ROSTER, 1950, 2000],
    ['deathwatch', STARTER_1000_DW_ROSTER, 960, 1000],
    ['deathwatch', DEFAULT_DW_ROSTER, 1950, 2000],
  ];

  for (const [factionId, roster, minPts, maxPts] of cases) {
    const cfg = getFactionConfig(factionId);
    const res = evaluateRoster(roster, cfg.baseline, cfg.validators);
    const errors = res.issues.filter((i) => i.severity === 'error');
    assert.equal(errors.length, 0, `${roster.id} errors: ${errors.map((e) => e.messageZh).join('; ')}`);
    assert.equal(res.isValid, true, `${roster.id} should be valid`);
    assert.ok(
      res.totalPoints >= minPts && res.totalPoints <= maxPts,
      `${roster.id} totalPoints ${res.totalPoints} out of [${minPts}, ${maxPts}]`,
    );
    assert.ok(roster.units.some((u) => u.isWarlord), `${roster.id} must have a Warlord`);
  }
});
