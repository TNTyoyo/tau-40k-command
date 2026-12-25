import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { createDefaultRosterUnit, evaluateRoster } from '../src/core/builder-engine.ts';
import {
  FACTION_CATALOG,
  getFactionArmyRuleWidgets,
  getFactionConfig,
  isFactionReady,
  registerFactionArmyRuleWidget,
} from '../src/core/faction-registry.ts';
import {
  applyLeaderAttachmentChange,
  evaluateDeepStrikeEligibility,
  getEligibleBodyguardOptions,
  getTransportOptionsForUnit,
} from '../src/core/formation-engine.ts';
import { getGlossaryEntriesForFaction } from '../src/core/glossary-dict.ts';
import { decodeRosterShareCode, encodeRosterShareCode } from '../src/core/rosz-parser.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import {
  DEFAULT_BA_ROSTER,
  STARTER_1000_BA_ROSTER,
} from '../src/factions/blood-angels/default-roster.ts';
import {
  DEFAULT_DA_ROSTER,
  STARTER_1000_DA_ROSTER,
} from '../src/factions/dark-angels/default-roster.ts';
import { isSpaceMarinesFamily } from '../src/factions/space-marines/combat-doctrines-engine.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

const smConfig = getFactionConfig('space-marines');
const baConfig = getFactionConfig('blood-angels');
const daConfig = getFactionConfig('dark-angels');

test('Part 1 — Space Marines weapon-replacement deductions: Terminator Storm Bolter ×4 + Assault Cannon ×1 & Intercessor CCW ×4 + Power Fist ×1', () => {
  const smById = new Map(smConfig.units.map((u) => [u.id, u]));

  // 1. Terminator Squad (5 models) with Assault Cannon -> Storm Bolter ×4 + Assault Cannon ×1
  const termDs = smById.get('sm-terminator-squad')!;
  const termAcUnit = createDefaultRosterUnit(termDs);
  termAcUnit.modelSelections[1].choices['sm-terminator-squad-opt3'] = 'sm-terminator-squad-opt3-1';
  const termAcLoadout = resolveUnitLoadout(termDs, termAcUnit, 'space-marines');
  const termRanged = Object.fromEntries(
    termAcLoadout.rangedWeapons.map((r) => [r.weapon.id, r.equippedCount])
  );
  assert.equal(termRanged['term-sb'], 4, '5-man Terminator Squad with Assault Cannon must deduct Storm Bolter to ×4');
  assert.equal(termRanged['term-ac'], 1, '5-man Terminator Squad must have Assault Cannon ×1');
  assert.equal(termRanged['term-cml'], undefined);

  // Terminator Squad with Cyclone Missile Launcher (+10 pts, shoulder-mounted) keeps Storm Bolter ×5
  const termCmlUnit = createDefaultRosterUnit(termDs);
  termCmlUnit.modelSelections[1].choices['sm-terminator-squad-opt3'] = 'sm-terminator-squad-opt3-3';
  const termCmlLoadout = resolveUnitLoadout(termDs, termCmlUnit, 'space-marines');
  const termCmlRanged = Object.fromEntries(
    termCmlLoadout.rangedWeapons.map((r) => [r.weapon.id, r.equippedCount])
  );
  assert.equal(termCmlRanged['term-sb'], 5, 'Cyclone Missile Launcher is shoulder-mounted so Storm Bolter remains ×5');
  assert.equal(termCmlRanged['term-cml'], 1);
  assert.equal(termCmlLoadout.wargearPoints, 10);

  // 2. Intercessor Squad (5 models) Sergeant Power Fist -> Close Combat Weapon ×4 + Power Fist ×1
  const intDs = smById.get('sm-intercessor-squad')!;
  const intPfUnit = createDefaultRosterUnit(intDs);
  intPfUnit.modelSelections[0].choices['sm-intercessor-squad-opt1'] = 'sm-intercessor-squad-opt1-2';
  const intPfLoadout = resolveUnitLoadout(intDs, intPfUnit, 'space-marines');
  const intMelee = Object.fromEntries(
    intPfLoadout.meleeWeapons.map((m) => [m.weapon.id, m.equippedCount])
  );
  assert.equal(intMelee['int-ccw'], 4, 'Intercessor Sergeant Power Fist must deduct Close Combat Weapon to ×4');
  assert.equal(intMelee['int-pf'], 1, 'Intercessor Sergeant must have Power Fist ×1');

  // Switching Sergeant back to standard CCW restores Close Combat Weapon ×5
  intPfUnit.modelSelections[0].choices['sm-intercessor-squad-opt1'] = 'sm-intercessor-squad-opt1-std';
  const intStdLoadout = resolveUnitLoadout(intDs, intPfUnit, 'space-marines');
  const intStdMelee = Object.fromEntries(
    intStdLoadout.meleeWeapons.map((m) => [m.weapon.id, m.equippedCount])
  );
  assert.equal(intStdMelee['int-ccw'], 5);
  assert.equal(intStdMelee['int-pf'], undefined);

  // 3. Assault Intercessor Squad & Outrider Squad inherit the exact same clean deduction
  const aintDs = smById.get('sm-assault-intercessor-squad')!;
  const aintUnit = createDefaultRosterUnit(aintDs);
  aintUnit.modelSelections[0].choices['sm-assault-intercessor-squad-opt2'] = 'sm-assault-intercessor-squad-opt2-1';
  const aintMelee = Object.fromEntries(
    resolveUnitLoadout(aintDs, aintUnit, 'space-marines').meleeWeapons.map((m) => [
      m.weapon.id,
      m.equippedCount,
    ])
  );
  assert.equal(aintMelee['aint-cs'], 4);
  assert.equal(aintMelee['aint-pf'], 1);

  const outDs = smById.get('sm-outrider-squad')!;
  const outUnit = createDefaultRosterUnit(outDs);
  outUnit.modelSelections[0].choices['sm-outrider-squad-opt1'] = 'sm-outrider-squad-opt1-2';
  const outMelee = Object.fromEntries(
    resolveUnitLoadout(outDs, outUnit, 'space-marines').meleeWeapons.map((m) => [
      m.weapon.id,
      m.equippedCount,
    ])
  );
  assert.equal(outMelee['out-cs'], 2);
  assert.equal(outMelee['out-th'], 1);
});

