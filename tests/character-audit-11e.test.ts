import test from 'node:test';
import assert from 'node:assert/strict';
import { getFactionById } from '../src/core/faction-registry.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const getUnit = (id: string) => {
  const u = tau.units.find((x) => x.id === id);
  assert.ok(u, `Missing unit ${id}`);
  return u;
};

test('11e Character Audit: Commander Shadowsun weapons, S5 fists, 5 abilities & Supreme Commander Warlord rule', () => {
  const ss = getUnit('tau-shadowsun');
  const ru = createDefaultRosterUnit(ss);
  const loadout = resolveUnitLoadout(ss, ru, 'tau');

  // 2x High-energy Fusion Blaster (A1 each), Light Missile Pod, Pulse Pistol, Flechette Launcher
  const fusion = loadout.rangedWeapons.find((e) => e.weapon.id === 'w-ss-fusion')!;
  assert.equal(fusion.equippedCount, 2);
  assert.equal(fusion.weapon.attacks, '1');
  assert.equal(fusion.weapon.strength, 10);
  assert.equal(fusion.weapon.ap, -4);

  const pistol = loadout.rangedWeapons.find((e) => e.weapon.id === 'w-ss-pulse-pistol')!;
  assert.equal(pistol.weapon.skill, '3+');
  assert.ok(pistol.weapon.keywords.includes('PISTOL'));

  const lightMissile = loadout.rangedWeapons.find((e) => e.weapon.id === 'w-ss-light-missile')!;
  assert.equal(lightMissile.weapon.range, '24"');
  assert.equal(lightMissile.weapon.strength, 7);

  // Battlesuit Fists S5
  const fists = ss.meleeWeapons.find((w) => w.id === 'w-ss-fists')!;
  assert.equal(fists.strength, 5);

  // All 5 official abilities
  const abNames = ss.abilities.map((a) => a.nameEn);
  assert.ok(abNames.includes('Agile Combatant'));
  assert.ok(abNames.includes('Hero of the Empire (Aura)'));
  assert.ok(abNames.includes('Advanced Guardian Drone'));
  assert.ok(abNames.includes('Command-link Drone (Aura)'));
  assert.ok(abNames.includes('Supreme Commander'));

  // Supreme Commander rule enforced in Builder Engine
  const coldstar = createDefaultRosterUnit(getUnit('tau-coldstar'));
  coldstar.isWarlord = true;
  const rosterWithoutShadowsunWarlord: ArmyRoster = {
    id: 'r-ss-1',
    name: 'Shadowsun Supreme Commander Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [ru, coldstar],
  };
  const badSummary = evaluateRoster(rosterWithoutShadowsunWarlord, tau);
  assert.equal(badSummary.isValid, false);
  assert.ok(badSummary.issues.some((i) => i.code === 'SUPREME_COMMANDER_WARLORD'));

  ru.isWarlord = true;
  coldstar.isWarlord = false;
  const goodSummary = evaluateRoster(rosterWithoutShadowsunWarlord, tau);
  assert.equal(goodSummary.isValid, true);
  assert.ok(!goodSummary.issues.some((i) => i.code === 'SUPREME_COMMANDER_WARLORD'));
});

test('11e Character Audit: The Twin Lance official 2-model loadout, Scouts + Deep Strike, and 4 abilities', () => {
  const tl = getUnit('tau-twin-lance');
  assert.equal(tl.pointsTiers[0].models, 2);
  assert.equal(tl.pointsTiers[0].basePoints, 240);
  assert.deepEqual(tl.preGameTags, ['Deep Strike', 'Scouts']);

  const ru = createDefaultRosterUnit(tl);
  const loadout = resolveUnitLoadout(tl, ru, 'tau');

  const countOf = (id: string) =>
    [...loadout.rangedWeapons, ...loadout.meleeWeapons].find((e) => e.weapon.id === id)?.equippedCount;

  assert.equal(countOf('w-tl-fusion-elim'), 1);
  assert.equal(countOf('w-tl-ion-std'), 1);
  assert.equal(countOf('w-tl-ion-over'), 1);
  assert.equal(countOf('w-tl-shardstorm'), 2);
  assert.equal(countOf('w-tl-xv-pistol'), 2);
  assert.equal(countOf('w-tl-twin-blaster'), 2);
  assert.equal(countOf('w-tl-melee-fusion'), 1);
  assert.equal(countOf('w-tl-melee-ion'), 1);
  assert.equal(countOf('w-tl-melee-pistol'), 2);

  const abNames = tl.abilities.map((a) => a.nameEn);
  assert.ok(abNames.includes("Exemplars of Mont'ka"));
  assert.ok(abNames.includes('Neocapacitor Shields'));
  assert.ok(abNames.includes('Retro-thrusters'));
  assert.ok(abNames.includes('MV15 Gun Drone'));
});

