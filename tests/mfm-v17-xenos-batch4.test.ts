import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { DEFAULT_AELDARI_ROSTER, STARTER_1000_AELDARI_ROSTER } from '../src/factions/aeldari/default-roster.ts';
import { DEFAULT_DRUKHARI_ROSTER, STARTER_1000_DRUKHARI_ROSTER } from '../src/factions/drukhari/default-roster.ts';
import { DEFAULT_GSC_ROSTER, STARTER_1000_GSC_ROSTER } from '../src/factions/genestealer-cults/default-roster.ts';
import { DEFAULT_VOTANN_ROSTER, STARTER_1000_VOTANN_ROSTER } from '../src/factions/leagues-of-votann/default-roster.ts';
import { DEFAULT_NEC_ROSTER, STARTER_1000_NEC_ROSTER } from '../src/factions/necrons/default-roster.ts';
import { DEFAULT_ORKS_ROSTER, STARTER_1000_ORKS_ROSTER } from '../src/factions/orks/default-roster.ts';
import { DEFAULT_TYR_ROSTER, STARTER_1000_TYR_ROSTER } from '../src/factions/tyranids/default-roster.ts';
import type { ArmyRoster, UnitDatasheet } from '../src/types/schema.ts';

function getTier(unit: UnitDatasheet | undefined, models: number) {
  assert.ok(unit, 'unit should exist');
  const tier = unit.pointsTiers.find((t) => t.models === models);
  assert.ok(tier, `${unit.id} missing ${models}-model tier`);
  return tier;
}

test('MFM v1.7 Batch 4: metadata synced & zero stale v1.6/v2.8 strings across all 7 Xenos factions', () => {
  const factionIds = [
    'aeldari',
    'drukhari',
    'necrons',
    'orks',
    'tyranids',
    'genestealer-cults',
    'leagues-of-votann',
  ] as const;

  for (const id of factionIds) {
    const cfg = getFactionConfig(id);
    assert.equal(cfg.baseline.updatedAt, '2026-12-09', `${id} updatedAt`);
    assert.match(cfg.baseline.sourceLabel ?? '', /MFM v1\.7/, `${id} sourceLabel`);
    assert.match(cfg.baseline.sourceLabel ?? '', /App v2\.9\.0/, `${id} App version`);

    const dir = path.join(process.cwd(), 'src', 'factions', id);
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      if (!fs.statSync(full).isFile()) continue;
      const content = fs.readFileSync(full, 'utf8');
      assert.doesNotMatch(content, /MFM v1\.6|App v2\.8/, `${id}/${file} still mentions v1.6 or v2.8`);
    }
  }
});