test('Part 2 — Blood Angels (`extends: "space-marines"`): inheritance, 14 unique + 69 generic = 83 units, 18 detachments, zero cross-chapter bleed', () => {
  assert.equal(isFactionReady('blood-angels'), true);
  assert.equal(FACTION_CATALOG.filter((e) => e.status === 'ready').length, 29);
  assert.equal(baConfig.extends, 'space-marines');
  assert.equal(isSpaceMarinesFamily('blood-angels'), true);

  // 69 generic SM + 14 BA unique = 83 units; 15 core SM + 3 BA unique = 18 detachments
  assert.equal(baConfig.units.length, 83);
  assert.equal(baConfig.detachments.length, 18);

  // Must include 11E BA detachments and NEVER include 10E Liberator Assault Group
  const detIds = new Set(baConfig.detachments.map((d) => d.id));
  assert.ok(detIds.has('ba-angelic-inheritors'));
  assert.ok(detIds.has('ba-encarmine-speartip'));
  assert.ok(detIds.has('ba-wrath-of-the-doomed'));
  assert.ok(detIds.has('sm-gladius-task-force'));
  assert.equal(
    baConfig.detachments.some((d) => d.nameEn.toLowerCase().includes('liberator assault')),
    false
  );

  // Must exclude other First Founding Chapter heroes (e.g., Guilliman, Lysander, Calgar)
  const unitIds = new Set(baConfig.units.map((u) => u.id));
  assert.equal(unitIds.has('sm-roboute-guilliman'), false);
  assert.equal(unitIds.has('sm-marneus-calgar'), false);
  assert.equal(unitIds.has('sm-darnath-lysander'), false);
  assert.ok(unitIds.has('ba-dante'));
  assert.ok(unitIds.has('ba-sanguinary-guard'));
  assert.ok(unitIds.has('ba-death-company-jump-packs'));
  assert.ok(unitIds.has('sm-intercessor-squad'));

  // Inherited CombatDoctrinesWidget works automatically on Blood Angels
  registerFactionArmyRuleWidget('space-marines', {
    id: 'sm-combat-doctrines',
    nameZh: '戰術準則 (Combat Doctrines)',
    nameEn: 'Combat Doctrines',
    phases: ['command', 'movement', 'shooting', 'charge', 'fight'],
    turn: 'either',
    component: (() => null) as never,
  });
  const widgets = getFactionArmyRuleWidgets('blood-angels', 'command', 'mine');
  assert.ok(widgets.some((w) => w.id === 'sm-combat-doctrines'));

  // Inherited Jump Captain can lead Sanguinary Guard, and Sanguinary Priest is Support
  const baById = new Map(baConfig.units.map((u) => [u.id, u]));
  assert.ok(baById.get('sm-captain-jump-pack')?.leaderTargets?.includes('ba-sanguinary-guard'));
  assert.ok(baById.get('sm-chaplain-jump-pack')?.leaderTargets?.includes('ba-death-company-jump-packs'));
  assert.equal(baById.get('ba-sanguinary-priest')?.isSupportLeader, true);

  // Blood Angels glossary includes both parent SM and BA entries without leaking DA entries
  const baGlossary = getGlossaryEntriesForFaction('blood-angels');
  assert.ok(baGlossary.some((g) => g.id === 'sm-combat-doctrines'));
  assert.ok(baGlossary.some((g) => g.id === 'ba-sanguinary-guard'));
  assert.equal(baGlossary.some((g) => g.id === 'da-deathwing'), false);
});

