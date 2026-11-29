import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceBattlePhase, createBattleFromRoster } from '../src/core/battle-engine.ts';
import { evaluateRoster, isUnitEligibleForEnhancement } from '../src/core/builder-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import glossaryRaw from '../src/data/glossary.json' with { type: 'json' };
import { synthesizeUnitWithDrones } from '../src/factions/tau/drone-engine.ts';
import { hasFtggArmyRule } from '../src/factions/tau/ftgg-engine.ts';
import type { ArmyRoster, GlossaryEntry } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const glossary = glossaryRaw as GlossaryEntry[];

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

test('MFM v1.4 Category 1: Pulse Onslaught 2 CP, repetitionTax, and wargear extra points', () => {
  const montka = tau.detachments.find((d) => d.id === 'tau-montka')!;
  const pulseOnslaught = montka.stratagems.find((s) => s.id === 'strat-montka-pulse-onslaught')!;
  assert.equal(pulseOnslaught.cp, 2);

  // Riptide: 190, 190, 220 (+30 on 3rd) + Ion Accelerator (+25 pts)
  // Crisis Fireknife: 100, 100, 110 (+10 on 3rd) + Missile Pod (+5 pts each)
  // Pathfinders: 85, 85, 100 (+15 on 3rd) + Ion Rifle (+5 pts each)
  // Stealth: 100, 100, 110 (+10 on 3rd)
  // Devilfish: 75, 75, 75, 85 (+10 on 4th)
  const roster: ArmyRoster = {
    id: 'mfm-v14',
    name: 'MFM v1.4 Pricing Check',
    factionId: 'tau',
    battleSize: 'onslaught',
    selectedDetachmentIds: ['tau-montka'],
    units: [
      makeUnit('cs1', 'tau-coldstar', 1, { isWarlord: true }),
      makeUnit('cs2', 'tau-coldstar', 1),
      makeUnit('cs3', 'tau-coldstar', 1),
      makeUnit('rip1', 'tau-riptide', 1, {
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
      }),
      makeUnit('rip2', 'tau-riptide', 1, {
        unitWideChoices: { 'opt-rip-main': 'ch-rip-burst', 'opt-rip-sec': 'ch-rip-sms' },
      }),
      makeUnit('rip3', 'tau-riptide', 1, {
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
      }),
      makeUnit('fk1', 'tau-crisis-fireknife', 3, {
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `#${n}`,
          choices: { 'opt-fk-hp-1': 'ch-fk-missile', 'opt-fk-hp-2': 'ch-fk-missile' }, // 6x Missile Pod = +30 pts
        })),
      }),
      makeUnit('fk2', 'tau-crisis-fireknife', 3, {
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `#${n}`,
          choices: { 'opt-fk-hp-1': 'ch-fk-plasma', 'opt-fk-hp-2': 'ch-fk-plasma' }, // 0 wargear extra
        })),
      }),
      makeUnit('fk3', 'tau-crisis-fireknife', 3, {
        modelSelections: [1, 2, 3].map((n) => ({
          modelIndex: n,
          label: `#${n}`,
          choices: { 'opt-fk-hp-1': 'ch-fk-plasma', 'opt-fk-hp-2': 'ch-fk-plasma' },
        })),
      }),
      makeUnit('pf1', 'tau-pathfinders', 10, {
        modelSelections: Array.from({ length: 10 }, (_, i) => ({
          modelIndex: i + 1,
          label: `#${i + 1}`,
          choices: { 'opt-pf-special': i < 3 ? 'ch-pf-ion' : 'ch-pf-carbine' }, // 3x Ion rifle = +15 pts
        })),
      }),
      makeUnit('pf2', 'tau-pathfinders', 10),
      makeUnit('pf3', 'tau-pathfinders', 10),
      makeUnit('sb1', 'tau-stealth', 5),
      makeUnit('sb2', 'tau-stealth', 5),
      makeUnit('sb3', 'tau-stealth', 5),
      makeUnit('df1', 'tau-devilfish', 1),
      makeUnit('df2', 'tau-devilfish', 1),
      makeUnit('df3', 'tau-devilfish', 1),
      makeUnit('df4', 'tau-devilfish', 1),
    ],
    updatedAt: '',
  };

  const s = evaluateRoster(roster, tau);
  assert.equal(s.unitPricing['cs1'].totalPoints, 95);
  assert.equal(s.unitPricing['cs2'].totalPoints, 95);
  assert.equal(s.unitPricing['cs3'].totalPoints, 95);

  assert.equal(s.unitPricing['rip1'].wargearPoints, 25);
  assert.equal(s.unitPricing['rip1'].totalPoints, 215);
  assert.equal(s.unitPricing['rip2'].totalPoints, 190);
  assert.equal(s.unitPricing['rip3'].repetitionTax, 30);
  assert.equal(s.unitPricing['rip3'].wargearPoints, 25);
  assert.equal(s.unitPricing['rip3'].totalPoints, 245);

  assert.equal(s.unitPricing['fk1'].wargearPoints, 30);
  assert.equal(s.unitPricing['fk1'].totalPoints, 130);
  assert.equal(s.unitPricing['fk2'].totalPoints, 100);
  assert.equal(s.unitPricing['fk3'].repetitionTax, 10);
  assert.equal(s.unitPricing['fk3'].totalPoints, 110);

  assert.equal(s.unitPricing['pf1'].wargearPoints, 15);
  assert.equal(s.unitPricing['pf1'].totalPoints, 100);
  assert.equal(s.unitPricing['pf2'].totalPoints, 85);
  assert.equal(s.unitPricing['pf3'].repetitionTax, 15);
  assert.equal(s.unitPricing['pf3'].totalPoints, 100);

  assert.equal(s.unitPricing['sb1'].totalPoints, 100);
  assert.equal(s.unitPricing['sb2'].totalPoints, 100);
  assert.equal(s.unitPricing['sb3'].repetitionTax, 10);
  assert.equal(s.unitPricing['sb3'].totalPoints, 110);

  assert.equal(s.unitPricing['df1'].totalPoints, 75);
  assert.equal(s.unitPricing['df2'].totalPoints, 75);
  assert.equal(s.unitPricing['df3'].totalPoints, 75);
  assert.equal(s.unitPricing['df4'].repetitionTax, 10);
  assert.equal(s.unitPricing['df4'].totalPoints, 85);
});

