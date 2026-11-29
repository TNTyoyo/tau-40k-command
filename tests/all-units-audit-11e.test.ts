import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import { decodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import metaWeeklyRaw from '../src/data/meta-weekly.json' with { type: 'json' };
import type { ArmyRoster, MetaWeeklyData } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const metaData = metaWeeklyRaw as unknown as MetaWeeklyData;

const getUnit = (id: string) => {
  const u = tau.units.find((x) => x.id === id);
  assert.ok(u, `Unit ${id} must exist`);
  return u;
};

const makeUnit = (
  instanceId: string,
  unitId: string,
  modelCount: number,
  overrides: Partial<ArmyRoster['units'][number]> = {}
): ArmyRoster['units'][number] => ({
  instanceId,
  unitId,
  modelCount,
  isWarlord: false,
  unitWideChoices: {},
  modelSelections: [],
  selectedDrones: [],
  ...overrides,
});

test('11e Full Audit (Batch 1): Infantry & Devilfish profiles, weapons, drones, and abilities', () => {
  // Breacher Team: Pulse Pistol BS 4+
  const br = getUnit('tau-breachers');
  assert.equal(br.rangedWeapons.find((w) => w.id === 'w-br-pistol')!.skill, '4+');

  // Strike Team: Pulse Pistol on all 10, DS8 turret fixedCount 1 + ability
  const st = getUnit('tau-strike-team');
  const stLoadout = resolveUnitLoadout(st, makeUnit('st1', 'tau-strike-team', 10));
  assert.equal(stLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-st-pistol')!.equippedCount, 10);
  assert.equal(stLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-st-turret')!.equippedCount, 1);
  assert.ok(st.abilities.some((a) => a.id === 'ab-st-ds8'));

  // Devilfish: 60mm base + Deadly Demise D3
  const df = getUnit('tau-devilfish');
  assert.equal(df.stats.baseSize, '60mm');
  assert.ok(df.abilities.some((a) => a.nameEn === 'Deadly Demise D3'));

  // Pathfinders: Pulse Pistol (x10) + Ion Rifle standard & overcharge
  const pf = getUnit('tau-pathfinders');
  const pfLoadout = resolveUnitLoadout(
    pf,
    makeUnit('pf1', 'tau-pathfinders', 10, {
      modelSelections: Array.from({ length: 10 }, (_, i) => ({
        modelIndex: i + 1,
        label: `#${i + 1}`,
        choices: { 'opt-pf-special': i === 0 ? 'ch-pf-ion' : 'ch-pf-carbine' },
      })),
    })
  );
  assert.equal(pfLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-pf-pistol')!.equippedCount, 10);
  assert.ok(pfLoadout.rangedWeapons.some((e) => e.weapon.id === 'w-pf-ion-std'));
  assert.ok(pfLoadout.rangedWeapons.some((e) => e.weapon.id === 'w-pf-ion'));

  // Stealth Battlesuits: optional Shas'vre Pulse Pistol, no duplicate drones, Homing Beacon 8"
  const sb = getUnit('tau-stealth');
  assert.deepEqual(sb.droneRule?.maxPerType, { marker: 1, gun: 1 });
  const sbDupDrones = resolveUnitLoadout(sb, makeUnit('sb-dup', 'tau-stealth', 5, { selectedDrones: ['marker', 'marker'] }));
  assert.ok(sbDupDrones.issues.some((i) => i.code === 'DRONE_TYPE_CAP'));
  assert.ok(sb.abilities.find((a) => a.id === 'ab-sb-homing')!.textEn.includes('8"'));

  // Vespid Stingwings: GL D6 [ANTI-INFANTRY 3+, BLAST], Rail no HEAVY, Claws AP-1, Oversight Drone (10 models)
  const vp = getUnit('tau-vespid');
  const vpGl = vp.rangedWeapons.find((w) => w.id === 'w-vp-gl')!;
  assert.equal(vpGl.attacks, 'D6');
  assert.deepEqual(vpGl.keywords, ['ANTI-INFANTRY 3+', 'BLAST']);
  assert.deepEqual(vp.rangedWeapons.find((w) => w.id === 'w-vp-rail')!.keywords, ['DEVASTATING WOUNDS']);
  assert.equal(vp.meleeWeapons.find((w) => w.id === 'w-vp-claws')!.ap, -1);
  assert.ok(vp.wargearOptions.some((o) => o.id === 'opt-vp-drone'));

  // Kroot Carnivores: STEALTH, Kroot pistol (1), Kroot carbine option, Fieldcraft + Bodyguard
  const kc = getUnit('tau-kroot-carnivores');
  assert.ok(kc.keywords.includes('STEALTH'));
  assert.equal(kc.rangedWeapons.find((w) => w.id === 'w-kc-pistol')!.fixedCount, 1);
  assert.ok(kc.rangedWeapons.some((w) => w.id === 'w-kc-carbine'));
  assert.equal(kc.abilities[0].nameEn, 'Fieldcraft');

  // Kroot Farstalkers: tax [0,0,10], STEALTH, Firearm A1 RF1, Skinner Torrent, T'au-tech rifle, Pech'ra
  const kf = getUnit('tau-kroot-farstalkers');
  assert.deepEqual(kf.pointsTiers[0].repetitionTax, [0, 0, 10]);
  assert.ok(kf.keywords.includes('STEALTH'));
  assert.equal(kf.rangedWeapons.find((w) => w.id === 'w-kf-rifle')!.attacks, '1');
  assert.deepEqual(kf.rangedWeapons.find((w) => w.id === 'w-kf-rifle')!.keywords, ['RAPID FIRE 1']);
  const skinner = kf.rangedWeapons.find((w) => w.id === 'w-kf-dvorgite')!;
  assert.equal(skinner.attacks, 'D6');
  assert.equal(skinner.skill, 'N/A');
  assert.deepEqual(skinner.keywords, ['IGNORES COVER', 'TORRENT']);
  assert.equal(kf.rangedWeapons.find((w) => w.id === 'w-kf-pulse')!.nameEn, "T'au-tech Rifle");
  assert.ok(kf.abilities.some((a) => a.id === 'ab-kf-pechra'));
});

test('11e Full Audit (Batch 2): Crisis Starscythe/Sunforge, Broadside, Ghostkeel, Riptide, Krootox', () => {
  // Starscythe: tax [0,0,10], +5 pts per flamer
  const ss = getUnit('tau-crisis-starscythe');
  assert.deepEqual(ss.pointsTiers[0].repetitionTax, [0, 0, 10]);
  const ssLoadout = resolveUnitLoadout(ss, makeUnit('ss1', 'tau-crisis-starscythe', 3));
  assert.equal(ssLoadout.wargearPoints, 30); // 6 default flamers * +5 pts

  // Sunforge: tax [0,0,10] (fixed from [0,20,40])
  const sf = getUnit('tau-crisis-sunforge');
  assert.deepEqual(sf.pointsTiers[0].repetitionTax, [0, 0, 10]);

  // Broadside: tax [0,0,20], +5 per HYMP, HYMP no HEAVY, Twin SMS A4 BS4+, Crushing Bulk S6, gun/marker drones, no BSS
  const bs = getUnit('tau-broadside');
  for (const tier of bs.pointsTiers) assert.deepEqual(tier.repetitionTax, [0, 0, 20]);
  assert.deepEqual(bs.rangedWeapons.find((w) => w.id === 'w-bs-hymp')!.keywords, ['TWIN-LINKED']);
  const bsSms = bs.rangedWeapons.find((w) => w.id === 'w-bs-twin-sms')!;
  assert.equal(bsSms.attacks, '4');
  assert.equal(bsSms.skill, '4+');
  const bulk = bs.meleeWeapons.find((w) => w.id === 'w-bs-fists')!;
  assert.equal(bulk.nameEn, 'Crushing Bulk');
  assert.equal(bulk.strength, 6);
  assert.ok(bs.droneRule?.allowedTypes.includes('gun') && bs.droneRule?.allowedTypes.includes('marker'));
  assert.equal(bs.wargearOptions.find((o) => o.id === 'opt-bs-aux')!.choices.some((c) => c.id === 'ch-bs-bss'), false);
  const bsHympLoadout = resolveUnitLoadout(
    bs,
    makeUnit('bs1', 'tau-broadside', 2, {
      modelSelections: [1, 2].map((n) => ({ modelIndex: n, label: `#${n}`, choices: { 'opt-bs-main': 'ch-bs-hymp' } })),
    })
  );
  assert.equal(bsHympLoadout.wargearPoints, 10);

  // Ghostkeel: tax [0,0,15], +15 Ion Raker (std+over), Ghostkeel Fists D2, optional BSS
  const gk = getUnit('tau-ghostkeel');
  assert.deepEqual(gk.pointsTiers[0].repetitionTax, [0, 0, 15]);
  assert.equal(gk.meleeWeapons.find((w) => w.id === 'w-gk-fists')!.damage, '2');
  const gkLoadout = resolveUnitLoadout(gk, makeUnit('gk1', 'tau-ghostkeel', 1));
  assert.equal(gkLoadout.wargearPoints, 15);
  assert.ok(gkLoadout.rangedWeapons.some((e) => e.weapon.id === 'w-gk-ion-std'));

  // Krootox Riders: Tanglecannon D6+1 [BLAST, HEAVY], Fists [EXTRA ATTACKS], CCW present
  const kr = getUnit('tau-krootox-riders');
  const krTan = kr.rangedWeapons.find((w) => w.id === 'w-kr-tangle')!;
  assert.equal(krTan.attacks, 'D6+1');
  assert.deepEqual(krTan.keywords, ['BLAST', 'HEAVY']);
  assert.ok(kr.meleeWeapons.find((w) => w.id === 'w-kr-fists')!.keywords.includes('EXTRA ATTACKS'));
  assert.ok(kr.meleeWeapons.some((w) => w.id === 'w-kr-ccw'));

  // Krootox Rampagers: tax [0,0,10], Javelins S4 [ASSAULT, PISTOL], Blades AP-1 [LANCE], Fists [EXTRA ATTACKS, SUSTAINED HITS 1]
  const krp = getUnit('tau-krootox-rampagers');
  for (const tier of krp.pointsTiers) assert.deepEqual(tier.repetitionTax, [0, 0, 10]);
  const jav = krp.rangedWeapons.find((w) => w.id === 'w-krp-javelin')!;
  assert.equal(jav.strength, 4);
  assert.deepEqual(jav.keywords, ['ASSAULT', 'PISTOL']);
  assert.equal(krp.meleeWeapons.find((w) => w.id === 'w-krp-blade')!.ap, -1);
  assert.deepEqual(krp.meleeWeapons.find((w) => w.id === 'w-krp-blade')!.keywords, ['LANCE']);
  assert.deepEqual(krp.meleeWeapons.find((w) => w.id === 'w-krp-fists')!.keywords, ['EXTRA ATTACKS', 'SUSTAINED HITS 1']);
});

test('11e Full Audit (Batches 3 & 4): Vehicles, Aircraft, Titanic, and Fortifications', () => {
  // Kroot Hounds: STEALTH + 2 abilities
  const kh = getUnit('tau-kroot-hounds');
  assert.ok(kh.keywords.includes('STEALTH'));
  assert.equal(kh.abilities.length, 2);

  // Piranhas: tax [0,0,10], Burst S6 AP-1, 2x Twin Pulse Carbine
  const pir = getUnit('tau-piranhas');
  for (const tier of pir.pointsTiers) assert.deepEqual(tier.repetitionTax, [0, 0, 10]);
  const pirBurst = pir.rangedWeapons.find((w) => w.id === 'w-pir-burst')!;
  assert.equal(pirBurst.strength, 6);
  assert.equal(pirBurst.ap, -1);
  assert.ok(pir.rangedWeapons.some((w) => w.id === 'w-pir-carbine'));

  // Hammerhead & Sky Ray: 60mm base, SMS BS 4+, Hammerhead tax [0,0,10]
  const hh = getUnit('tau-hammerhead');
  assert.deepEqual(hh.pointsTiers[0].repetitionTax, [0, 0, 10]);
  assert.equal(hh.stats.baseSize, '60mm');
  assert.equal(hh.rangedWeapons.find((w) => w.id === 'w-hh-sms')!.skill, '4+');
  assert.ok(hh.rangedWeapons.some((w) => w.id === 'w-hh-ion-std'));

  const sr = getUnit('tau-sky-ray');
  assert.equal(sr.stats.baseSize, '60mm');
  assert.equal(sr.rangedWeapons.find((w) => w.id === 'w-sr-sms')!.skill, '4+');

  // Stormsurge: tax [0,25], 170x109mm, damaged 5, 2x Twin SMS, Pulse Blast Dispersed
  const ssg = getUnit('tau-stormsurge');
  assert.deepEqual(ssg.pointsTiers[0].repetitionTax, [0, 25]);
  assert.equal(ssg.stats.baseSize, '170x109mm');
  assert.equal(ssg.stats.damagedThreshold, 5);
  assert.ok(ssg.rangedWeapons.some((w) => w.id === 'w-ssg-sms'));
  assert.ok(ssg.rangedWeapons.some((w) => w.id === 'w-ssg-pulse-blast-disp'));

  // Aircraft 11e Errata M "-": Sun Shark, Razorshark, Tiger Shark, AX-1-0
  for (const id of ['tau-sun-shark', 'tau-razorshark', 'tau-tiger-shark', 'tau-ax10-tiger-shark']) {
    assert.equal(getUnit(id).stats.m, '-', `${id} must have M "-" per 11e Aircraft errata`);
  }

  // Tiger Shark & AX-1-0: NOT TITANIC, repetitionTax [0,50] / [0,60], AX-1-0 Twin Heavy Rail A1 D12 TWIN-LINKED
  const ts = getUnit('tau-tiger-shark');
  assert.equal(ts.keywords.includes('TITANIC'), false);
  assert.deepEqual(ts.pointsTiers[0].repetitionTax, [0, 50]);
  assert.equal(ts.meleeWeapons[0].strength, 6);
  assert.ok(ts.rangedWeapons.find((w) => w.id === 'w-ts-skyspear')!.keywords.includes('ANTI-FLY 3+'));

  const ax = getUnit('tau-ax10-tiger-shark');
  assert.equal(ax.keywords.includes('TITANIC'), false);
  assert.deepEqual(ax.pointsTiers[0].repetitionTax, [0, 60]);
  const axRail = ax.rangedWeapons.find((w) => w.id === 'w-ax-rail')!;
  assert.equal(axRail.attacks, '1');
  assert.equal(axRail.damage, '12');
  assert.deepEqual(axRail.keywords, ['DEVASTATING WOUNDS', 'TWIN-LINKED']);

  // Ta'unar: tax [0,100], NO BATTLESUIT keyword, Pulse Ordnance S5 AP-1 [ANTI-INFANTRY 2+]
  const tn = getUnit('tau-taunar');
  assert.deepEqual(tn.pointsTiers[0].repetitionTax, [0, 100]);
  assert.equal(tn.keywords.includes('BATTLESUIT'), false);
  const tnOrd = tn.rangedWeapons.find((w) => w.id === 'w-tn-pulse-ord')!;
  assert.equal(tnOrd.strength, 5);
  assert.equal(tnOrd.ap, -1);
  assert.deepEqual(tnOrd.keywords, ['ANTI-INFANTRY 2+']);

  // Manta: MARKERLIGHT, Rail D12, Ion Overcharge D3, Hull A8 S6
  const manta = getUnit('tau-manta');
  assert.ok(manta.keywords.includes('MARKERLIGHT'));
  assert.equal(manta.rangedWeapons.find((w) => w.id === 'w-manta-rail')!.damage, '12');
  assert.equal(manta.rangedWeapons.find((w) => w.id === 'w-manta-ion')!.damage, '3');
  assert.equal(manta.meleeWeapons[0].attacks, '8');
  assert.equal(manta.meleeWeapons[0].strength, 6);

  // Tidewall Fortifications
  assert.ok(getUnit('tau-tidewall-shieldline').abilities[0].nameEn.includes('Firing Deck 20'));
  assert.equal(getUnit('tau-tidewall-gunrig').abilities.some((a) => a.textEn.includes('BS improves to 4+')), false);
  assert.ok(getUnit('tau-tidewall-droneport').abilities.some((a) => a.nameEn === 'Droneport'));
});

test('11e Full Audit (Batches 5 & 6): All 14 Legends non-Character units', () => {
  // Crisis Battlesuits (Legends)
  const lcr = getUnit('tau-leg-crisis');
  assert.equal(lcr.rangedWeapons.find((w) => w.id === 'w-leg-cr-plasma')!.range, '24"');
  assert.equal(lcr.droneRule?.maxPerModel, 2);

  // Knarloc Riders
  const knr = getUnit('tau-leg-knarloc-riders');
  assert.ok(knr.keywords.includes('STEALTH'));
  assert.equal(knr.meleeWeapons.find((w) => w.id === 'w-leg-knr-m')!.damage, '1');
  assert.ok(knr.meleeWeapons.find((w) => w.id === 'w-leg-knr-m')!.keywords.includes('EXTRA ATTACKS'));

  // Great Knarloc: FRAME, Scouts, Bolt Thrower 12" S12 D3 [HOOKED], Beak A4 S7 AP-1 D3 [EXTRA ATTACKS]
  const gk = getUnit('tau-leg-great-knarloc');
  assert.ok(gk.keywords.includes('FRAME'));
  assert.ok(gk.preGameTags?.includes('Scouts'));
  const bolt = gk.rangedWeapons.find((w) => w.id === 'w-leg-gk-bolt')!;
  assert.equal(bolt.range, '12"');
  assert.equal(bolt.strength, 12);
  assert.deepEqual(bolt.keywords, ['HOOKED']);
  const beak = gk.meleeWeapons.find((w) => w.id === 'w-leg-gk-beak')!;
  assert.equal(beak.attacks, '4');
  assert.equal(beak.strength, 7);
  assert.ok(beak.keywords.includes('EXTRA ATTACKS'));

  // Y'vahra & R'varna
  const yv = getUnit('tau-leg-yvahra');
  assert.equal(yv.rangedWeapons.find((w) => w.id === 'w-leg-yv-flamer')!.attacks, '10');
  assert.equal(yv.rangedWeapons.find((w) => w.id === 'w-leg-yv-ion')!.attacks, 'D6+1');
  assert.ok(yv.rangedWeapons.some((w) => w.id === 'w-leg-yv-flechette'));
  assert.equal(yv.meleeWeapons[0].attacks, '6');

  const rv = getUnit('tau-leg-rvarna');
  assert.ok(rv.keywords.includes('FLY'));
  assert.equal(rv.rangedWeapons.find((w) => w.id === 'w-leg-rv-pulse')!.strength, 8);
  assert.equal(rv.rangedWeapons.find((w) => w.id === 'w-leg-rv-pulse')!.attacks, '2D6+4');
  assert.equal(rv.meleeWeapons[0].attacks, '6');

  // XV9 Hazard
  const xv9 = getUnit('tau-leg-xv9');
  const xv9Burst = xv9.rangedWeapons.find((w) => w.id === 'w-leg-xv9')!;
  assert.equal(xv9Burst.range, '24"');
  assert.equal(xv9Burst.attacks, '4');
  assert.ok(xv9.rangedWeapons.some((w) => w.id === 'w-leg-xv9-fusion'));
  assert.ok(xv9.rangedWeapons.some((w) => w.id === 'w-leg-xv9-ion'));

  // Orca Dropship
  const orca = getUnit('tau-leg-orca');
  assert.ok(orca.keywords.includes('TITANIC'));
  assert.equal(orca.rangedWeapons.find((w) => w.id === 'w-leg-orca-burst')!.range, '36"');
  assert.ok(orca.rangedWeapons.some((w) => w.id === 'w-leg-orca-missile'));
  assert.equal(orca.meleeWeapons[0].attacks, '3');

  // Heavy Gun Drones
  const hgd = getUnit('tau-leg-heavy-gun-drones');
  assert.ok(hgd.keywords.includes('MARKERLIGHT'));
  assert.equal(hgd.rangedWeapons.find((w) => w.id === 'w-leg-hgd')!.attacks, '4');
  assert.equal(hgd.meleeWeapons[0].skill, '6+');

  // Tetras
  const tet = getUnit('tau-leg-tetras');
  assert.deepEqual(tet.preGameTags, ['Infiltrators']);
  assert.deepEqual(tet.rangedWeapons[0].keywords, ['RAPID FIRE 1']);
  assert.equal(tet.meleeWeapons[0].strength, 3);

  // Barracuda
  const bar = getUnit('tau-leg-barracuda');
  assert.equal(bar.stats.invuln, '5+');
  assert.ok(bar.rangedWeapons.some((w) => w.id === 'w-leg-bar-swiftburst'));
  assert.ok(bar.abilities.some((a) => a.nameEn === 'Agile Dogfighter'));

  // Remora Stealth Drones
  const rem = getUnit('tau-leg-remora');
  assert.equal(rem.keywords.includes('AIRCRAFT'), false);
  assert.ok(rem.keywords.includes('MARKERLIGHT'));
  assert.deepEqual(rem.preGameTags, ['Infiltrators']);
  assert.ok(rem.rangedWeapons.find((w) => w.id === 'w-leg-rem-burst')!.keywords.includes('TWIN-LINKED'));
  assert.ok(rem.rangedWeapons.some((w) => w.id === 'w-leg-rem-seeker'));

  // TX42 Piranha
  const tx = getUnit('tau-leg-tx42');
  assert.equal(tx.rangedWeapons.find((w) => w.id === 'w-leg-tx42')!.attacks, '4');
  assert.ok(tx.rangedWeapons.some((w) => w.id === 'w-leg-tx42-plasma'));
  assert.ok(tx.abilities.some((a) => a.nameEn === 'Outflank'));

  // Drone Sentry Turret & Remote Sensor Tower
  const sen = getUnit('tau-leg-sentry');
  assert.ok(sen.keywords.includes('FRAME'));
  assert.ok(sen.abilities.some((a) => a.nameEn === 'Sentinel Protocols'));

  const tow = getUnit('tau-leg-sensor');
  assert.ok(tow.keywords.includes('FRAME'));
  assert.equal(tow.keywords.includes('VEHICLE'), false);
  assert.equal(tow.keywords.includes('MARKERLIGHT'), false);
  assert.ok(tow.abilities.some((a) => a.nameEn === 'Orbital Comms Array (Aura)'));
});

test('100% Traditional Chinese overlay coverage across ALL 62 T\'au units, byte-for-byte mirror sync, and legal Meta lists', () => {
  assert.equal(tau.units.length, 62);
  const overlayRaw = fs.readFileSync('src/data/factions/tau.zh-tw-overlay.json', 'utf8');
  const overlay = JSON.parse(overlayRaw);

  for (const u of tau.units) {
    const ov = overlay.units[u.id];
    assert.ok(ov?.nameZh, `Unit ${u.id} must have nameZh`);
    for (const w of [...u.rangedWeapons, ...u.meleeWeapons]) {
      assert.ok(ov.weaponsZh?.[w.id], `Weapon ${u.id}:${w.id} (${w.nameEn}) must have weaponsZh`);
    }
    for (const a of u.abilities) {
      assert.ok(ov.abilitiesZh?.[a.id], `Ability ${u.id}:${a.id} (${a.nameEn}) must have abilitiesZh`);
    }
  }

  // Mirrors must be byte-for-byte identical
  assert.equal(
    fs.readFileSync('src/data/factions/tau.json', 'utf8'),
    fs.readFileSync('src/factions/tau/tau_11e.json', 'utf8')
  );
  assert.equal(
    overlayRaw,
    fs.readFileSync('src/factions/tau/zh-tw-overlay.json', 'utf8')
  );

  // All 6 Meta reference lists must evaluate with 0 errors and match listed points
  for (const entry of metaData.lists) {
    const roster = decodeRosterShareCode(entry.shareCode);
    const ev = evaluateRoster(roster, tau);
    const errors = ev.issues.filter((i) => i.severity === 'error');
    assert.equal(errors.length, 0, `${entry.id} should have 0 roster errors: ${errors.map((e) => e.messageZh).join('; ')}`);
    assert.equal(ev.totalPoints, entry.points, `${entry.id} listed points must match live MFM v1.4 calculation`);
  }
});