test('MFM v1.7 Batch 4: unit points, repetitionTax arrays & enhancements across 7 Xenos factions', () => {
  // Aeldari
  const ae = getFactionConfig('aeldari');
  const aeById = new Map(ae.units.map((u) => [u.id, u]));
  assert.equal(getTier(aeById.get('ae-troupe'), 5).basePoints, 75);
  assert.equal(getTier(aeById.get('ae-troupe'), 6).basePoints, 90);
  assert.equal(getTier(aeById.get('ae-troupe'), 11).basePoints, 175);
  assert.equal(getTier(aeById.get('ae-troupe'), 12).basePoints, 180);
  assert.equal(getTier(aeById.get('ae-skyweavers'), 2).basePoints, 80);
  assert.equal(getTier(aeById.get('ae-skyweavers'), 4).basePoints, 160);
  assert.equal(getTier(aeById.get('ae-corsair-voidscarred'), 10).basePoints, 125);
  assert.equal(getTier(aeById.get('ae-crimson-hunter'), 1).basePoints, 145);
  assert.equal(getTier(aeById.get('ae-striking-scorpions'), 5).basePoints, 70);
  assert.equal(getTier(aeById.get('ae-striking-scorpions'), 10).basePoints, 130);
  assert.equal(getTier(aeById.get('ae-asurmen'), 1).basePoints, 125);
  assert.equal(getTier(aeById.get('ae-eldrad-ulthran'), 1).basePoints, 110);
  assert.equal(getTier(aeById.get('ae-maugan-ra'), 1).basePoints, 90);
  assert.equal(getTier(aeById.get('ae-solitaire'), 1).basePoints, 95);
  assert.equal(getTier(aeById.get('ae-fire-prism'), 1).basePoints, 140);
  assert.deepEqual(getTier(aeById.get('ae-fire-prism'), 1).repetitionTax, [0, 0, 10]);
  assert.equal(getTier(aeById.get('ae-night-spinner'), 1).basePoints, 155);
  assert.deepEqual(getTier(aeById.get('ae-night-spinner'), 1).repetitionTax, [0, 0, 30]);
  assert.equal(getTier(aeById.get('ae-voidweaver'), 1).basePoints, 105);
  assert.equal(getTier(aeById.get('ae-warp-spiders'), 5).basePoints, 100);
  assert.deepEqual(getTier(aeById.get('ae-warp-spiders'), 5).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(aeById.get('ae-warp-spiders'), 10).basePoints, 190);
  assert.deepEqual(getTier(aeById.get('ae-warp-spiders'), 10).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(aeById.get('ae-death-jester'), 1).basePoints, 60);
  assert.equal(getTier(aeById.get('ae-shroud-runners'), 3).basePoints, 85);
  assert.equal(getTier(aeById.get('ae-swooping-hawks'), 5).basePoints, 90);
  assert.deepEqual(getTier(aeById.get('ae-swooping-hawks'), 5).repetitionTax, [0, 0, 15]);

  // Drukhari
  const dr = getFactionConfig('drukhari');
  const drById = new Map(dr.units.map((u) => [u.id, u]));
  assert.equal(getTier(drById.get('dr-voidraven-bomber'), 1).basePoints, 225);
  assert.equal(getTier(drById.get('dr-razorwing-jetfighter'), 1).basePoints, 155);
  assert.equal(getTier(drById.get('dr-kabalite-warriors'), 10).basePoints, 100);
  assert.equal(getTier(drById.get('dr-mandrakes'), 5).basePoints, 75);
  assert.deepEqual(getTier(drById.get('dr-mandrakes'), 5).repetitionTax, [0, 0, 10]);
  assert.equal(getTier(drById.get('dr-mandrakes'), 10).basePoints, 150);
  assert.deepEqual(getTier(drById.get('dr-mandrakes'), 10).repetitionTax, [0, 0, 10]);
  assert.equal(getTier(drById.get('dr-drazhar'), 1).basePoints, 80);
  assert.equal(getTier(drById.get('dr-hand-of-the-archon'), 10).basePoints, 110);
  assert.equal(getTier(drById.get('dr-scourges-carbines'), 5).basePoints, 70);
  assert.deepEqual(getTier(drById.get('dr-scourges-carbines'), 5).repetitionTax, [0, 0, 10]);

  // Necrons
  const nec = getFactionConfig('necrons');
  const necById = new Map(nec.units.map((u) => [u.id, u]));
  assert.equal(getTier(necById.get('nec-canoptek-spyders'), 1).basePoints, 60);
  assert.equal(getTier(necById.get('nec-canoptek-spyders'), 2).basePoints, 100);
  assert.equal(getTier(necById.get('nec-chronomancer'), 1).basePoints, 60);
  assert.deepEqual(getTier(necById.get('nec-chronomancer'), 1).repetitionTax, [0, 10, 10]);
  assert.equal(getTier(necById.get('nec-geomancer'), 1).basePoints, 65);
  assert.equal(getTier(necById.get('nec-hexmark-destroyer'), 1).basePoints, 65);
  assert.equal(getTier(necById.get('nec-immortals'), 10).basePoints, 120);
  assert.equal(getTier(necById.get('nec-necron-warriors'), 10).basePoints, 80);
  assert.equal(getTier(necById.get('nec-necron-warriors'), 20).basePoints, 180);
  assert.equal(getTier(necById.get('nec-canoptek-doomstalker'), 1).basePoints, 125);

  // Orks
  const ork = getFactionConfig('orks');
  const orkById = new Map(ork.units.map((u) => [u.id, u]));
  assert.equal(getTier(orkById.get('ork-gorkanaut'), 1).basePoints, 305);
  assert.equal(getTier(orkById.get('ork-morkanaut'), 1).basePoints, 325);
  assert.equal(getTier(orkById.get('ork-nobz'), 5).basePoints, 110);
  assert.deepEqual(getTier(orkById.get('ork-nobz'), 5).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(orkById.get('ork-nobz'), 10).basePoints, 220);
  assert.deepEqual(getTier(orkById.get('ork-nobz'), 10).repetitionTax, [0, 0, 20]);
  assert.equal(getTier(orkById.get('ork-squighog-boyz'), 4).basePoints, 120);
  assert.equal(getTier(orkById.get('ork-squighog-boyz'), 8).basePoints, 240);
  assert.equal(getTier(orkById.get('ork-breaka-boyz'), 6).basePoints, 110);
  assert.equal(getTier(orkById.get('ork-kommandos'), 10).basePoints, 115);
  assert.equal(getTier(orkById.get('ork-stormboyz'), 5).basePoints, 65);
  assert.equal(getTier(orkById.get('ork-stormboyz'), 10).basePoints, 130);
  assert.equal(getTier(orkById.get('ork-bannernob'), 1).basePoints, 25);
  assert.equal(getTier(orkById.get('ork-battlewagon'), 1).basePoints, 170);
  assert.equal(getTier(orkById.get('ork-big-mek-dakkarig'), 1).basePoints, 165);
  assert.deepEqual(getTier(orkById.get('ork-big-mek-dakkarig'), 1).repetitionTax, [0, 0, 25]);
  assert.equal(getTier(orkById.get('ork-gretchin'), 20).basePoints, 90);
  assert.equal(getTier(orkById.get('ork-kill-rig'), 1).basePoints, 185);
  assert.equal(getTier(orkById.get('ork-killa-kans'), 6).basePoints, 285);
  assert.equal(getTier(orkById.get('ork-mek'), 1).basePoints, 65);
  assert.equal(getTier(orkById.get('ork-nazdreg'), 1).basePoints, 175);
  assert.equal(getTier(orkById.get('ork-tankbustas'), 6).basePoints, 170);
  assert.equal(getTier(orkById.get('ork-trukk'), 1).basePoints, 70);
  assert.equal(
    ork.detachments.find((d) => d.id === 'orks-wreckas')?.enhancements.find((e) => e.id === 'enh-ork-kaptins-hat')?.points,
    35
  );
  assert.equal(
    ork.detachments.find((d) => d.id === 'orks-blitz-brigade')?.enhancements.find((e) => e.id === 'enh-ork-targetin-gizmos')?.points,
    35
  );

  // Tyranids
  const tyr = getFactionConfig('tyranids');
  const tyrById = new Map(tyr.units.map((u) => [u.id, u]));
  assert.equal(getTier(tyrById.get('tyr-harpy'), 1).basePoints, 175);
  assert.equal(getTier(tyrById.get('tyr-venomthropes'), 3).basePoints, 85);
  assert.equal(getTier(tyrById.get('tyr-venomthropes'), 6).basePoints, 140);
  assert.deepEqual(getTier(tyrById.get('tyr-norn-assimilator'), 1).repetitionTax, [0, 40, 40]);
  assert.equal(getTier(tyrById.get('tyr-exocrine'), 1).basePoints, 145);
  assert.equal(getTier(tyrById.get('tyr-genestealers'), 5).basePoints, 80);
  assert.equal(getTier(tyrById.get('tyr-genestealers'), 10).basePoints, 150);
  assert.deepEqual(getTier(tyrById.get('tyr-norn-emissary'), 1).repetitionTax, [0, 30, 30]);
  assert.equal(getTier(tyrById.get('tyr-old-one-eye'), 1).basePoints, 140);
  assert.equal(getTier(tyrById.get('tyr-broodlord'), 1).basePoints, 85);

  // Genestealer Cults
  const gsc = getFactionConfig('genestealer-cults');
  const gscById = new Map(gsc.units.map((u) => [u.id, u]));
  assert.equal(getTier(gscById.get('gsc-aberrants'), 5).basePoints, 150);
  assert.equal(getTier(gscById.get('gsc-aberrants'), 10).basePoints, 300);
  assert.equal(getTier(gscById.get('gsc-primus'), 1).basePoints, 75);
  assert.equal(getTier(gscById.get('gsc-abominant'), 1).basePoints, 95);
  assert.equal(getTier(gscById.get('gsc-purestrain-genestealers'), 5).basePoints, 80);
  assert.equal(getTier(gscById.get('gsc-purestrain-genestealers'), 10).basePoints, 150);
  assert.equal(getTier(gscById.get('gsc-patriarch'), 1).basePoints, 85);

  // Leagues of Votann
  const lov = getFactionConfig('leagues-of-votann');
  const lovById = new Map(lov.units.map((u) => [u.id, u]));
  assert.equal(getTier(lovById.get('lov-uthar-the-destined'), 1).basePoints, 80);
  assert.equal(getTier(lovById.get('lov-kahl'), 1).basePoints, 75);
  assert.equal(
    lov.detachments.find((d) => d.id === 'lov-persecution-prospect')?.enhancements.find((e) => e.id === 'lov-enh-pp-writ')?.points,
    20
  );
  assert.equal(
    lov.detachments.find((d) => d.id === 'lov-hearthfyre-arsenal')?.enhancements.find((e) => e.id === 'lov-enh-ha-vault')?.points,
    10
  );
  assert.equal(
    lov.detachments.find((d) => d.id === 'lov-hearthfyre-arsenal')?.enhancements.find((e) => e.id === 'lov-enh-ha-mantle')?.points,
    15
  );
});