test('MFM v1.4 Category 2: Unit weapons, abilities, keywords, and Missile Drone A2 ×2 display', () => {
  // 1. Pathfinders
  const pf = tau.units.find((u) => u.id === 'tau-pathfinders')!;
  const upload = pf.abilities.find((a) => a.id === 'ab-pf-upload')!;
  assert.equal(upload.textEn.includes('TWICE'), false);
  assert.equal(upload.textZh?.includes('BS 改善 1'), true);
  const emp = pf.rangedWeapons.find((w) => w.id === 'w-pf-semi-gl-emp')!;
  const fus = pf.rangedWeapons.find((w) => w.id === 'w-pf-semi-gl-fusion')!;
  assert.deepEqual(
    { r: emp.range, a: emp.attacks, bs: emp.skill, s: emp.strength, ap: emp.ap, d: emp.damage, kw: emp.keywords },
    { r: '18"', a: '1', bs: '4+', s: 3, ap: 0, d: '1', kw: ['ANTI-VEHICLE 4+', 'DEVASTATING WOUNDS'] }
  );
  assert.deepEqual(
    { r: fus.range, a: fus.attacks, bs: fus.skill, s: fus.strength, ap: fus.ap, d: fus.damage },
    { r: '18"', a: '1', bs: '4+', s: 6, ap: -1, d: '3' }
  );

  // 2. Riptide: Ion Std/Over, Twin SMS BS 4+, Missile Drone A 2 ×2
  const rip = tau.units.find((u) => u.id === 'tau-riptide')!;
  const ionStd = rip.rangedWeapons.find((w) => w.id === 'w-rip-ion-std')!;
  const ionOver = rip.rangedWeapons.find((w) => w.id === 'w-rip-ion-over')!;
  const ripSms = rip.rangedWeapons.find((w) => w.id === 'w-rip-sms')!;
  assert.equal(ionStd.strength, 9);
  assert.equal(ionStd.ap, -2);
  assert.equal(ionStd.damage, '3');
  assert.equal(ionOver.strength, 10);
  assert.equal(ionOver.ap, -3);
  assert.equal(ionOver.damage, '4');
  assert.equal(ripSms.skill, '4+');

  const ripLoadout = resolveUnitLoadout(
    rip,
    makeUnit('rip-test', 'tau-riptide', 1, {
      unitWideChoices: { 'opt-rip-main': 'ch-rip-ion', 'opt-rip-sec': 'ch-rip-sms' },
      selectedDrones: ['missile', 'missile'],
    })
  );
  const missileEntry = ripLoadout.rangedWeapons.find((e) => e.weapon.id.endsWith('-drone-missile'))!;
  assert.equal(missileEntry.weapon.attacks, '2');
  assert.equal(missileEntry.equippedCount, 2);

  // 3. Stealth Battlesuits: no shield drone, no BSS option, Fusion max 2, W 2, GRENADES keyword
  const stealth = tau.units.find((u) => u.id === 'tau-stealth')!;
  assert.equal(stealth.stats.w, 2);
  assert.equal(stealth.keywords.includes('GRENADES'), true);
  assert.equal(stealth.droneRule?.allowedTypes.includes('shield'), false);
  assert.equal(stealth.wargearOptions.some((o) => o.id === 'opt-sb-shasvre'), false);
  const stealthWith3Fusion = resolveUnitLoadout(
    stealth,
    makeUnit('sb-bad', 'tau-stealth', 5, {
      modelSelections: [1, 2, 3, 4, 5].map((n) => ({
        modelIndex: n,
        label: `#${n}`,
        choices: { 'opt-sb-weapon': n <= 3 ? 'ch-sb-fusion' : 'ch-sb-burst' },
      })),
      selectedDrones: ['shield'],
    })
  );
  assert.equal(stealthWith3Fusion.issues.some((i) => i.code === 'DRONE_TYPE_FORBIDDEN'), true);
  assert.equal(stealthWith3Fusion.issues.some((i) => i.code === 'WARGEAR_GROUP_LIMIT'), true);

  // 4. Farsight 24" Plasma
  const farsight = tau.units.find((u) => u.id === 'tau-farsight')!;
  assert.equal(farsight.rangedWeapons.find((w) => w.id === 'w-fs-plasma')!.range, '24"');

  // 5. Cadre Fireblade D 2 & no innate MARKERLIGHT
  const fb = tau.units.find((u) => u.id === 'tau-fireblade')!;
  assert.equal(fb.rangedWeapons.find((w) => w.id === 'w-fb-rifle')!.damage, '2');
  assert.equal(fb.keywords.includes('MARKERLIGHT'), false);

  // 6. Ethereal Honour Stave A 2 & HAS FTGG
  const eth = tau.units.find((u) => u.id === 'tau-ethereal')!;
  assert.equal(eth.meleeWeapons.find((w) => w.id === 'w-eth-stave')!.attacks, '2');
  assert.equal(hasFtggArmyRule(eth), true);

  // 7. Devilfish SMS BS 4+, no SMOKE, has FRAME
  const df = tau.units.find((u) => u.id === 'tau-devilfish')!;
  assert.equal(df.rangedWeapons.find((w) => w.id === 'w-df-sms')!.skill, '4+');
  assert.equal(df.keywords.includes('SMOKE'), false);
  assert.equal(df.keywords.includes('FRAME'), true);

  // 8. Crisis Fireknife has Weapon Support System & no innate MARKERLIGHT
  const fk = tau.units.find((u) => u.id === 'tau-crisis-fireknife')!;
  assert.equal(fk.abilities.some((a) => a.nameEn === 'Weapon Support System'), true);
  assert.equal(fk.keywords.includes('MARKERLIGHT'), false);

  // 9. Breacher Team has Pulse Pistol (x10) and DS8 Support Turret (x1) + ability
  const br = tau.units.find((u) => u.id === 'tau-breachers')!;
  const brLoadout = resolveUnitLoadout(br, makeUnit('br1', 'tau-breachers', 10));
  const pistol = brLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-br-pistol')!;
  const ds8 = brLoadout.rangedWeapons.find((e) => e.weapon.id === 'w-br-ds8-turret')!;
  assert.equal(pistol.equippedCount, 10);
  assert.equal(pistol.weapon.keywords.includes('PISTOL'), true);
  assert.equal(ds8.equippedCount, 1);
  assert.deepEqual(ds8.weapon.keywords, ['INDIRECT FIRE', 'TWIN-LINKED']);
  assert.equal(br.abilities.some((a) => a.id === 'ab-br-ds8'), true);
});

