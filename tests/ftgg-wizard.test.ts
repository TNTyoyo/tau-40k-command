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
  assert.ok(kroot.blockedReasons.some((r) => r.includes('為了上上善道')));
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

test('FTGG Redesign: Duplicate numbering (#1/#2), non-jumping observer sort, BS thresholds, alt-profile flags & event log sync', async () => {
  const { useAppStore } = await import('../src/store/useAppStore.ts');
  const roster: ArmyRoster = {
    id: 'ftgg-redesign-test',
    name: 'FTGG Redesign Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        instanceId: 'st-1',
        unitId: 'tau-stealth',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['marker'],
      },
      {
        instanceId: 'st-2',
        unitId: 'tau-stealth',
        modelCount: 3,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['marker'],
      },
      {
        instanceId: 'rip-1',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion' },
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'rip-2',
        unitId: 'tau-riptide',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: { 'opt-rip-main': 'ch-rip-ion' },
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };

  const battle = createBattleFromRoster(roster, tau);
  battle.phase = 'shooting';

  // 1. Duplicate units get #1 / #2 suffixes & order stays identical after marking st-1
  const before = evaluateObserverCandidates(battle, roster, tau);
  const beforeOrder = before.map((c) => c.unit.instanceId);
  assert.equal(before.find((c) => c.unit.instanceId === 'st-1')?.displayNameZh, '隱形戰鬥服 #1');
  assert.equal(before.find((c) => c.unit.instanceId === 'st-2')?.displayNameZh, '隱形戰鬥服 #2');
  assert.equal(before.find((c) => c.unit.instanceId === 'rip-1')?.displayNameZh, '激流戰鬥服 #1');
  assert.equal(before.find((c) => c.unit.instanceId === 'rip-2')?.displayNameZh, '激流戰鬥服 #2');

  battle.ftgg.spottedTargets.push({
    id: 'sp-st-1',
    enemyName: '敵方載具',
    observerInstanceId: 'st-1',
    observerUnitId: 'tau-stealth',
    observerNameZh: '隱形戰鬥服 #1',
    hasMarkerlight: true,
    grantsRerollOnes: true,
  });

  const after = evaluateObserverCandidates(battle, roster, tau);
  assert.deepEqual(
    after.map((c) => c.unit.instanceId),
    beforeOrder,
    'Observer button order must NOT jump when an observer activates'
  );

  // 2. Step ② shows #1/#2 numbering, tabletop BS 4+ → 3+, and separates Standard/Overcharge profiles
  const guided = evaluateGuidedUnitComparisons(battle, roster, tau, battle.ftgg.spottedTargets[0]);
  const rip1 = guided.find((g) => g.unit.instanceId === 'rip-1')!;
  assert.equal(rip1.displayNameZh, '激流戰鬥服 #1');
  assert.equal(rip1.bsSummaryZh, 'BS 4+ → 3+');
  const ionProfiles = rip1.rangedWeapons.filter((w) => w.weapon.nameEn.includes('Ion Accelerator'));
  assert.equal(ionProfiles.length, 2, 'Standard & Overcharge must stay separate rows');
  assert.ok(ionProfiles.every((w) => w.isAltProfile), 'Mutually exclusive Ion profiles must be flagged isAltProfile');
  assert.ok(ionProfiles.every((w) => w.baseBs === '4+' && w.guidedBs === '3+'));

  // 3. Store recordGuidedShot writes directly to battle.logs and toggles hasShot cleanly
  const store = useAppStore.getState();
  store.setActiveFactionId('tau');
  store.setRoster(roster);
  store.startQuickBattle();
  useAppStore.getState().setPhaseDirect('shooting');
  useAppStore.getState().recordGuidedShot('rip-1', {
    unitDisplayName: '激流戰鬥服 #1',
    targetName: '敵方載具',
    buffSummary: 'BS 4+ → 3+ · 無視掩體',
    fired: true,
  });
  const bAfterFire = useAppStore.getState().battle!;
  assert.equal(bAfterFire.liveUnits.find((u) => u.instanceId === 'rip-1')?.hasShot, true);
  assert.equal(bAfterFire.ftgg.guidedUnitIds.includes('rip-1'), true);
  assert.ok(
    bAfterFire.logs[0].message.includes('FTGG 引導射擊') &&
      bAfterFire.logs[0].message.includes('激流戰鬥服 #1') &&
      bAfterFire.logs[0].message.includes('敵方載具')
  );

  // Toggle off cancels hasShot & guidedUnitIds
  useAppStore.getState().recordGuidedShot('rip-1', {
    unitDisplayName: '激流戰鬥服 #1',
    targetName: '敵方載具',
    fired: false,
  });
  const bAfterCancel = useAppStore.getState().battle!;
  assert.equal(bAfterCancel.liveUnits.find((u) => u.instanceId === 'rip-1')?.hasShot, false);
  assert.equal(bAfterCancel.ftgg.guidedUnitIds.includes('rip-1'), false);
});
