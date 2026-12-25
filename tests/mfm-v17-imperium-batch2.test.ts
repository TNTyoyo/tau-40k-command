import assert from 'node:assert/strict';
import test from 'node:test';

import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { DEFAULT_AS_ROSTER, STARTER_1000_AS_ROSTER } from '../src/factions/adepta-sororitas/default-roster.ts';
import { DEFAULT_CUSTODES_ROSTER, STARTER_1000_CUSTODES_ROSTER } from '../src/factions/custodes/default-roster.ts';
import { DEFAULT_ADMECH_ROSTER, STARTER_1000_ADMECH_ROSTER } from '../src/factions/adeptus-mechanicus/default-roster.ts';
import { DEFAULT_AM_ROSTER, STARTER_1000_AM_ROSTER } from '../src/factions/astra-militarum/default-roster.ts';
import { DEFAULT_GK_ROSTER, STARTER_1000_GK_ROSTER } from '../src/factions/grey-knights/default-roster.ts';
import { DEFAULT_IA_ROSTER, STARTER_1000_IA_ROSTER } from '../src/factions/imperial-agents/default-roster.ts';
import { DEFAULT_IK_ROSTER, STARTER_1000_IK_ROSTER } from '../src/factions/imperial-knights/default-roster.ts';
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

test('MFM v1.7 Batch 2: metadata synced across all 7 Imperium factions', () => {
  const factionIds = [
    'adepta-sororitas',
    'adeptus-custodes',
    'adeptus-mechanicus',
    'astra-militarum',
    'grey-knights',
    'imperial-agents',
    'imperial-knights',
  ] as const;

  for (const id of factionIds) {
    const cfg = getFactionConfig(id);
    assert.equal(cfg.baseline.updatedAt, '2026-12-25', `${id} updatedAt`);
    assert.match(cfg.baseline.sourceLabel ?? '', /MFM v1\.7/, `${id} sourceLabel`);
    assert.match(cfg.baseline.sourceLabel ?? '', /App v2\.9\.0/, `${id} App version`);
  }
});

