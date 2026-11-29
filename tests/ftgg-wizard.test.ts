import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { getFactionById } from '../src/core/faction-registry.ts';
import {
  evaluateGuidedUnitComparisons,
  evaluateObserverCandidates,
  validateSpottedTargetInput,
} from '../src/factions/tau/ftgg-engine.ts';
import type { ArmyRoster, FtggSpottedTarget } from '../src/types/schema.ts';

const tau = getFactionById('tau');

function buildFtggTestRoster(): ArmyRoster {
  return {
    id: 'ftgg-test',
    name: 'FTGG Test Force',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        instanceId: 'u-stealth',
        unitId: 'tau-stealth',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['marker'],
      },
      {
        instanceId: 'u-pathfinders',
        unitId: 'tau-pathfinders',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u-breachers',
        unitId: 'tau-breachers',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['guardian'],
      },
      {
        instanceId: 'u-kroot',
        unitId: 'tau-kroot-carnivores',
        modelCount: 10,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };
}

test('FTGG Observer validation blocks Battle-shocked, hasShot, Fortification, and Auxiliary units', () => {
  const roster = buildFtggTestRoster();
  const battle = createBattleFromRoster(roster, tau);
  battle.phase = 'shooting';
  // Mark Stealth as Battle-shocked, Pathfinders as already shot, Breachers as Fortification edge-case
  battle.liveUnits.find((u) => u.instanceId === 'u-stealth')!.isBattleShocked = true;
  battle.liveUnits.find((u) => u.instanceId === 'u-pathfinders')!.hasShot = true;
  battle.liveUnits.find((u) => u.instanceId === 'u-breachers')!.isFortification = true;

  const candidates = evaluateObserverCandidates(battle, roster, tau);
  const stealth = candidates.find((c) => c.unit.instanceId === 'u-stealth')!;
  const pathfinders = candidates.find((c) => c.unit.instanceId === 'u-pathfinders')!;
  const breachers = candidates.find((c) => c.unit.instanceId === 'u-breachers')!;
  const kroot = candidates.find((c) => c.unit.instanceId === 'u-kroot')!;

  assert.equal(stealth.eligible, false);
  assert.ok(stealth.blockedReasons.some((r) => r.includes('戰慄')));

  assert.equal(pathfinders.eligible, false);
  assert.ok(pathfinders.blockedReasons.some((r) => r.includes('已被選去射擊')));

  assert.equal(breachers.eligible, false);
  assert.ok(breachers.blockedReasons.some((r) => r.includes('要塞')));

  assert.equal(kroot.eligible, false);
  assert.ok(kroot.blockedReasons.some((r) => r.includes('為了更偉大的福祉')));
});

test('FTGG Target validation rejects invisible targets, missing manual observer, and duplicate enemy spots', () => {
  const roster = buildFtggTestRoster();
  const battle = createBattleFromRoster(roster, tau);
  battle.phase = 'shooting';

  const candidates = evaluateObserverCandidates(battle, roster, tau);
  const stealth = candidates.find((c) => c.unit.instanceId === 'u-stealth')!;
  assert.equal(stealth.eligible, true);

  // Must not auto-select observer
  const noObs = validateSpottedTargetInput(battle, undefined, 'Enemy Marines', true);
  assert.equal(noObs.ok, false);

  // Must be visible
  const notVisible = validateSpottedTargetInput(battle, stealth, 'Enemy Marines', false);
  assert.equal(notVisible.ok, false);

  // First valid spot succeeds
  const valid = validateSpottedTargetInput(battle, stealth, 'Enemy Marines', true);
  assert.equal(valid.ok, true);

  // Duplicate enemy in same phase is rejected
  battle.ftgg.spottedTargets.push({
    id: 'sp-1',
    enemyName: 'Enemy Marines',
    observerInstanceId: 'u-stealth',
    observerNameZh: stealth.unit.nameZh,
    hasMarkerlight: true,
  });
  const pathfinders = candidates.find((c) => c.unit.instanceId === 'u-pathfinders')!;
  const dup = validateSpottedTargetInput(battle, pathfinders, 'enemy marines', true);
  assert.equal(dup.ok, false);
  assert.ok(!dup.ok && dup.error.includes('只能被標記一次'));
});

test('FTGG Guided comparisons compute Stealth reroll-1s boost and Pathfinder Target Uploaded self-guidance', () => {
  const roster = buildFtggTestRoster();
  const battle = createBattleFromRoster(roster, tau);
  battle.phase = 'shooting';

  const targetProfile = {
    toughness: 4,
    save: 3,
    wounds: 2,
    models: 5,
    hasCover: true,
  };

  // Case A: Stealth Battlesuits observing -> Breachers gain BS +1, Ignores Cover, and reroll 1s to hit & wound
  const stealthSpot: FtggSpottedTarget = {
    id: 'sp-stealth',
    enemyName: 'Intercessors',
    observerInstanceId: 'u-stealth',
    observerNameZh: '隱形戰鬥服',
    observerUnitId: 'tau-stealth',
    hasMarkerlight: true,
    grantsRerollOnes: true,
    targetVisible: true,
    targetProfile,
  };
  const stealthGuided = evaluateGuidedUnitComparisons(battle, roster, tau, stealthSpot);
  const breacherWithStealth = stealthGuided.find((g) => g.unit.instanceId === 'u-breachers')!;
  assert.ok(breacherWithStealth);
  // Stealth itself is NOT listed as Guided
  assert.equal(stealthGuided.some((g) => g.unit.instanceId === 'u-stealth'), false);
  // Kroot Auxiliary is NOT listed as Guided
  assert.equal(stealthGuided.some((g) => g.unit.instanceId === 'u-kroot'), false);
  assert.ok(breacherWithStealth.guidedHitRatePct > breacherWithStealth.unmarkedHitRatePct);
  assert.ok(breacherWithStealth.damageDelta > 0);
  assert.ok(breacherWithStealth.activeBuffLabels.some((l) => l.includes('前線觀測')));

  // Compare vs regular observer without Stealth reroll-1s
  const normalSpot: FtggSpottedTarget = {
    ...stealthSpot,
    id: 'sp-normal',
    observerUnitId: 'tau-pathfinders',
    observerInstanceId: 'u-pathfinders',
    observerNameZh: '探路者小隊',
    grantsRerollOnes: false,
    isPathfinderSelfUpload: true,
  };
  const pfGuided = evaluateGuidedUnitComparisons(battle, roster, tau, normalSpot);
  const breacherWithoutStealth = pfGuided.find((g) => g.unit.instanceId === 'u-breachers')!;
  assert.ok(breacherWithStealth.guidedDamage > breacherWithoutStealth.guidedDamage);

  // Case B: Pathfinders "Target Uploaded" self-guidance against its own spotted target
  const pfSelf = pfGuided.find((g) => g.unit.instanceId === 'u-pathfinders')!;
  assert.ok(pfSelf, 'Pathfinders should be included via Target Uploaded for its own spotted target');
  assert.equal(pfSelf.isSelfTargetUploaded, true);
  assert.ok(pfSelf.guidedHitRatePct > pfSelf.unmarkedHitRatePct);
  assert.ok(pfSelf.damageDelta > 0);
  assert.ok(pfSelf.activeBuffLabels.some((l) => l.includes('目標已上傳')));
});
