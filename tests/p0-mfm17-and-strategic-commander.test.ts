import test from 'node:test';
import assert from 'node:assert/strict';
import { getWarlordBonusCpAbility, unitHasStrategicCommanderAbility } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionById, getFactionConfig, listAvailableFactions } from '../src/core/faction-registry.ts';
import type { ArmyRoster, RosterUnitInstance } from '../src/types/schema.ts';

test('P0 #2: T\'au MFM v1.7 points updates and preserved repetitionTax rules', () => {
  const tau = getFactionById('tau');
  const getUnit = (id: string) => {
    const u = tau.units.find((x) => x.id === id);
    assert.ok(u, `Missing T'au unit ${id}`);
    return u;
  };
  const makeUnit = (
    instanceId: string,
    unitId: string,
    extra: Partial<RosterUnitInstance> = {}
  ): RosterUnitInstance => ({
    ...createDefaultRosterUnit(getUnit(unitId)),
    instanceId,
    ...extra,
  });

  assert.equal(getUnit('tau-fireblade').pointsTiers[0].basePoints, 40);
  assert.equal(getUnit('tau-ethereal').pointsTiers[0].basePoints, 40);
  assert.equal(getUnit('tau-riptide').pointsTiers[0].basePoints, 180);
  assert.deepEqual(getUnit('tau-riptide').pointsTiers[0].repetitionTax, [0, 0, 30]);
  assert.equal(getUnit('tau-stormsurge').pointsTiers[0].basePoints, 360);
  assert.deepEqual(getUnit('tau-stormsurge').pointsTiers[0].repetitionTax, [0, 25]);
  assert.equal(getUnit('tau-strike-team').pointsTiers[0].basePoints, 65);
  assert.equal(getUnit('tau-twin-lance').pointsTiers[0].basePoints, 250);

  // Verify progressive pricing in evaluateRoster
  const roster: ArmyRoster = {
    id: 'p0-tau-mfm17',
    name: 'MFM v1.7 Check',
    factionId: 'tau',
    battleSize: 'onslaught',
    selectedDetachmentIds: ['tau-montka'],
    units: [
      makeUnit('cs1', 'tau-coldstar', { isWarlord: true }),
      makeUnit('rip1', 'tau-riptide'),
      makeUnit('rip2', 'tau-riptide'),
      makeUnit('rip3', 'tau-riptide'),
      makeUnit('ss1', 'tau-stormsurge'),
      makeUnit('ss2', 'tau-stormsurge'),
      makeUnit('fb1', 'tau-fireblade'),
      makeUnit('eth1', 'tau-ethereal'),
      makeUnit('st1', 'tau-strike-team'),
      makeUnit('tl1', 'tau-twin-lance'),
    ],
    updatedAt: '',
  };
  const ev = evaluateRoster(roster, tau);
  assert.equal(ev.unitPricing['rip1'].basePoints, 180);
  assert.equal(ev.unitPricing['rip1'].repetitionTax, 0);
  assert.equal(ev.unitPricing['rip1'].totalPoints, 180 + ev.unitPricing['rip1'].wargearPoints);
  assert.equal(ev.unitPricing['rip2'].basePoints, 180);
  assert.equal(ev.unitPricing['rip2'].repetitionTax, 0);
  assert.equal(ev.unitPricing['rip3'].basePoints, 180);
  assert.equal(ev.unitPricing['rip3'].repetitionTax, 30);
  assert.equal(ev.unitPricing['rip3'].totalPoints, 210 + ev.unitPricing['rip3'].wargearPoints);
  assert.equal(ev.unitPricing['ss1'].basePoints, 360);
  assert.equal(ev.unitPricing['ss1'].repetitionTax, 0);
  assert.equal(ev.unitPricing['ss2'].basePoints, 360);
  assert.equal(ev.unitPricing['ss2'].repetitionTax, 25);
  assert.equal(ev.unitPricing['ss2'].totalPoints, 385 + ev.unitPricing['ss2'].wargearPoints);
  assert.equal(ev.unitPricing['fb1'].basePoints, 40);
  assert.equal(ev.unitPricing['eth1'].basePoints, 40);
  assert.equal(ev.unitPricing['st1'].basePoints, 65);
  assert.equal(ev.unitPricing['tl1'].basePoints, 250);
});

