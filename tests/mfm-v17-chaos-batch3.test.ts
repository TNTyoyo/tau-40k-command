import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { DEFAULT_CD_ROSTER, STARTER_1000_CD_ROSTER } from '../src/factions/chaos-daemons/default-roster.ts';
import { DEFAULT_CK_ROSTER, STARTER_1000_CK_ROSTER } from '../src/factions/chaos-knights/default-roster.ts';
import { DEFAULT_CSM_ROSTER, STARTER_1000_CSM_ROSTER } from '../src/factions/chaos-space-marines/default-roster.ts';
import { DEFAULT_DG_ROSTER, STARTER_1000_DG_ROSTER } from '../src/factions/death-guard/default-roster.ts';
import { DEFAULT_EC_ROSTER, STARTER_1000_EC_ROSTER } from '../src/factions/emperors-children/default-roster.ts';
import { DEFAULT_TS_ROSTER, STARTER_1000_TS_ROSTER } from '../src/factions/thousand-sons/default-roster.ts';
import { DEFAULT_WE_ROSTER, STARTER_1000_WE_ROSTER } from '../src/factions/world-eaters/default-roster.ts';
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

test('MFM v1.7 Batch 3: metadata synced across all 7 Chaos factions', () => {
  const factionIds = [
    'chaos-space-marines',
    'death-guard',
    'thousand-sons',
    'world-eaters',
    'emperors-children',
    'chaos-daemons',
    'chaos-knights',
  ] as const;

  for (const id of factionIds) {
    const cfg = getFactionConfig(id);
    assert.equal(cfg.baseline.updatedAt, '2026-12-25', `${id} updatedAt`);
    assert.match(cfg.baseline.sourceLabel ?? '', /MFM v1\.7/, `${id} sourceLabel`);
    assert.match(cfg.baseline.sourceLabel ?? '', /App v2\.9\.0/, `${id} App version`);
  }
});