test('MFM v1.7 Batch 2: Adepta Sororitas, Custodes, AdMech, Guard, GK, IA, IK prices & App v2.9.0 Combi-weapon', () => {
  // Adepta Sororitas
  const as = getFactionConfig('adepta-sororitas');
  const asById = new Map(as.units.map((u) => [u.id, u]));
  assert.equal(getTier(asById.get('as-dialogus'), 1).basePoints, 30);
  assert.equal(getTier(asById.get('as-dogmata'), 1).basePoints, 35);
  assert.equal(getTier(asById.get('as-imagifier'), 1).basePoints, 45);
  assert.equal(getTier(asById.get('as-saint-celestine'), 3).basePoints, 125);
  assert.equal(getTier(asById.get('as-morvenn-vahl'), 1).basePoints, 245);
  assert.equal(getTier(asById.get('as-intranzia-fraye'), 1).basePoints, 155);
  assert.equal(getTier(asById.get('as-paragon-warsuits'), 3).basePoints, 185);
  assert.equal(getChoiceDelta(asById.get('as-paragon-warsuits'), 'as-paragon-warsuits-opt3', 'as-paragon-warsuits-opt3-2'), 5);
  assert.equal(getTier(asById.get('as-triumph-of-st-katherine'), 1).basePoints, 260);
  assert.equal(getTier(asById.get('as-castigator'), 1).basePoints, 175);
  assert.equal(getTier(asById.get('as-dominion-squad'), 10).basePoints, 100);
  assert.equal(getTier(asById.get('as-immolator'), 1).basePoints, 110);
  assert.equal(getTier(asById.get('as-mortifiers'), 2).basePoints, 140);
  assert.equal(getTier(asById.get('as-repentia-squad'), 10).basePoints, 150);
  assert.equal(getTier(asById.get('as-sororitas-rhino'), 1).basePoints, 75);
  assert.equal(getTier(asById.get('as-exorcist'), 1).basePoints, 180);
  assert.equal(
    as.detachments
      .find((d) => d.id === 'as-chorus-of-condemnation')
      ?.enhancements.find((e) => e.id === 'as-enh-coc-symphonic-payload')?.points,
    15,
  );
  for (const uid of ['as-battle-sisters-squad', 'as-dominion-squad', 'as-retributor-squad']) {
    const combi = asById.get(uid)?.rangedWeapons.find((w) => /combi/i.test(w.nameEn));
    assert.ok(combi, `${uid} combi`);
    assert.equal(combi.strength, 5);
    assert.equal(combi.ap, -1);
  }

  // Adeptus Custodes
  const cust = getFactionConfig('adeptus-custodes');
  const custById = new Map(cust.units.map((u) => [u.id, u]));
  assert.equal(getTier(custById.get('cust-venatari-destroyers'), 3).basePoints, 230);
  assert.equal(getTier(custById.get('cust-aquilon-gauntlets'), 3).basePoints, 270);
  assert.equal(getTier(custById.get('cust-aquilon-talons'), 3).basePoints, 260);
  assert.equal(getTier(custById.get('cust-coronus-grav-carrier'), 1).basePoints, 210);
  assert.equal(getTier(custById.get('cust-blade-champion'), 1).basePoints, 165);
  assert.equal(getTier(custById.get('cust-custodian-guard'), 3).basePoints, 230);
  assert.equal(getTier(custById.get('cust-sentinel-guard'), 3).basePoints, 230);
  assert.equal(getTier(custById.get('cust-wardens'), 2).basePoints, 190);
  assert.deepEqual(getTier(custById.get('cust-wardens'), 2).repetitionTax, [0, 0, 30]);
  assert.equal(getTier(custById.get('cust-wardens'), 3).basePoints, 285);
  assert.deepEqual(getTier(custById.get('cust-wardens'), 3).repetitionTax, [0, 0, 30]);
  assert.equal(getTier(custById.get('cust-gyrfalcon-jetbikes'), 2).basePoints, 250);
  assert.deepEqual(getTier(custById.get('cust-gyrfalcon-jetbikes'), 2).repetitionTax, [0, 0, 30]);
  assert.equal(getTier(custById.get('cust-pallas-grav-attack'), 1).basePoints, 125);
  assert.equal(getTier(custById.get('cust-shield-captain-allarus'), 1).basePoints, 175);
  assert.equal(getTier(custById.get('cust-trajann-valoris'), 1).basePoints, 280);
  assert.equal(getTier(custById.get('cust-contemptor-galatus'), 1).basePoints, 230);
  assert.equal(getChoiceDelta(custById.get('cust-shield-captain'), 'opt-cust-sc-loadout', 'ch-sc-pyrithite-shield'), 35);
  assert.equal(getChoiceDelta(custById.get('cust-shield-captain'), 'opt-cust-sc-loadout', 'ch-sc-paragon-shield'), 35);
  assert.equal(getTier(custById.get('cust-telemon-dreadnought'), 1).basePoints, 290);
  assert.deepEqual(getTier(custById.get('cust-telemon-dreadnought'), 1).repetitionTax, [0, 0, 30]);
  assert.equal(
    cust.detachments
      .find((d) => d.id === 'cust-might-of-the-moritoi')
      ?.enhancements.find((e) => e.id === 'enh-cust-augury-uplink')?.points,
    40,
  );
  assert.equal(
    cust.detachments
      .find((d) => d.id === 'cust-auric-champions')
      ?.enhancements.find((e) => e.id === 'enh-cust-superior-creation')?.points,
    35,
  );

  // Adeptus Mechanicus
  const admech = getFactionConfig('adeptus-mechanicus');
  const adById = new Map(admech.units.map((u) => [u.id, u]));
  assert.equal(getTier(adById.get('admech-kataphron-breachers'), 3).basePoints, 130);
  assert.equal(getTier(adById.get('admech-kataphron-breachers'), 6).basePoints, 260);
  assert.equal(getTier(adById.get('admech-corpuscarii-electro-priests'), 5).basePoints, 50);
  assert.equal(getTier(adById.get('admech-corpuscarii-electro-priests'), 10).basePoints, 100);
  assert.equal(getTier(adById.get('admech-fulgurite-electro-priests'), 5).basePoints, 55);
  assert.equal(getTier(adById.get('admech-fulgurite-electro-priests'), 10).basePoints, 110);
  assert.equal(getTier(adById.get('admech-hastarii-exterminators'), 5).basePoints, 90);
  assert.equal(getTier(adById.get('admech-sydonian-dragoons-jezzails'), 1).basePoints, 50);
  assert.equal(getTier(adById.get('admech-sydonian-dragoons-jezzails'), 2).basePoints, 90);
  assert.equal(getTier(adById.get('admech-sydonian-dragoons-jezzails'), 3).basePoints, 130);
  assert.equal(getTier(adById.get('admech-skitarii-marshal'), 1).basePoints, 30);
  assert.equal(getTier(adById.get('admech-skitarii-vanguard'), 10).basePoints, 80);
  assert.equal(getTier(adById.get('admech-belisarius-cawl'), 1).basePoints, 245);
  assert.equal(getTier(adById.get('admech-thulia-ghuld'), 1).basePoints, 205);
  assert.equal(getTier(adById.get('admech-kastelan-robots'), 4).basePoints, 320);
  assert.equal(getTier(adById.get('admech-ironstrider-ballistarii'), 1).basePoints, 85);
  assert.equal(getTier(adById.get('admech-ironstrider-ballistarii'), 2).basePoints, 170);
  assert.equal(getTier(adById.get('admech-ironstrider-ballistarii'), 3).basePoints, 265);
  assert.equal(getTier(adById.get('admech-onager-dunecrawler'), 1).basePoints, 160);
  assert.equal(getTier(adById.get('admech-skorpius-disintegrator'), 1).basePoints, 170);
  assert.equal(getTier(adById.get('admech-tech-priest-enginseer'), 1).basePoints, 65);
  assert.equal(
    admech.detachments
      .find((d) => d.id === 'admech-cohort-cybernetica')
      ?.enhancements.find((e) => e.id === 'admech-enh-cc-necro')?.points,
    40,
  );
  // Data-psalm enhancements match MFM v1.7 and the official text
  const dpc = admech.detachments.find((d) => d.id === 'admech-data-psalm-conclave');
  assert.equal(dpc?.enhancements.find((e) => e.id === 'admech-enh-dpc-mantle')?.points, 10);
  assert.equal(dpc?.enhancements.find((e) => e.id === 'admech-enh-dpc-temp')?.points, 20);
  assert.doesNotMatch(JSON.stringify(dpc), /待官方確認/);

  // Astra Militarum
  const am = getFactionConfig('astra-militarum');
  const amById = new Map(am.units.map((u) => [u.id, u]));
  assert.equal(getTier(amById.get('am-cadian-shock-troops'), 10).basePoints, 65);
  assert.equal(getTier(amById.get('am-cadian-shock-troops'), 20).basePoints, 130);
  assert.equal(getTier(amById.get('am-catachan-jungle-fighters'), 10).basePoints, 65);
  assert.equal(getTier(amById.get('am-catachan-jungle-fighters'), 20).basePoints, 120);
  assert.equal(getTier(amById.get('am-leman-russ-commander'), 1).basePoints, 180);
  assert.equal(getTier(amById.get('am-rogal-dorn-battle-tank'), 1).basePoints, 245);
  assert.equal(getTier(amById.get('am-rogal-dorn-commander'), 1).basePoints, 275);
  assert.equal(getTier(amById.get('am-ursula-creed'), 1).basePoints, 70);
  assert.equal(getTier(amById.get('am-hellhound'), 1).basePoints, 105);
  assert.deepEqual(getTier(amById.get('am-hellhound'), 1).repetitionTax, [0, 0, 10]);
  assert.equal(getTier(amById.get('am-hippogriff-afv'), 2).basePoints, 130);
  assert.equal(getTier(amById.get('am-death-korps-of-krieg'), 10).basePoints, 65);
  assert.equal(getTier(amById.get('am-death-korps-of-krieg'), 20).basePoints, 130);
  assert.equal(getTier(amById.get('am-tempestus-scions'), 5).basePoints, 70);
  assert.equal(getTier(amById.get('am-commissar-yarrick'), 1).basePoints, 130);
  assert.equal(getTier(amById.get('am-militarum-tempestus-command-squad'), 5).basePoints, 90);
  assert.deepEqual(getTier(amById.get('am-militarum-tempestus-command-squad'), 5).repetitionTax, [0, 0, 20]);

  // Grey Knights
  const gk = getFactionConfig('grey-knights');
  const gkById = new Map(gk.units.map((u) => [u.id, u]));
  assert.equal(getTier(gkById.get('gk-paladin-squad'), 8).basePoints, 370);
  assert.equal(getTier(gkById.get('gk-paladin-squad'), 10).basePoints, 460);
  assert.equal(getTier(gkById.get('gk-brotherhood-chaplain'), 1).basePoints, 60);
  assert.equal(getTier(gkById.get('gk-brotherhood-librarian'), 1).basePoints, 85);
  assert.equal(getTier(gkById.get('gk-grand-master-voldus'), 1).basePoints, 120);
  assert.equal(getTier(gkById.get('gk-nemesis-dreadknight'), 1).basePoints, 195);
  assert.equal(getTier(gkById.get('gk-razorback'), 1).basePoints, 80);
  assert.equal(getTier(gkById.get('gk-rhino'), 1).basePoints, 75);

  // Imperial Agents
  const ia = getFactionConfig('imperial-agents');
  const iaById = new Map(ia.units.map((u) => [u.id, u]));
  assert.equal(getTier(iaById.get('ia-callidus-assassin'), 1).basePoints, 90);
  assert.equal(getTier(iaById.get('ia-culexus-assassin'), 1).basePoints, 75);
  assert.equal(getTier(iaById.get('ia-eversor-assassin'), 1).basePoints, 90);
  assert.equal(getTier(iaById.get('ia-exaction-squad'), 11).basePoints, 80);
  assert.equal(getTier(iaById.get('ia-imperial-navy-breachers'), 10).basePoints, 80);
  assert.equal(getTier(iaById.get('ia-sisters-of-battle-squad'), 10).basePoints, 90);
  assert.equal(getTier(iaById.get('ia-vigilant-squad'), 11).basePoints, 75);
  assert.equal(getTier(iaById.get('ia-vindicare-assassin'), 1).basePoints, 100);
  assert.equal(getTier(iaById.get('ia-sisters-of-battle-immolator'), 1).basePoints, 100);
  const iaSobCombi = iaById.get('ia-sisters-of-battle-squad')?.rangedWeapons.find((w) => /combi/i.test(w.nameEn));
  assert.ok(iaSobCombi);
  assert.equal(iaSobCombi.strength, 5);
  assert.equal(iaSobCombi.ap, -1);

  // Imperial Knights
  const ik = getFactionConfig('imperial-knights');
  const ikById = new Map(ik.units.map((u) => [u.id, u]));
  assert.equal(getTier(ikById.get('ik-knight-castellan'), 1).basePoints, 435);
  assert.equal(getTier(ikById.get('ik-knight-valiant'), 1).basePoints, 400);
});