test('Part 2 — Blood Angels Step 4 formations, 0-error 1k & 2k starters, and 40K11E share-code roundtrip', () => {
  const eval1k = evaluateRoster(STARTER_1000_BA_ROSTER, baConfig.baseline);
  assert.equal(eval1k.isValid, true, `BA 1k issues: ${eval1k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval1k.totalPoints, 995);
  assert.equal(eval1k.dpUsed, 2);

  const eval2k = evaluateRoster(DEFAULT_BA_ROSTER, baConfig.baseline);
  assert.equal(eval2k.isValid, true, `BA 2k issues: ${eval2k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval2k.totalPoints, 1980);
  assert.equal(eval2k.dpUsed, 3);

  // Step 4: Dante can ONLY attach to Sanguinary Guard (NOT Impulsor or Baal Predator)
  const baById = new Map(baConfig.units.map((u) => [u.id, u]));
  const battle = createBattleFromRoster(DEFAULT_BA_ROSTER, baConfig.baseline);
  const byUid = (uid: string) => battle.liveUnits.find((u) => u.unitId === uid)!;

  const danteTargets = getEligibleBodyguardOptions(byUid('ba-dante'), battle.liveUnits, baById);
  assert.deepEqual(
    danteTargets.map((o) => o.bodyguard.unitId),
    ['ba-sanguinary-guard']
  );

  // BA Captain + Sanguinary Priest (Support) both legally co-attach to 5-man Assault Intercessor Squad
  const afterCap = applyLeaderAttachmentChange(
    battle.liveUnits,
    byUid('ba-captain').instanceId,
    byUid('sm-assault-intercessor-squad').instanceId,
    baById
  );
  assert.equal(afterCap.error, undefined);
  const afterPriest = applyLeaderAttachmentChange(
    afterCap.units,
    byUid('ba-sanguinary-priest').instanceId,
    byUid('sm-assault-intercessor-squad').instanceId,
    baById
  );
  assert.equal(afterPriest.error, undefined, `Sanguinary Priest (Support) must legally co-attach with BA Captain`);

  // Sanguinary Guard has Deep Strike and cannot board Impulsor (JUMP PACK excluded from Impulsor)
  const sgLive = byUid('ba-sanguinary-guard');
  assert.equal(
    evaluateDeepStrikeEligibility(sgLive, battle.liveUnits, baById, baConfig.baseline, DEFAULT_BA_ROSTER).eligible,
    true
  );
  const sgTransports = getTransportOptionsForUnit(sgLive, battle.liveUnits, baById);
  assert.equal(sgTransports.length, 0, 'Jump Pack Sanguinary Guard must NOT be able to embark in Impulsor');

  // Share code roundtrip
  const code = encodeRosterShareCode(DEFAULT_BA_ROSTER);
  assert.ok(code.startsWith('40K11E:'));
  const decoded = decodeRosterShareCode(code, baConfig.baseline);
  assert.equal(decoded.factionId, 'blood-angels');
  assert.equal(decoded.units.length, DEFAULT_BA_ROSTER.units.length);
});

test('Part 3 — Dark Angels (`extends: "space-marines"`): inheritance, DEATHWING/RAVENWING auto-keywords, UNIQUE: TERMINATOR mutex, Outrider Battleline', () => {
  assert.equal(isFactionReady('dark-angels'), true);
  assert.equal(daConfig.extends, 'space-marines');
  assert.equal(isSpaceMarinesFamily('dark-angels'), true);

  // 69 generic SM + 16 DA unique = 85 units; 15 core SM + 3 DA unique = 18 detachments
  assert.equal(daConfig.units.length, 85);
  assert.equal(daConfig.detachments.length, 18);

  const daById = new Map(daConfig.units.map((u) => [u.id, u]));
  // Excluded other chapter heroes
  assert.equal(daById.has('sm-roboute-guilliman'), false);
  assert.equal(daById.has('ba-dante'), false);

  // Automatic DEATHWING & RAVENWING keyword injection onto inherited Space Marines units!
  assert.ok(daById.get('sm-terminator-squad')?.keywords.includes('DEATHWING'));
  assert.ok(daById.get('sm-bladeguard-veteran-squad')?.keywords.includes('DEATHWING'));
  assert.ok(daById.get('sm-ballistus-dreadnought')?.keywords.includes('DEATHWING'));
  assert.ok(daById.get('sm-land-raider-redeemer')?.keywords.includes('DEATHWING'));
  assert.ok(daById.get('sm-outrider-squad')?.keywords.includes('RAVENWING'));
  assert.ok(daById.get('sm-storm-speeder-thunderstrike')?.keywords.includes('RAVENWING'));

  // Inherited Space Marines leaders gain DA bodyguard targets
  assert.ok(daById.get('sm-chaplain-terminator')?.leaderTargets?.includes('da-deathwing-knights'));
  assert.ok(daById.get('sm-lieutenant')?.leaderTargets?.includes('da-inner-circle-companions'));
  assert.ok(daById.get('sm-captain-on-bike')?.leaderTargets?.includes('da-ravenwing-black-knights'));

  // Lion El'Jonson 11E v1.7 stats & points (385 pts, T10, W16, 2+/4++)
  const lion = daById.get('da-lion-eljonson')!;
  assert.equal(lion.pointsTiers[0].basePoints, 385);
  assert.equal(lion.stats.t, 10);
  assert.equal(lion.stats.w, 16);
  assert.equal(lion.stats.invuln, '4+');

  // UNIQUE: TERMINATOR mutex between Wrath of the Rock (2DP) and Terminator Storm Force (1DP)!
  const mutexRoster: ArmyRoster = {
    ...STARTER_1000_DA_ROSTER,
    battleSize: 'strike-force',
    selectedDetachmentIds: ['da-wrath-of-the-rock', 'sm-terminator-storm-force'],
  };
  const mutexEval = evaluateRoster(mutexRoster, daConfig.baseline);
  assert.equal(mutexEval.isValid, false);
  assert.ok(
    mutexEval.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'),
    'Wrath of the Rock and Terminator Storm Force must conflict on exclusiveTag: Terminator'
  );

  // Darkflight Pursuit grants BATTLELINE to Outrider Squad (allowing 4 copies instead of 3!)
  const outDs = daById.get('sm-outrider-squad')!;
  const outriderBattlelineRoster: ArmyRoster = {
    id: 'da-darkflight-test',
    name: 'Darkflight Test',
    factionId: 'dark-angels',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['da-darkflight-pursuit'],
    updatedAt: '2026-12-01T20:00:00Z',
    units: [
      { ...createDefaultRosterUnit(daById.get('da-sammael')!), instanceId: 'sam', isWarlord: true },
      { ...createDefaultRosterUnit(outDs), instanceId: 'out-1' },
      { ...createDefaultRosterUnit(outDs), instanceId: 'out-2' },
      { ...createDefaultRosterUnit(outDs), instanceId: 'out-3' },
      { ...createDefaultRosterUnit(outDs), instanceId: 'out-4' },
    ],
  };
  const dfEval = evaluateRoster(outriderBattlelineRoster, daConfig.baseline);
  assert.equal(
    dfEval.issues.some((i) => i.code === 'RULE_OF_THREE'),
    false,
    'Darkflight Pursuit must grant BATTLELINE to Outrider Squad so 4 copies are legal'
  );

  // Inherited CombatDoctrinesWidget works automatically on Dark Angels
  const daWidgets = getFactionArmyRuleWidgets('dark-angels', 'command', 'mine');
  assert.ok(daWidgets.some((w) => w.id === 'sm-combat-doctrines'));
});

test('Part 3 — Dark Angels 0-error 1k & 2k starters, Step 4 formations (Azrael + ICC, Terminator Chaplain + DWK, RW Command Support), and 40K11E share code', () => {
  const eval1k = evaluateRoster(STARTER_1000_DA_ROSTER, daConfig.baseline);
  assert.equal(eval1k.isValid, true, `DA 1k issues: ${eval1k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval1k.totalPoints, 1000);
  assert.equal(eval1k.dpUsed, 2);

  const eval2k = evaluateRoster(DEFAULT_DA_ROSTER, daConfig.baseline);
  assert.equal(eval2k.isValid, true, `DA 2k issues: ${eval2k.issues.map((i) => i.messageZh).join('; ')}`);
  assert.equal(eval2k.totalPoints, 1985);
  assert.equal(eval2k.dpUsed, 3);

  // Step 4: Terminator Chaplain -> both Deathwing Knights squads
  const daById = new Map(daConfig.units.map((u) => [u.id, u]));
  const battle = createBattleFromRoster(DEFAULT_DA_ROSTER, daConfig.baseline);
  const chapt = battle.liveUnits.find((u) => u.unitId === 'sm-chaplain-terminator')!;
  const chaptTargets = getEligibleBodyguardOptions(chapt, battle.liveUnits, daById);
  assert.equal(chaptTargets.length, 2);
  assert.ok(chaptTargets.every((o) => o.bodyguard.unitId === 'da-deathwing-knights'));

  // Ravenwing Command Squad (Support) can co-attach alongside Sammael on Ravenwing Black Knights!
  const rwRoster: ArmyRoster = {
    id: 'da-rw-support-test',
    name: 'RW Support Test',
    factionId: 'dark-angels',
    battleSize: 'incursion',
    selectedDetachmentIds: ['da-darkflight-pursuit'],
    updatedAt: '2026-12-01T20:00:00Z',
    units: [
      { ...createDefaultRosterUnit(daById.get('da-sammael')!), instanceId: 'rw-sam', isWarlord: true },
      { ...createDefaultRosterUnit(daById.get('da-ravenwing-command-squad')!), instanceId: 'rw-cmd' },
      { ...createDefaultRosterUnit(daById.get('da-ravenwing-black-knights')!), instanceId: 'rw-bk' },
    ],
  };
  const rwBattle = createBattleFromRoster(rwRoster, daConfig.baseline);
  const afterSam = applyLeaderAttachmentChange(rwBattle.liveUnits, 'rw-sam', 'rw-bk', daById);
  assert.equal(afterSam.error, undefined);
  const afterCmd = applyLeaderAttachmentChange(afterSam.units, 'rw-cmd', 'rw-bk', daById);
  assert.equal(afterCmd.error, undefined, 'Ravenwing Command Squad (Support) must legally co-attach with Sammael');

  // Deathwing Terminator Squad Plasma Cannon deducts Storm Bolter to ×4
  const dwtDs = daById.get('da-deathwing-terminator-squad')!;
  const dwtPc = createDefaultRosterUnit(dwtDs);
  dwtPc.modelSelections[1].choices['da-deathwing-terminator-squad-opt4'] = 'da-deathwing-terminator-squad-opt4-3';
  const dwtPcRanged = Object.fromEntries(
    resolveUnitLoadout(dwtDs, dwtPc, 'dark-angels').rangedWeapons.map((r) => [
      r.weapon.id,
      r.equippedCount,
    ])
  );
  assert.equal(dwtPcRanged['dwt-sb'], 4);
  assert.equal(dwtPcRanged['dwt-pc'], 1);

  // Share code roundtrip
  const code = encodeRosterShareCode(DEFAULT_DA_ROSTER);
  assert.ok(code.startsWith('40K11E:'));
  const decoded = decodeRosterShareCode(code, daConfig.baseline);
  assert.equal(decoded.factionId, 'dark-angels');
  assert.equal(decoded.units.length, DEFAULT_DA_ROSTER.units.length);
});