test('MFM v1.7 Batch 3: key points, repetitionTax, Defiler Hades Lascannon & enhancements across 7 Chaos factions', () => {
  // CSM
  const csm = getFactionConfig('chaos-space-marines');
  const csmById = new Map(csm.units.map((u) => [u.id, u]));
  assert.equal(getTier(csmById.get('csm-chosen'), 5).basePoints, 130);
  assert.equal(getTier(csmById.get('csm-chosen'), 10).basePoints, 260);
  assert.equal(getTier(csmById.get('csm-heldrake'), 1).basePoints, 155);
  assert.equal(getTier(csmById.get('csm-red-corsairs-raiders'), 5).basePoints, 110);
  assert.equal(getTier(csmById.get('csm-red-corsairs-raiders'), 10).basePoints, 200);
  assert.equal(getTier(csmById.get('csm-legionaries'), 5).basePoints, 85);
  assert.equal(getTier(csmById.get('csm-legionaries'), 10).basePoints, 165);
  assert.equal(getTier(csmById.get('csm-raptors'), 5).basePoints, 105);
  assert.equal(getTier(csmById.get('csm-raptors'), 10).basePoints, 210);
  assert.equal(getTier(csmById.get('csm-warp-talons'), 5).basePoints, 115);
  assert.equal(getTier(csmById.get('csm-chaos-lord-with-jump-pack'), 1).basePoints, 75);
  assert.equal(getTier(csmById.get('csm-chaos-predator-annihilator'), 1).basePoints, 130);
  assert.equal(getTier(csmById.get('csm-chaos-predator-destructor'), 1).basePoints, 135);
  assert.equal(getTier(csmById.get('csm-chaos-vindicator'), 1).basePoints, 170);
  assert.equal(getTier(csmById.get('csm-haarken-worldclaimer'), 1).basePoints, 85);
  assert.equal(getTier(csmById.get('csm-havocs'), 5).basePoints, 125);
  assert.equal(getTier(csmById.get('csm-master-of-executions'), 1).basePoints, 65);
  assert.equal(getTier(csmById.get('csm-masters-of-the-maelstrom'), 5).basePoints, 140);
  assert.equal(getTier(csmById.get('csm-obliterators'), 2).basePoints, 150);
  assert.equal(getTier(csmById.get('csm-possessed'), 5).basePoints, 120);
  assert.equal(getTier(csmById.get('csm-chaos-bikers'), 3).basePoints, 75);
  assert.equal(getTier(csmById.get('csm-cypher'), 1).basePoints, 90);
  assert.equal(getChoiceDelta(csmById.get('csm-defiler'), 'csm-defiler-opt3', 'csm-defiler-opt3-1'), 10);
  assert.deepEqual(getTier(csmById.get('csm-chaos-terminator-squad'), 5).repetitionTax, [0, 0, 40]);
  assert.equal(getTier(csmById.get('csm-chaos-terminator-squad'), 10).basePoints, 390);
  assert.deepEqual(getTier(csmById.get('csm-chaos-terminator-squad'), 10).repetitionTax, [0, 0, 40]);
  assert.equal(getTier(csmById.get('csm-chaos-rhino'), 1).basePoints, 75);

  // Death Guard
  const dg = getFactionConfig('death-guard');
  const dgById = new Map(dg.units.map((u) => [u.id, u]));
  assert.equal(getTier(dgById.get('dg-daemon-prince-of-nurgle'), 1).basePoints, 170);
  assert.equal(getChoiceDelta(dgById.get('dg-defiler'), 'dg-defiler-opt3', 'dg-defiler-opt3-1'), 10);
  assert.equal(getTier(dgById.get('dg-blightlord-terminators'), 10).basePoints, 390);
  assert.equal(getTier(dgById.get('dg-malignant-plaguecaster'), 1).basePoints, 75);
  assert.equal(getTier(dgById.get('dg-mortarion'), 1).basePoints, 390);
  assert.equal(getTier(dgById.get('dg-plague-marines'), 5).basePoints, 100);
  assert.equal(getTier(dgById.get('dg-plague-marines'), 10).basePoints, 190);
  assert.equal(getTier(dgById.get('dg-typhus'), 1).basePoints, 105);
  assert.equal(getTier(dgById.get('dg-chaos-rhino'), 1).basePoints, 85);
  assert.equal(getTier(dgById.get('dg-myphitic-blight-haulers'), 1).basePoints, 105);
  assert.equal(getTier(dgById.get('dg-poxwalkers'), 20).basePoints, 140);
  assert.equal(dg.detachments.find((d) => d.id === 'dg-champions-of-contagion')?.enhancements.find((e) => e.id === 'dg-enh-cornucophagus')?.points, 20);
  assert.equal(dg.detachments.find((d) => d.id === 'dg-paragons-of-putrescence')?.enhancements.find((e) => e.id === 'dg-enh-host-of-the-hybridised-pox')?.points, 25);
  assert.equal(dg.detachments.find((d) => d.id === 'dg-paragons-of-putrescence')?.enhancements.find((e) => e.id === 'dg-enh-rejuvenating-swarm')?.points, 30);

  // Thousand Sons
  const ts = getFactionConfig('thousand-sons');
  const tsById = new Map(ts.units.map((u) => [u.id, u]));
  assert.equal(getTier(tsById.get('ts-rubric-marines'), 5).basePoints, 105);
  assert.deepEqual(getTier(tsById.get('ts-rubric-marines'), 5).repetitionTax, [0, 0, 0, 10]);
  assert.equal(getTier(tsById.get('ts-rubric-marines'), 10).basePoints, 190);
  assert.equal(getTier(tsById.get('ts-heldrake'), 1).basePoints, 160);
  assert.equal(getTier(tsById.get('ts-magnus-the-red'), 1).basePoints, 440);
  assert.equal(getTier(tsById.get('ts-ahriman'), 1).basePoints, 95);
  assert.equal(getTier(tsById.get('ts-chaos-vindicator'), 1).basePoints, 175);
  assert.equal(getTier(tsById.get('ts-daemon-prince-wings'), 1).basePoints, 160);
  assert.equal(getTier(tsById.get('ts-exalted-sorcerer-disc'), 1).basePoints, 85);
  assert.equal(getTier(tsById.get('ts-helbrute'), 1).basePoints, 100);
  assert.equal(getTier(tsById.get('ts-scarab-occult-terminators'), 5).basePoints, 190);
  assert.equal(getTier(tsById.get('ts-infernal-master'), 1).basePoints, 100);
  assert.equal(getTier(tsById.get('ts-sorcerer'), 1).basePoints, 95);
  assert.equal(getTier(tsById.get('ts-daemon-prince'), 1).basePoints, 185);
  assert.equal(ts.detachments.find((d) => d.id === 'ts-changehost-of-deceit')?.enhancements.find((e) => e.id === 'ts-enh-cd-savant')?.points, 15);
  assert.equal(ts.detachments.find((d) => d.id === 'ts-grand-coven')?.enhancements.find((e) => e.id === 'ts-enh-gc-lore')?.points, 15);
  assert.equal(ts.detachments.find((d) => d.id === 'ts-rubricae-phalanx')?.enhancements.find((e) => e.id === 'ts-enh-rp-stave')?.points, 15);
  assert.equal(ts.detachments.find((d) => d.id === 'ts-ritual-of-regeneration')?.enhancements.find((e) => e.id === 'ts-enh-ror-curse')?.points, 30);

  // World Eaters
  const we = getFactionConfig('world-eaters');
  const weById = new Map(we.units.map((u) => [u.id, u]));
  assert.equal(getTier(weById.get('we-daemon-prince'), 1).basePoints, 180);
  assert.equal(getTier(weById.get('we-heldrake'), 1).basePoints, 155);
  assert.equal(getTier(weById.get('we-angron'), 1).basePoints, 350);
  assert.equal(getTier(weById.get('we-exalted-eightbound'), 3).basePoints, 135);
  assert.deepEqual(getTier(weById.get('we-exalted-eightbound'), 3).repetitionTax, [0, 0, 15]);
  assert.equal(getTier(weById.get('we-exalted-eightbound'), 6).basePoints, 270);
  assert.equal(getTier(weById.get('we-forgefiend'), 1).basePoints, 150);
  assert.equal(getTier(weById.get('we-khorne-berzerkers'), 10).basePoints, 180);
  assert.equal(getTier(weById.get('we-khorne-berzerkers'), 20).basePoints, 340);
  assert.equal(getTier(weById.get('we-lord-on-juggernaut'), 1).basePoints, 105);
  assert.equal(getTier(weById.get('we-chaos-rhino'), 1).basePoints, 80);

  // Emperor's Children
  const ec = getFactionConfig('emperors-children');
  const ecById = new Map(ec.units.map((u) => [u.id, u]));
  assert.equal(getTier(ecById.get('ec-fulgrim'), 1).basePoints, 315);
  assert.equal(getTier(ecById.get('ec-heldrake'), 1).basePoints, 155);
  assert.equal(getTier(ecById.get('ec-daemon-prince-wings'), 1).basePoints, 190);
  assert.equal(getTier(ecById.get('ec-daemonettes'), 10).basePoints, 90);
  assert.equal(getTier(ecById.get('ec-fiends'), 6).basePoints, 180);
  assert.equal(getTier(ecById.get('ec-noise-marines'), 6).basePoints, 150);
  assert.equal(getTier(ecById.get('ec-infractors'), 5).basePoints, 90);
  assert.equal(getTier(ecById.get('ec-chaos-rhino'), 1).basePoints, 75);

  // Chaos Daemons
  const cd = getFactionConfig('chaos-daemons');
  const cdById = new Map(cd.units.map((u) => [u.id, u]));
  assert.equal(getTier(cdById.get('cd-kairos-fateweaver'), 1).basePoints, 285);
  assert.equal(getTier(cdById.get('cd-plague-drones'), 3).basePoints, 100);
  assert.equal(getTier(cdById.get('cd-plague-drones'), 6).basePoints, 200);
  assert.equal(getTier(cdById.get('cd-contorted-epitome'), 1).basePoints, 100);
  assert.deepEqual(getTier(cdById.get('cd-contorted-epitome'), 1).repetitionTax, [0, 0, 10]);
  assert.equal(getTier(cdById.get('cd-daemon-prince-wings'), 1).basePoints, 175);
  assert.equal(getTier(cdById.get('cd-bloodletters'), 10).basePoints, 100);
  assert.equal(getTier(cdById.get('cd-bloodmaster'), 1).basePoints, 55);
  assert.equal(getTier(cdById.get('cd-bloodthirster'), 1).basePoints, 310);
  assert.equal(getTier(cdById.get('cd-blue-horrors'), 10).basePoints, 115);
  assert.equal(getTier(cdById.get('cd-burning-chariot'), 1).basePoints, 105);
  assert.equal(getTier(cdById.get('cd-daemonettes'), 10).basePoints, 90);
  assert.equal(getTier(cdById.get('cd-fiends'), 6).basePoints, 180);
  assert.equal(getTier(cdById.get('cd-great-unclean-one'), 1).basePoints, 255);
  assert.equal(getTier(cdById.get('cd-lord-of-change'), 1).basePoints, 310);
  assert.equal(getTier(cdById.get('cd-plaguebearers'), 10).basePoints, 105);
  assert.equal(getTier(cdById.get('cd-rotigus'), 1).basePoints, 270);
  assert.equal(getTier(cdById.get('cd-the-changeling'), 1).basePoints, 95);
  assert.equal(getTier(cdById.get('cd-the-masque'), 1).basePoints, 85);
  assert.equal(getTier(cdById.get('cd-nurglings'), 3).basePoints, 40);
  assert.equal(getTier(cdById.get('cd-daemon-prince'), 1).basePoints, 190);

  // Chaos Knights
  const ck = getFactionConfig('chaos-knights');
  const ckById = new Map(ck.units.map((u) => [u.id, u]));
  assert.equal(ck.detachments.find((d) => d.id === 'ck-lords-of-dread')?.enhancements.find((e) => e.id === 'ck-enh-ld-cel')?.points, 25);
  assert.equal(ck.detachments.find((d) => d.id === 'ck-lords-of-dread')?.enhancements.find((e) => e.id === 'ck-enh-ld-dark')?.points, 30);
  assert.equal(ck.detachments.find((d) => d.id === 'ck-infernal-lance')?.enhancements.find((e) => e.id === 'ck-enh-il-eng')?.points, 25);
  assert.equal(ck.detachments.find((d) => d.id === 'ck-traitoris-lance')?.enhancements.find((e) => e.id === 'ck-enh-tl-herald')?.points, 20);
  assert.equal(getTier(ckById.get('ck-knight-tyrant'), 1).basePoints, 400);
});