test('MFM v1.7 Batch 2: all 14 Imperium starter rosters valid, 0 errors, within 950-1000 / 1950-2000', () => {
  const cases: Array<[string, ArmyRoster, number, number]> = [
    ['adepta-sororitas', STARTER_1000_AS_ROSTER, 950, 1000],
    ['adepta-sororitas', DEFAULT_AS_ROSTER, 1950, 2000],
    ['adeptus-custodes', STARTER_1000_CUSTODES_ROSTER, 950, 1000],
    ['adeptus-custodes', DEFAULT_CUSTODES_ROSTER, 1950, 2000],
    ['adeptus-mechanicus', STARTER_1000_ADMECH_ROSTER, 950, 1000],
    ['adeptus-mechanicus', DEFAULT_ADMECH_ROSTER, 1950, 2000],
    ['astra-militarum', STARTER_1000_AM_ROSTER, 950, 1000],
    ['astra-militarum', DEFAULT_AM_ROSTER, 1950, 2000],
    ['grey-knights', STARTER_1000_GK_ROSTER, 950, 1000],
    ['grey-knights', DEFAULT_GK_ROSTER, 1950, 2000],
    ['imperial-agents', STARTER_1000_IA_ROSTER, 950, 1000],
    ['imperial-agents', DEFAULT_IA_ROSTER, 1950, 2000],
    ['imperial-knights', STARTER_1000_IK_ROSTER, 950, 1000],
    ['imperial-knights', DEFAULT_IK_ROSTER, 1950, 2000],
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