test('MFM v1.4 Category 3: Systematic FRAME audit, Shield Drone single-bearer W, [Upgrade] rules, and Indirect Fire glossary', () => {
  // 1. Exact FRAME keyword audit (11 regular + 3 Legends per Wahapedia 11e)
  const expectedFrame = new Set([
    'tau-devilfish',
    'tau-hammerhead',
    'tau-sky-ray',
    'tau-piranhas',
    'tau-razorshark',
    'tau-sun-shark',
    'tau-manta',
    'tau-taunar',
    'tau-tidewall-shieldline',
    'tau-tidewall-gunrig',
    'tau-tidewall-droneport',
    'tau-leg-great-knarloc',
    'tau-leg-sentry',
    'tau-leg-sensor',
  ]);
  const actualFrame = new Set(tau.units.filter((u) => u.keywords.includes('FRAME')).map((u) => u.id));
  assert.deepEqual(actualFrame, expectedFrame);

  // 2. Shield Drone does NOT raise multi-model unit base W; DOES raise 1-model Character W
  const pf = tau.units.find((u) => u.id === 'tau-pathfinders')!;
  const pfSynth = synthesizeUnitWithDrones(pf, ['shield', 'shield'], 10);
  assert.equal(pfSynth.effectiveWounds, 1);
  assert.equal(pfSynth.woundsBonus, 0);
  assert.equal(pfSynth.woundsSourceNote?.includes('含護盾無人機模型 +1 W'), true);

  const cs = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const csSynth = synthesizeUnitWithDrones(cs, ['shield', 'shield'], 1);
  assert.equal(csSynth.effectiveWounds, 8);
  assert.equal(csSynth.woundsBonus, 2);

  // 3. [Upgrade] Enhancements eligibility (Advanced Acquisition & Retaliation Cadre)
  const advAcq = tau.detachments.find((d) => d.id === 'tau-advanced-acquisition')!;
  const unmask = advAcq.enhancements.find((e) => e.id === 'enh-target-acquisition')!;
  const negation = advAcq.enhancements.find((e) => e.id === 'enh-opposing-particle')!;
  const retCadre = tau.detachments.find((d) => d.id === 'tau-retaliation-cadre')!;
  const proto = retCadre.enhancements.find((e) => e.id === 'enh-prototype-weapon-system')!;

  const stealth = tau.units.find((u) => u.id === 'tau-stealth')!;
  const ghostkeel = tau.units.find((u) => u.id === 'tau-ghostkeel')!;
  const breachers = tau.units.find((u) => u.id === 'tau-breachers')!;
  const farsight = tau.units.find((u) => u.id === 'tau-farsight')!;
  const fireknife = tau.units.find((u) => u.id === 'tau-crisis-fireknife')!;

  assert.equal(isUnitEligibleForEnhancement(stealth, unmask), true);
  assert.equal(isUnitEligibleForEnhancement(pf, unmask), true);
  assert.equal(isUnitEligibleForEnhancement(ghostkeel, unmask), true);
  assert.equal(isUnitEligibleForEnhancement(breachers, unmask), false);

  assert.equal(isUnitEligibleForEnhancement(stealth, negation), true);
  assert.equal(isUnitEligibleForEnhancement(pf, negation), false);

  assert.equal(isUnitEligibleForEnhancement(fireknife, proto), true);
  assert.equal(isUnitEligibleForEnhancement(farsight, proto), false); // Epic Hero still forbidden!
  assert.equal(isUnitEligibleForEnhancement(breachers, proto), false);

  // Full roster validation with 2 Stealth units taking Negation Emitters -> legal & counts as 1 enhancement slot!
  const upgradeRoster: ArmyRoster = {
    id: 'upg-test',
    name: 'Upgrade Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-advanced-acquisition'],
    units: [
      makeUnit('cs1', 'tau-coldstar', 1, { isWarlord: true }),
      makeUnit('sb1', 'tau-stealth', 5, { enhancementId: 'enh-opposing-particle' }),
      makeUnit('sb2', 'tau-stealth', 5, { enhancementId: 'enh-opposing-particle' }),
    ],
    updatedAt: '',
  };
  const upgSummary = evaluateRoster(upgradeRoster, tau);
  assert.equal(upgSummary.isValid, true);
  assert.equal(upgSummary.enhancementSlotsUsed, 1);

  // 4. Glossary INDIRECT FIRE 11e text check
  const indirect = glossary.find((g) => g.id === 'indirect-fire')!;
  assert.equal(indirect.exactRule.includes('保持靜止'), true);
  assert.equal(indirect.exactRule.includes('友軍'), true);
  assert.equal(indirect.exactRule.includes('1–5'), true);
  assert.equal(indirect.exactRule.includes('不可重擲'), true);
});

test('HUD Category 4: LiveUnitState tracks hasCharged and resets cleanly on turn switch', () => {
  const roster: ArmyRoster = {
    id: 'chg-test',
    name: 'Charge Tracking Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-montka'],
    units: [makeUnit('fs1', 'tau-farsight', 1, { isWarlord: true })],
    updatedAt: '',
  };

  let battle = createBattleFromRoster(roster, tau);
  assert.equal(battle.liveUnits[0].hasCharged, false);

  // Advance to charge phase, mark unit as charged
  battle = { ...battle, phase: 'charge' };
  battle = {
    ...battle,
    liveUnits: battle.liveUnits.map((u) => ({ ...u, hasCharged: true })),
  };

  // Advance Charge -> Fight: hasCharged MUST persist into Fight phase!
  battle = advanceBattlePhase(battle);
  assert.equal(battle.phase, 'fight');
  assert.equal(battle.liveUnits[0].hasCharged, true);

  // Advance Fight -> Next Turn Command: hasCharged MUST reset to false!
  battle = advanceBattlePhase(battle);
  assert.equal(battle.phase, 'command');
  assert.equal(battle.liveUnits[0].hasCharged, false);
});