test('MFM v1.7 Batch 4: all 14 Xenos starter rosters valid, 0 errors, within points cap', () => {
  const cases: Array<[string, ArmyRoster, number]> = [
    ['aeldari', STARTER_1000_AELDARI_ROSTER, 995],
    ['aeldari', DEFAULT_AELDARI_ROSTER, 1955],
    ['drukhari', STARTER_1000_DRUKHARI_ROSTER, 985],
    ['drukhari', DEFAULT_DRUKHARI_ROSTER, 1960],
    ['necrons', STARTER_1000_NEC_ROSTER, 960],
    ['necrons', DEFAULT_NEC_ROSTER, 1970],
    ['orks', STARTER_1000_ORKS_ROSTER, 985],
    ['orks', DEFAULT_ORKS_ROSTER, 1990],
    ['tyranids', STARTER_1000_TYR_ROSTER, 995],
    ['tyranids', DEFAULT_TYR_ROSTER, 1995],
    ['genestealer-cults', STARTER_1000_GSC_ROSTER, 995],
    ['genestealer-cults', DEFAULT_GSC_ROSTER, 2000],
    ['leagues-of-votann', STARTER_1000_VOTANN_ROSTER, 1000],
    ['leagues-of-votann', DEFAULT_VOTANN_ROSTER, 1980],
  ];

  for (const [factionId, roster, expectedPts] of cases) {
    const cfg = getFactionConfig(factionId as Parameters<typeof getFactionConfig>[0]);
    const res = evaluateRoster(roster, cfg.baseline);
    assert.equal(res.isValid, true, `${roster.id} invalid: ${JSON.stringify(res.issues)}`);
    assert.equal(
      res.issues.filter((i) => i.severity === 'error').length,
      0,
      `${roster.id} has errors: ${JSON.stringify(res.issues)}`
    );
    assert.equal(res.totalPoints, expectedPts, `${roster.id} expected ${expectedPts}, got ${res.totalPoints}`);
    assert.ok(res.remainingPoints >= 0, `${roster.id} over cap (remaining: ${res.remainingPoints})`);
  }
});