test('MFM v1.7 Batch 3: all 14 Chaos starter rosters valid, 0 errors, within 970-1000 / 1970-2000', () => {
  const cases: Array<[string, ArmyRoster, number, number]> = [
    ['chaos-space-marines', STARTER_1000_CSM_ROSTER, 970, 1000],
    ['chaos-space-marines', DEFAULT_CSM_ROSTER, 1970, 2000],
    ['death-guard', STARTER_1000_DG_ROSTER, 970, 1000],
    ['death-guard', DEFAULT_DG_ROSTER, 1970, 2000],
    ['thousand-sons', STARTER_1000_TS_ROSTER, 970, 1000],
    ['thousand-sons', DEFAULT_TS_ROSTER, 1970, 2000],
    ['world-eaters', STARTER_1000_WE_ROSTER, 970, 1000],
    ['world-eaters', DEFAULT_WE_ROSTER, 1970, 2000],
    ['emperors-children', STARTER_1000_EC_ROSTER, 970, 1000],
    ['emperors-children', DEFAULT_EC_ROSTER, 1970, 2000],
    ['chaos-daemons', STARTER_1000_CD_ROSTER, 970, 1000],
    ['chaos-daemons', DEFAULT_CD_ROSTER, 1970, 2000],
    ['chaos-knights', STARTER_1000_CK_ROSTER, 970, 1000],
    ['chaos-knights', DEFAULT_CK_ROSTER, 1970, 2000],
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