test('11e Character Audit: Darkstrider, Firesight Team, and Cadre Fireblade', () => {
  const ds = getUnit('tau-darkstrider');
  assert.ok(ds.keywords.includes('INFILTRATORS'));
  assert.ok(ds.preGameTags?.includes('Infiltrators'));
  assert.ok(ds.preGameTags?.includes('Scouts'));

  const fs = getUnit('tau-firesight');
  assert.ok(fs.keywords.includes('INFILTRATORS'));
  assert.ok(fs.preGameTags?.includes('Infiltrators'));
  assert.equal(fs.rangedWeapons.find((w) => w.id === 'w-fs-pistol')?.skill, '3+');
  assert.equal(fs.meleeWeapons.find((w) => w.id === 'w-fs-ccw')?.attacks, '4');
  assert.equal(fs.abilities[0].nameEn, 'Precise Targeting');

  const fb = getUnit('tau-fireblade');
  assert.ok(fb.abilities.find((a) => a.id === 'ab-fb-crack')?.textEn.includes('Gun Drones'));
});

test('11e Character Audit: All 4 Kroot Characters (Flesh/War/Trail Shapers & Lone-spear)', () => {
  // Flesh Shaper
  const kfs = getUnit('tau-kroot-flesh-shaper');
  assert.ok(kfs.keywords.includes('INFILTRATORS'));
  assert.ok(kfs.keywords.includes('STEALTH'));
  assert.deepEqual(kfs.preGameTags, ['Infiltrators', 'Scouts']);
  assert.ok(kfs.abilities.some((a) => a.nameEn === 'Rites of Feasting'));

  // War Shaper
  const kws = getUnit('tau-kroot-war-shaper');
  assert.ok(kws.keywords.includes('INFILTRATORS'));
  assert.ok(kws.keywords.includes('STEALTH'));
  assert.deepEqual(kws.preGameTags, ['Infiltrators', 'Scouts']);
  const bow = kws.rangedWeapons.find((w) => w.id === 'w-kws-bow')!;
  assert.equal(bow.skill, '4+');
  assert.equal(bow.ap, 0);
  assert.ok(bow.keywords.includes('ASSAULT'));
  assert.ok(bow.keywords.includes('HEAVY'));
  assert.equal(kws.rangedWeapons.find((w) => w.id === 'w-kws-pistol')?.skill, '4+');
  assert.equal(kws.meleeWeapons.find((w) => w.id === 'w-kws-blade')?.ap, 0);
  assert.equal(kws.meleeWeapons.find((w) => w.id === 'w-kws-blade')?.damage, '1');
  assert.ok(kws.abilities.some((a) => a.nameEn === 'Root of Honour'));

  // Always keeps Kroot Pistol & Shaper's Blade regardless of swap
  const kwsDefault = resolveUnitLoadout(kws, createDefaultRosterUnit(kws), 'tau');
  assert.ok(kwsDefault.rangedWeapons.some((e) => e.weapon.id === 'w-kws-bow'));
  assert.ok(kwsDefault.rangedWeapons.some((e) => e.weapon.id === 'w-kws-pistol'));
  assert.ok(kwsDefault.meleeWeapons.some((e) => e.weapon.id === 'w-kws-blade'));

  const kwsStaveRu = createDefaultRosterUnit(kws);
  kwsStaveRu.unitWideChoices['opt-kws-loadout'] = 'ch-kws-stave';
  const kwsStave = resolveUnitLoadout(kws, kwsStaveRu, 'tau');
  assert.ok(kwsStave.rangedWeapons.some((e) => e.weapon.id === 'w-kws-pistol'));
  assert.ok(kwsStave.meleeWeapons.some((e) => e.weapon.id === 'w-kws-blade'));
  assert.ok(kwsStave.meleeWeapons.some((e) => e.weapon.id === 'w-kws-stave'));

  // Trail Shaper
  const kts = getUnit('tau-kroot-trail-shaper');
  assert.ok(kts.keywords.includes('INFILTRATORS'));
  assert.ok(kts.keywords.includes('STEALTH'));
  assert.deepEqual(kts.preGameTags, ['Infiltrators', 'Scouts']);
  assert.equal(kts.rangedWeapons.find((w) => w.id === 'w-kts-rifle')?.skill, '4+');
  const trailFinding = kts.abilities.find((a) => a.nameEn === 'Trail Finding')!;
  assert.ok(trailFinding.textEn.includes('8"'), '11e Errata reactive move trigger is 8"');

  // Lone-spear
  const kls = getUnit('tau-kroot-lone-spear');
  assert.equal(kls.rangedWeapons.find((w) => w.id === 'w-kls-javelin')?.skill, '4+');
  const huntingJavelin = kls.meleeWeapons.find((w) => w.id === 'w-kls-spear')!;
  assert.equal(huntingJavelin.strength, 4);
  assert.equal(huntingJavelin.damage, '1');
  const bite = kls.meleeWeapons.find((w) => w.id === 'w-kls-kalamandra')!;
  assert.ok(bite.keywords.includes('EXTRA ATTACKS'));
  assert.ok(kls.meleeWeapons.some((w) => w.id === 'w-kls-ccw'));
  assert.ok(kls.abilities.find((a) => a.nameEn === 'Advanced Scouting')?.textEn.includes('end of the turn'));
  assert.ok(kls.abilities.some((a) => a.nameEn === 'Fire and Fade'));
});

