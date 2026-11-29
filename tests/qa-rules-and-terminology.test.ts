import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canUnitDeepStrike,
  createDefaultRosterUnit,
  evaluateRoster,
  isUnitEligibleForEnhancements,
} from '../src/core/builder-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import { compareRosters } from '../src/core/roster-role-classifier.ts';
import { decodeRosterShareCode } from '../src/core/rosz-parser.ts';
import metaWeeklyRaw from '../src/data/meta-weekly.json' with { type: 'json' };
import {
  formatDetachmentIds,
  TAU_ARMY_RULE_DISPLAY,
  TAU_DETACHMENT_TERMS,
} from '../src/data/tau-terminology.ts';
import type { ArmyRoster, MetaWeeklyData } from '../src/types/schema.ts';

const tau = getFactionById('tau');
const metaData = metaWeeklyRaw as unknown as MetaWeeklyData;

test('Rules QA #1: Farsight and Ethereal cannot coexist in the same army roster', () => {
  const farsightDs = tau.units.find((u) => u.id === 'tau-farsight')!;
  const etherealDs = tau.units.find((u) => u.id === 'tau-ethereal')!;

  const farsightUnit = { ...createDefaultRosterUnit(farsightDs), isWarlord: true };
  const etherealUnit = createDefaultRosterUnit(etherealDs);

  const conflictRoster: ArmyRoster = {
    id: 'r-conflict',
    name: 'Farsight + Ethereal Conflict Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-montka'],
    units: [farsightUnit, etherealUnit],
    updatedAt: '2026-11-29T00:00:00Z',
  };

  const summary = evaluateRoster(conflictRoster, tau);
  assert.equal(summary.isValid, false);
  assert.ok(
    summary.issues.some(
      (i) => i.code === 'FARSIGHT_ETHEREAL_CONFLICT' && i.severity === 'error'
    ),
    'Should flag FARSIGHT_ETHEREAL_CONFLICT error'
  );

  // Removing Ethereal resolves the conflict
  const cleanSummary = evaluateRoster({ ...conflictRoster, units: [farsightUnit] }, tau);
  assert.equal(
    cleanSummary.issues.some((i) => i.code === 'FARSIGHT_ETHEREAL_CONFLICT'),
    false
  );
  assert.equal(cleanSummary.isValid, true);
});

test('Rules QA #2: Enhancements are strictly limited to non-Epic Hero CHARACTER units', () => {
  const coldstar = tau.units.find((u) => u.id === 'tau-coldstar')!;
  const fireblade = tau.units.find((u) => u.id === 'tau-fireblade')!;
  const farsight = tau.units.find((u) => u.id === 'tau-farsight')!;
  const shadowsun = tau.units.find((u) => u.id === 'tau-shadowsun')!;

  assert.equal(isUnitEligibleForEnhancements(coldstar), true);
  assert.equal(isUnitEligibleForEnhancements(fireblade), true);
  assert.equal(isUnitEligibleForEnhancements(farsight), false);
  assert.equal(isUnitEligibleForEnhancements(shadowsun), false);

  for (const nonCharId of [
    'tau-breachers',
    'tau-devilfish',
    'tau-crisis-fireknife',
    'tau-stealth',
    'tau-pathfinders',
  ]) {
    const ds = tau.units.find((u) => u.id === nonCharId)!;
    assert.equal(
      isUnitEligibleForEnhancements(ds),
      false,
      `${ds.nameEn} must NOT be eligible for Enhancements`
    );
  }

  // Even upgrade enhancements on a non-character unit must be rejected by evaluateRoster
  const breachers = tau.units.find((u) => u.id === 'tau-breachers')!;
  const invalidRoster: ArmyRoster = {
    id: 'r-enh-nonchar',
    name: 'Non-Character Enhancement Check',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-advanced-acquisition'],
    units: [
      { ...createDefaultRosterUnit(coldstar), isWarlord: true },
      { ...createDefaultRosterUnit(breachers), enhancementId: 'enh-opposing-particle' },
    ],
    updatedAt: '2026-11-29T00:00:00Z',
  };

  const summary = evaluateRoster(invalidRoster, tau);
  assert.equal(summary.isValid, false);
  assert.ok(summary.issues.some((i) => i.code === 'ENHANCEMENT_ROLE_INVALID'));
});

test('Rules QA #4: Crisis Fireknife and all Crisis Battlesuits are eligible for Deep Strike', () => {
  for (const dsId of [
    'tau-crisis-fireknife',
    'tau-crisis-starscythe',
    'tau-crisis-sunforge',
    'tau-coldstar',
    'tau-enforcer',
    'tau-farsight',
    'tau-leg-cmd-crisis',
  ]) {
    const ds = tau.units.find((u) => u.id === dsId)!;
    assert.equal(canUnitDeepStrike(ds), true, `${ds.nameEn} should be eligible for Deep Strike`);
  }

  for (const groundId of ['tau-breachers', 'tau-devilfish', 'tau-pathfinders']) {
    const ds = tau.units.find((u) => u.id === groundId)!;
    assert.equal(canUnitDeepStrike(ds), false, `${ds.nameEn} should NOT have Deep Strike`);
  }
});

test('Terminology SSOT: Detachments, Army Rule (為了上上善道), and Meta reference list titles are 100% unified', () => {
  assert.equal(tau.armyRuleNameZh, TAU_ARMY_RULE_DISPLAY);
  assert.ok(tau.armyRuleNameZh?.includes('為了上上善道'));

  for (const det of tau.detachments) {
    const canonical = TAU_DETACHMENT_TERMS[det.id];
    assert.ok(canonical, `Missing SSOT terminology entry for ${det.id}`);
    assert.equal(det.nameZh, canonical.nameZh);
    assert.equal(det.nameEn, canonical.nameEn);
  }

  const dummyMine: ArmyRoster = {
    id: 'mine',
    name: 'My Roster',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [],
    updatedAt: '2026-11-29T00:00:00Z',
  };

  for (const list of metaData.lists) {
    const decoded = decodeRosterShareCode(list.shareCode);
    assert.equal(
      decoded.name,
      list.title,
      `Meta list ${list.id} card title and decoded shareCode name must match`
    );
    assert.equal(
      list.detachment,
      formatDetachmentIds(decoded.selectedDetachmentIds),
      `Meta list ${list.id} detachment label must match SSOT`
    );
    const cmp = compareRosters(decoded, dummyMine, tau);
    assert.equal(cmp.refName, list.title);
  }
});