test('P0 #1: Strategic Commander eligibility matches official GW 11E datasheets', () => {
  // T'au: strictly 4 units ONLY
  const tau = getFactionById('tau');
  const tauEligible = tau.units
    .filter((u) => unitHasStrategicCommanderAbility(u))
    .map((u) => u.id)
    .sort();
  assert.deepEqual(tauEligible, ['tau-coldstar', 'tau-enforcer', 'tau-farsight', 'tau-shadowsun']);

  // Negative T'au checks
  for (const id of ['tau-fireblade', 'tau-ethereal', 'tau-darkstrider', 'tau-twin-lance']) {
    const u = tau.units.find((x) => x.id === id);
    assert.ok(u, `Missing ${id}`);
    assert.equal(unitHasStrategicCommanderAbility(u), false, `${id} must NOT have Strategic Commander`);
    assert.equal(getWarlordBonusCpAbility(u), null);
  }

  // Cross-faction positive & negative spot checks
  const checks: [string, string, boolean][] = [
    ['space-marines', 'sm-roboute-guilliman', true],
    ['space-marines', 'sm-marneus-calgar', true],
    ['space-marines', 'sm-captain', true],
    ['space-marines', 'sm-lieutenant-phobos', false],
    ['adeptus-custodes', 'cust-trajann-valoris', true],
    ['orks', 'ork-ghazghkull-thraka', true],
    ['adepta-sororitas', 'as-morvenn-vahl', true],
    ['adepta-sororitas', 'as-palatine', false],
    ['adeptus-mechanicus', 'admech-belisarius-cawl', true],
    ['adeptus-mechanicus', 'admech-skitarii-marshal', false],
    ['aeldari', 'ae-autarch', true],
    ['aeldari', 'ae-farseer', false],
    ['astra-militarum', 'am-lord-solar-leontus', true],
    ['astra-militarum', 'am-commissar', false],
    ['death-guard', 'dg-mortarion', true],
    ['death-guard', 'dg-tallyman', false],
    ['drukhari', 'dr-archon', true],
    ['drukhari', 'dr-lelith-hesperax', false],
    ['emperors-children', 'ec-fulgrim', true],
    ['emperors-children', 'ec-lord-kakophonist', false],
    ['genestealer-cults', 'gsc-patriarch', true],
    ['genestealer-cults', 'gsc-magus', false],
    ['grey-knights', 'gk-grand-master', true],
    ['imperial-agents', 'ia-inquisitor-coteaz', true],
    ['imperial-knights', 'ik-canis-rex', true],
    ['imperial-knights', 'ik-armiger-helverin', false],
    ['chaos-knights', 'ck-knight-despoiler', true],
    ['chaos-knights', 'ck-war-dog-brigand', false],
    ['chaos-daemons', 'cd-belakor', true],
    ['chaos-daemons', 'cd-bloodmaster', false],
    ['leagues-of-votann', 'lov-kahl', true],
    ['leagues-of-votann', 'lov-grimnyr', false],
    ['necrons', 'nec-imotekh-the-stormlord', true],
    ['necrons', 'nec-technomancer', false],
    ['thousand-sons', 'ts-magnus-the-red', true],
    ['thousand-sons', 'ts-infernal-master', false],
    ['tyranids', 'tyr-hive-tyrant', true],
    ['tyranids', 'tyr-neurotyrant', false],
    ['world-eaters', 'we-angron', true],
    ['world-eaters', 'we-kharn-the-betrayer', false],
  ];

  for (const [facId, unitId, expected] of checks) {
    const fac = getFactionById(facId);
    const u = fac.units.find((x) => x.id === unitId);
    assert.ok(u, `Missing ${facId}/${unitId}`);
    assert.equal(
      unitHasStrategicCommanderAbility(u),
      expected,
      `${facId}/${unitId} Strategic Commander expected ${expected}`
    );
  }
});