test('11e Character Audit: All 5 Legends Characters (Longstrike, R\'alai, Aun\'Va, Aun\'Shi, Crisis Commander)', () => {
  // Longstrike
  const ls = getUnit('tau-leg-longstrike');
  assert.equal(ls.stats.baseSize, '60mm');
  assert.ok(ls.rangedWeapons.length >= 7);
  const lsLoadout = resolveUnitLoadout(ls, createDefaultRosterUnit(ls), 'tau');
  assert.equal(lsLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-leg-ls-carbine')?.equippedCount, 2);
  assert.equal(lsLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-leg-ls-seeker')?.equippedCount, 2);

  // Shas'o R'alai
  const ralai = getUnit('tau-leg-ralai');
  assert.equal(ralai.stats.invuln, '4+');
  assert.equal(ralai.stats.baseSize, '65mm');
  assert.ok(ralai.keywords.includes('MARKERLIGHT'));
  assert.equal(ralai.meleeWeapons[0].skill, '4+');
  assert.ok(ralai.rangedWeapons.some((w) => w.id === 'w-leg-ralai-emp' && w.keywords.includes('ANTI-VEHICLE 3+')));
  assert.ok(ralai.rangedWeapons.some((w) => w.id === 'w-leg-ralai-ionic' && w.keywords.includes('BLAST')));

  // Aun'Va
  const av = getUnit('tau-leg-aunva');
  assert.equal(av.pointsTiers[0].models, 3);
  assert.equal(av.stats.invuln, '4+');
  assert.ok(av.keywords.includes('LONE OPERATIVE'));
  const avLoadout = resolveUnitLoadout(av, createDefaultRosterUnit(av), 'tau');
  assert.equal(avLoadout.meleeWeapons.find((e) => e.weapon.id === 'w-leg-av-ccw')?.equippedCount, 1);
  assert.equal(avLoadout.meleeWeapons.find((e) => e.weapon.id === 'w-leg-av')?.equippedCount, 2);

  // Aun'Shi
  const as = getUnit('tau-leg-aunshi');
  assert.equal(as.stats.baseSize, '25mm');
  assert.equal(as.meleeWeapons[0].nameEn, 'Fidelity');
  assert.equal(as.meleeWeapons[0].attacks, '6');
  assert.equal(as.meleeWeapons[0].skill, '3+');
  assert.ok(as.meleeWeapons[0].keywords.includes('SUSTAINED HITS 1'));
  assert.ok(as.leaderTargets?.includes('tau-kroot-carnivores'));

  // Commander in Crisis Battlesuit
  const cc = getUnit('tau-leg-cmd-crisis');
  assert.equal(cc.stats.baseSize, '50mm');
  assert.equal(cc.meleeWeapons[0].attacks, '3');
  assert.equal(cc.wargearOptions.length, 4);
  assert.equal(cc.droneRule?.maxPerModel, 2);
});
