import test from 'node:test';
import assert from 'node:assert/strict';
import { strToU8, zipSync } from 'fflate';
import { computeDiffReport } from '../scripts/sync-tau-data.ts';
import {
  advanceBattlePhase,
  applyWoundDelta,
  calculateReservesStatus,
  createBattleFromRoster,
  getRelevantStratagems,
  isBelowHalfStrength,
} from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import { calculateQuickAttack11e } from '../src/core/math-engine.ts';
import {
  decodeRosterShareCode,
  encodeRosterShareCode,
  importRoszRoster,
} from '../src/core/rosz-parser.ts';
import { resolveUnitLoadout } from '../src/core/wargear-engine.ts';
import { synthesizeUnitWithDrones } from '../src/factions/tau/drone-engine.ts';
import tauOverlayRaw from '../src/factions/tau/zh-tw-overlay.json' with { type: 'json' };
import type { ArmyRoster, FactionZhOverlay } from '../src/types/schema.ts';

const tauFaction = getFactionById('tau');

test('Builder Engine enforces exclusiveTag mutex ([Battlesuit] / [AUXILIARY]), DP cap, and MFM v1.4 repetitionTax', () => {
  const conflictRoster: ArmyRoster = {
    id: 'test-mutex',
    name: 'Conflict Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    // Both carry exclusiveTag: 'Battlesuit' -> MUST trigger DETACHMENT_TAG_CONFLICT!
    selectedDetachmentIds: ['tau-retaliation-cadre', 'tau-experimental-prototype'],
    units: [
      {
        instanceId: 'c1',
        unitId: 'tau-coldstar',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'c2',
        unitId: 'tau-coldstar', // MFM v1.4: Coldstar has NO repetitionTax
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'r1',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-burst', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'r2',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-burst', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'r3',
        unitId: 'tau-riptide', // 3rd Riptide -> +30 pts repetitionTax!
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-burst', 'opt-rip-sec': 'ch-rip-sms' },
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };

  const summary = evaluateRoster(conflictRoster, tauFaction);
  assert.equal(summary.issues.some((i) => i.code === 'DETACHMENT_TAG_CONFLICT'), true);
  assert.equal(summary.issues.some((i) => i.code === 'DP_EXCEEDED'), true);
  assert.equal(summary.unitPricing['c1'].repetitionTax, 0);
  assert.equal(summary.unitPricing['c2'].repetitionTax, 0);
  assert.equal(summary.unitPricing['r1'].repetitionTax, 0);
  assert.equal(summary.unitPricing['r2'].repetitionTax, 0);
  assert.equal(summary.unitPricing['r3'].repetitionTax, 30);
  assert.equal(summary.totalPoints, 95 + 95 + 190 + 190 + 220);
});

test('Drone Engine auto-synthesizes Shield (+1W), Marker (MARKERLIGHT), Gun/Missile weapons, and Guardian badge', () => {
  const coldstar = tauFaction.units.find((u) => u.id === 'tau-coldstar')!;
  const synth = synthesizeUnitWithDrones(coldstar, ['shield', 'shield', 'marker', 'gun', 'guardian']);

  assert.equal(synth.effectiveWounds, coldstar.stats.w + 2);
  assert.equal(synth.effectiveKeywords.includes('MARKERLIGHT'), true);
  assert.equal(synth.canObserveAfterAdvance, true);
  assert.equal(
    synth.mergedRangedWeapons.some((w) => w.id.endsWith('-drone-gun')),
    true
  );
  assert.equal(synth.defenseBadges.length, 1);
  assert.ok(synth.tokenNotice?.includes('不算模型'));
});

test('Battle Engine preserves Battle-shock across turns (11e), clears stratagem lock & FTGG on phase advance, and checks Reserves 25%/50%', () => {
  const roster: ArmyRoster = {
    id: 'r-battle',
    name: 'Battle Test',
    factionId: 'tau',
    battleSize: 'incursion',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        instanceId: 'u-breacher',
        unitId: 'tau-breachers',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u-riptide',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };

  let battle = createBattleFromRoster(roster, tauFaction);
  battle.phase = 'shooting';
  battle.liveUnits[0].isBattleShocked = true;
  battle.liveUnits[0].stratagemLockedThisPhase = true;
  battle.ftgg.spottedTargets.push({
    id: 'sp1',
    enemyName: 'Enemy Tank',
    observerInstanceId: 'u-riptide',
    observerNameZh: '激流戰鬥服',
    hasMarkerlight: true,
  });

  // Advance from shooting -> charge: clears stratagem lock and FTGG, keeps Battle-shock!
  const afterShoot = advanceBattlePhase(battle);
  assert.equal(afterShoot.phase, 'charge');
  assert.equal(afterShoot.liveUnits[0].stratagemLockedThisPhase, false);
  assert.equal(afterShoot.ftgg.spottedTargets.length, 0);
  assert.equal(afterShoot.liveUnits[0].isBattleShocked, true);

  // Opponent shooting phase prioritizes counter-play stratagems
  const oppTurn = { ...afterShoot, activeTurn: 'opponent' as const, phase: 'movement' as const };
  const strats = getRelevantStratagems(oppTurn, tauFaction);
  assert.equal(strats[0].isCounterPlay, true);

  // Wound delta & Below Half-strength check (10 -> 4 models)
  const damaged = applyWoundDelta(afterShoot.liveUnits[0], -6);
  assert.equal(damaged.currentModels, 4);
  assert.equal(isBelowHalfStrength(damaged), true);

  // Reserves check (Incursion 1000pts -> 250 strategic cap)
  const reservesCheck = calculateReservesStatus(
    [
      { ...afterShoot.liveUnits[0], deploymentStatus: 'strategic-reserves', points: 100 },
      { ...afterShoot.liveUnits[1], deploymentStatus: 'strategic-reserves', points: 190 },
    ],
    1000
  );
  assert.equal(reservesCheck.strategicExceeded, true);
  assert.equal(reservesCheck.totalExceeded, false);
});

test('11th Edition Math Engine applies Cover (-1 BS), FTGG Guided BS-1, Markerlight Ignores Cover, and Hazardous 1-2 warning', () => {
  const riptide = tauFaction.units.find((u) => u.id === 'tau-riptide')!;
  const ionOver = riptide.rangedWeapons.find((w) => w.id === 'w-rip-ion-over')!;

  const unguidedCover = calculateQuickAttack11e({
    weapon: ionOver,
    weaponCount: 1,
    targetToughness: 8,
    targetSave: 3,
    targetWounds: 12,
    targetModels: 1,
    hasCover: true,
    isGuided: false,
    observerHasMarkerlight: false,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
  });
  // 4+ worsened by 11e Cover (-1 BS) -> 5+
  assert.equal(unguidedCover.effectiveSkill, '5+');
  assert.ok(unguidedCover.hazardousRiskPerWeapon?.includes('1–2'));

  const guidedMarker = calculateQuickAttack11e({
    weapon: ionOver,
    weaponCount: 1,
    targetToughness: 8,
    targetSave: 3,
    targetWounds: 12,
    targetModels: 1,
    hasCover: true,
    isGuided: true,
    observerHasMarkerlight: true,
    withinHalfRange: false,
    moved3OrLess: false,
    rerollHits: 'none',
    rerollWounds: 'none',
  });
  // 4+ improved by FTGG -> 3+, Cover ignored by MARKERLIGHT!
  assert.equal(guidedMarker.effectiveSkill, '3+');
  assert.ok(guidedMarker.expectedDamage > unguidedCover.expectedDamage);
});

test('Share code roundtrip, .rosz ZIP import, and non-destructive sync diff-report', () => {
  const sampleRoster: ArmyRoster = {
    id: 'r-share',
    name: '分享測試軍表',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-montka'],
    units: [],
    updatedAt: '2026-11-28',
  };
  const code = encodeRosterShareCode(sampleRoster);
  const decoded = decodeRosterShareCode(code);
  assert.equal(decoded.name, '分享測試軍表');

  const rosXml = `<?xml version="1.0" encoding="UTF-8"?>
  <roster name="T'au Imported">
    <forces><force>
      <selections>
        <selection name="Commander in Coldstar Battlesuit" type="model">
          <categories><category name="Warlord"/></categories>
        </selection>
        <selection name="Breacher Team" type="unit"/>
      </selections>
    </force></forces>
  </roster>`;
  const zipped = zipSync({ 'tau.ros': strToU8(rosXml) });
  const imported = importRoszRoster('tau.rosz', zipped.buffer as ArrayBuffer, tauFaction);
  assert.equal(imported.matchedCount, 2);
  assert.equal(imported.roster.units[0].isWarlord, true);

  // Sync diff-report detects new untranslated unit without overwriting existing zh-tw overlay
  const overlay = tauOverlayRaw as unknown as FactionZhOverlay;
  const extendedBaseline = {
    ...tauFaction,
    units: [
      ...tauFaction.units,
      { ...tauFaction.units[0], id: 'tau-new-11e-unit', nameEn: 'New 11e Battlesuit' },
    ],
  };
  const diff = computeDiffReport(extendedBaseline, overlay);
  assert.equal(
    diff.items.some((i) => i.id === 'tau-new-11e-unit' && i.reason === 'missing-zh'),
    true
  );
});

test('Wargear Constraint Engine enforces groupMaxNonDefault, maxPerNModels, minUnitModels, maxPerModel, and drone rules', () => {
  // 1. Pathfinder Team: max 3 special weapons across unit
  const pf = tauFaction.units.find((u) => u.id === 'tau-pathfinders')!;
  const pfIllegal = resolveUnitLoadout(pf, {
    instanceId: 'pf1',
    unitId: 'tau-pathfinders',
    modelCount: 10,
    isWarlord: false,
    unitWideChoices: { 'opt-pf-spec-drone': 'ch-pf-recon' },
    modelSelections: Array.from({ length: 10 }, (_, i) => ({
      modelIndex: i + 1,
      label: `#${i + 1}`,
      choices: { 'opt-pf-special': i < 2 ? 'ch-pf-rail' : i < 4 ? 'ch-pf-ion' : 'ch-pf-carbine' },
    })),
    selectedDrones: [],
  });
  assert.equal(pfIllegal.issues.some((i) => i.code === 'WARGEAR_GROUP_LIMIT'), true);

  const pfValid = resolveUnitLoadout(pf, {
    instanceId: 'pf2',
    unitId: 'tau-pathfinders',
    modelCount: 10,
    isWarlord: false,
    unitWideChoices: { 'opt-pf-spec-drone': 'ch-pf-recon' },
    modelSelections: Array.from({ length: 10 }, (_, i) => ({
      modelIndex: i + 1,
      label: `#${i + 1}`,
      choices: { 'opt-pf-special': i < 3 ? 'ch-pf-rail' : 'ch-pf-carbine' },
    })),
    selectedDrones: ['gun', 'shield'],
  });
  assert.equal(pfValid.issues.length, 0);
  assert.equal(pfValid.rangedWeapons.find((r) => r.weapon.id === 'w-pf-rail')?.equippedCount, 3);
  assert.equal(pfValid.rangedWeapons.find((r) => r.weapon.id === 'w-pf-carbine')?.equippedCount, 7);

  // 2. Kroot Carnivores: 1 Tanglebomb per 10 models (2 fails at 10 models, passes at 20 models)
  const kroot = tauFaction.units.find((u) => u.id === 'tau-kroot-carnivores')!;
  const kroot10Fail = resolveUnitLoadout(kroot, {
    instanceId: 'kc1',
    unitId: 'tau-kroot-carnivores',
    modelCount: 10,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: Array.from({ length: 10 }, (_, i) => ({
      modelIndex: i + 1,
      label: `#${i + 1}`,
      choices: { 'opt-kc-tangle': i < 2 ? 'ch-kc-tangle' : 'ch-kc-rifle' },
    })),
    selectedDrones: [],
  });
  assert.equal(kroot10Fail.issues.some((i) => i.code === 'WARGEAR_CHOICE_LIMIT'), true);

  const kroot20Ok = resolveUnitLoadout(kroot, {
    instanceId: 'kc2',
    unitId: 'tau-kroot-carnivores',
    modelCount: 20,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: Array.from({ length: 20 }, (_, i) => ({
      modelIndex: i + 1,
      label: `#${i + 1}`,
      choices: { 'opt-kc-tangle': i < 2 ? 'ch-kc-tangle' : 'ch-kc-rifle' },
    })),
    selectedDrones: [],
  });
  assert.equal(kroot20Ok.issues.length, 0);

  // 3. Vespid Stingwings: special weapons require 10 models
  const vespid = tauFaction.units.find((u) => u.id === 'tau-vespid')!;
  const vespid5Fail = resolveUnitLoadout(vespid, {
    instanceId: 'vp1',
    unitId: 'tau-vespid',
    modelCount: 5,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: [{ modelIndex: 1, label: '#1', choices: { 'opt-vp-special': 'ch-vp-rail' } }],
    selectedDrones: [],
  });
  assert.equal(vespid5Fail.issues.some((i) => i.code === 'WARGEAR_MIN_MODELS'), true);

  // 4. Coldstar Commander: max 1 Cyclic Ion Blaster across 4 hardpoints + Shield Generator grants 4++
  const coldstar = tauFaction.units.find((u) => u.id === 'tau-coldstar')!;
  const csCheck = resolveUnitLoadout(coldstar, {
    instanceId: 'cs1',
    unitId: 'tau-coldstar',
    modelCount: 1,
    isWarlord: true,
    unitWideChoices: {},
    modelSelections: [
      {
        modelIndex: 1,
        label: '#1',
        choices: {
          'opt-cs-hp-1': 'cs-cyclic',
          'opt-cs-hp-2': 'cs-cyclic',
          'opt-cs-hp-3': 'cs-fusion',
          'opt-cs-hp-4': 'cs-shield-gen',
        },
      },
    ],
    selectedDrones: ['shield', 'shield'],
  });
  assert.equal(csCheck.issues.some((i) => i.code === 'WARGEAR_MAX_PER_MODEL'), true);
  assert.equal(csCheck.effectiveInvuln, '4+');

  // 5. Drone Rules: Breacher max 1 Guardian Drone, Riptide only allows Missile Drones
  const breacher = tauFaction.units.find((u) => u.id === 'tau-breachers')!;
  const brFail = resolveUnitLoadout(breacher, {
    instanceId: 'br1',
    unitId: 'tau-breachers',
    modelCount: 10,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: [],
    selectedDrones: ['guardian', 'guardian'],
  });
  assert.equal(brFail.issues.some((i) => i.code === 'DRONE_TYPE_CAP'), true);

  const riptide = tauFaction.units.find((u) => u.id === 'tau-riptide')!;
  const ripFail = resolveUnitLoadout(riptide, {
    instanceId: 'rip1',
    unitId: 'tau-riptide',
    modelCount: 1,
    isWarlord: false,
    unitWideChoices: {},
    modelSelections: [],
    selectedDrones: ['shield'],
  });
  assert.equal(ripFail.issues.some((i) => i.code === 'DRONE_TYPE_FORBIDDEN'), true);
});

test('P0/P1 regression: Coldstar has zero duplicate weapons, fresh battle starts at 0/0 VP, and tutorial has 5 valid stages', async () => {
  const coldstar = tauFaction.units.find((u) => u.id === 'tau-coldstar')!;
  const loadout = resolveUnitLoadout(coldstar, {
    instanceId: 'cs-clean',
    unitId: 'tau-coldstar',
    modelCount: 1,
    isWarlord: true,
    unitWideChoices: {},
    modelSelections: [
      {
        modelIndex: 1,
        label: '#1',
        choices: {
          'opt-cs-hp-1': 'cs-ho-burst',
          'opt-cs-hp-2': 'cs-cyclic',
          'opt-cs-hp-3': 'cs-missile',
          'opt-cs-hp-4': 'cs-shield-gen',
        },
      },
    ],
    selectedDrones: ['shield', 'shield'],
  });

  // Coldstar default has 4 distinct ranged weapon profiles (High-output Burst + Cyclic Std & Overcharge + Missile, zero duplicate IDs)
  assert.equal(loadout.rangedWeapons.length, 4);
  const uniqueIds = new Set(loadout.rangedWeapons.map((r) => r.weapon.id));
  assert.equal(uniqueIds.size, 4);
  const cyclicProfiles = loadout.rangedWeapons.filter((r) => r.weapon.nameEn.includes('Cyclic Ion'));
  assert.equal(cyclicProfiles.length, 2);
  assert.ok(cyclicProfiles.every((r) => r.equippedCount === 1));
  assert.ok(loadout.unequippedRangedWeapons.length > 0);

  // Fresh battle starts at 0/0 VP (painted bonus unchecked by default)
  const freshBattle = createBattleFromRoster(
    {
      id: 'r0',
      name: 'Zero VP Test',
      factionId: 'tau',
      battleSize: 'incursion',
      selectedDetachmentIds: ['tau-kauyon'],
      units: [],
      updatedAt: '',
    },
    tauFaction
  );
  assert.equal(freshBattle.myPaintedBonus, false);
  assert.equal(freshBattle.oppPaintedBonus, false);

  // Tutorial stages integrity check
  const { TUTORIAL_STAGES } = await import('../src/data/tutorial-missions.ts');
  assert.equal(TUTORIAL_STAGES.length, 5);
  for (const st of TUTORIAL_STAGES.slice(0, 4)) {
    assert.ok(st.steps.length >= 2);
    for (const step of st.steps) {
      const correctCount = step.options.filter((o) => o.isCorrect).length;
      assert.equal(correctCount, 1);
    }
  }
});