test('App v2.9.0 hidden datasheet tweaks & 58 starter templates legal', () => {
  // T'au Kroot Lone-spear CCW S4 -> S5
  const tau = getFactionById('tau');
  const kls = tau.units.find((u) => u.id === 'tau-kroot-lone-spear')!;
  const klsCcw = kls.meleeWeapons.find((w) => w.id === 'w-kls-ccw')!;
  assert.equal(klsCcw.strength, 5);

  // Adepta Sororitas & Imperial Agents Combi-weapon S5 / AP-1
  for (const [facId, unitId] of [
    ['adepta-sororitas', 'as-battle-sisters-squad'],
    ['adepta-sororitas', 'as-dominion-squad'],
    ['adepta-sororitas', 'as-retributor-squad'],
    ['imperial-agents', 'ia-sisters-of-battle-squad'],
  ]) {
    const u = getFactionById(facId).units.find((x) => x.id === unitId)!;
    const cw = u.rangedWeapons.find((w) => /combi-weapon/i.test(w.nameEn));
    assert.ok(cw, `Missing Combi-weapon on ${facId}/${unitId}`);
    assert.equal(cw.strength, 5);
    assert.equal(cw.ap, -1);
  }

  // Black Templars Crusader Squad: Knives and Fists
  const bt = getFactionById('black-templars');
  const cs = bt.units.find((u) => u.id === 'bt-crusader-squad')!;
  assert.ok(cs.meleeWeapons.some((w) => w.nameEn === 'Knives and Fists'));

  // Space Marines: Phobos Lt, Suboden Khan, Invader ATV
  const sm = getFactionById('space-marines');
  const ltp = sm.units.find((u) => u.id === 'sm-lieutenant-phobos')!;
  const mcbc = ltp.rangedWeapons.find((w) => w.id === 'ltp-mcbc');
  assert.ok(mcbc);
  assert.equal(mcbc.strength, 5);
  assert.equal(mcbc.ap, -1);
  assert.ok(mcbc.keywords.includes('RAPID FIRE 1'));
  assert.ok(mcbc.keywords.includes('ASSAULT'));

  const sub = sm.units.find((u) => u.id === 'sm-suboden-khan')!;
  const ogc = sub.rangedWeapons.find((w) => w.id === 'sub-ogc');
  assert.ok(ogc);
  assert.equal(ogc.ap, -1);
  assert.ok(ogc.keywords.some((k) => k.includes('NON-MONSTER/VEHICLE')));

  const atv = sm.units.find((u) => u.id === 'sm-invader-atvs')!;
  assert.equal(atv.rangedWeapons.find((w) => w.id === 'atv-tbr')!.skill, '3+');

  // Verify all 29 factions have at least one Strategic Commander-eligible unit and legal 1k/2k starter templates (58 total)
  let templatesChecked = 0;
  for (const entry of listAvailableFactions()) {
    const cfg = getFactionConfig(entry.id);
    assert.ok(cfg, `Missing config for ${entry.id}`);
    const fac = getFactionById(entry.id);
    const scUnits = fac.units.filter((u) => unitHasStrategicCommanderAbility(u));
    assert.ok(scUnits.length > 0, `Faction ${entry.id} should have at least one Strategic Commander unit`);

    const defEval = evaluateRoster(cfg.defaultRoster, fac);
    const defErrors = defEval.issues.filter((i) => i.severity === 'error');
    assert.equal(defErrors.length, 0, `${entry.id} 2k starter errors: ${defErrors.map((e) => e.messageZh).join('; ')}`);
    assert.ok(defEval.totalPoints <= 2000, `${entry.id} 2k starter over points: ${defEval.totalPoints}/2000`);
    templatesChecked += 1;

    assert.ok(cfg.starter1000Roster, `${entry.id} missing starter1000Roster`);
    const s1kEval = evaluateRoster(cfg.starter1000Roster, fac);
    const s1kErrors = s1kEval.issues.filter((i) => i.severity === 'error');
    assert.equal(s1kErrors.length, 0, `${entry.id} 1k starter errors: ${s1kErrors.map((e) => e.messageZh).join('; ')}`);
    assert.ok(s1kEval.totalPoints <= 1000, `${entry.id} 1k starter over points: ${s1kEval.totalPoints}/1000`);
    templatesChecked += 1;
  }
  assert.equal(templatesChecked, 58, 'Must verify all 58 starter templates (29 factions × 1k/2k)');
});
