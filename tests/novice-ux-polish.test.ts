import assert from 'node:assert/strict';
import test from 'node:test';
import { createBattleFromRoster } from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { createSampleDebriefReport } from '../src/core/debrief-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { findGlossaryEntry } from '../src/core/glossary-dict.ts';
import { evaluateGuidedUnitComparisons, evaluateObserverCandidates } from '../src/factions/tau/ftgg-engine.ts';
import { useAppStore } from '../src/store/useAppStore.ts';
import type { ArmyRoster } from '../src/types/schema.ts';

test('Novice UX P0 #1: Both ready factions default 2,000pt AND 1,000pt starter rosters are 100% legal (0 errors), while opt-in demo rosters trigger guardrails', () => {
  for (const factionId of ['tau', 'adeptus-custodes'] as const) {
    const cfg = getFactionConfig(factionId);

    // 2,000-pt default starter
    const eval2k = evaluateRoster(cfg.defaultRoster, cfg.baseline);
    assert.equal(eval2k.isValid, true, `${factionId} 2k default must be legal: ${JSON.stringify(eval2k.issues)}`);
    assert.equal(eval2k.issues.length, 0, `${factionId} 2k default must have 0 issues`);
    assert.ok(eval2k.totalPoints <= 2000, `${factionId} 2k points=${eval2k.totalPoints} must be <= 2000`);
    assert.ok(eval2k.dpUsed <= eval2k.dpLimit, `${factionId} 2k DP=${eval2k.dpUsed} must be <= ${eval2k.dpLimit}`);

    // 1,000-pt novice quick-start starter
    assert.ok(cfg.starter1000Roster, `${factionId} must define starter1000Roster`);
    assert.equal(cfg.starter1000Roster.battleSize, 'incursion');
    const eval1k = evaluateRoster(cfg.starter1000Roster, cfg.baseline);
    assert.equal(eval1k.isValid, true, `${factionId} 1k starter must be legal: ${JSON.stringify(eval1k.issues)}`);
    assert.equal(eval1k.issues.length, 0, `${factionId} 1k starter must have 0 issues`);
    assert.ok(eval1k.totalPoints <= 1000, `${factionId} 1k points=${eval1k.totalPoints} must be <= 1000`);
    assert.ok(eval1k.dpUsed <= 2, `${factionId} 1k DP=${eval1k.dpUsed} must be <= 2`);

    // Opt-in validation demo roster intentionally triggers errors
    assert.ok(cfg.validationDemoRoster, `${factionId} must define validationDemoRoster`);
    const evalDemo = evaluateRoster(cfg.validationDemoRoster, cfg.baseline);
    assert.equal(evalDemo.isValid, false, `${factionId} validation demo must intentionally fail validation`);
  }
});

test('Novice UX P0 #2: Sample battles and sample debrief reports are explicitly tagged isSample, and resetCurrentBattle clears cleanly', () => {
  const sampleReport = createSampleDebriefReport();
  assert.equal(sampleReport.isSample, true);

  const store = useAppStore.getState();
  store.setActiveFactionId('tau');
  store.launchCoachMatch();
  assert.equal(useAppStore.getState().battle?.isSample, true);

  // Resetting to quick creates a fresh non-sample official battle
  useAppStore.getState().resetCurrentBattle('quick');
  const official = useAppStore.getState().battle;
  assert.ok(official);
  assert.equal(official.isSample, false);
  assert.equal(official.round, 1);

  // Resetting to empty clears active faction battle cleanly
  useAppStore.getState().resetCurrentBattle('empty');
  assert.equal(useAppStore.getState().battle, null);
});

test('Novice UX P1 #3: 11e Builder glossary terms (DP, Repetition Tax, Enhancement Cap) exist and store jump works', () => {
  for (const term of ['DP', '累進稅', '強化上限']) {
    const entry = findGlossaryEntry(term);
    assert.ok(entry, `Glossary must include "${term}"`);
    assert.equal(entry.is11eChanged, true);
  }

  useAppStore.getState().openGlossaryTerm('累進稅');
  assert.equal(useAppStore.getState().activeTab, 'glossary');
  assert.equal(useAppStore.getState().glossarySearchQuery, '累進稅');
});

test('Novice UX P1 #4: FTGG blocks standalone Ethereals, flags Dedicated Transports without Markerlight, and merges attached Leader+Bodyguard names', () => {
  const tauCfg = getFactionConfig('tau');
  const tau = tauCfg.baseline;

  const roster: ArmyRoster = {
    id: 'ftgg-merge-test',
    name: 'FTGG Merge & Filter Test',
    factionId: 'tau',
    battleSize: 'strike-force',
    selectedDetachmentIds: ['tau-kauyon'],
    units: [
      {
        instanceId: 'u-eth',
        unitId: 'tau-ethereal',
        modelCount: 1,
        isWarlord: true,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
      {
        instanceId: 'u-fireblade',
        unitId: 'tau-fireblade',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: ['marker'],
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
        instanceId: 'u-devilfish',
        unitId: 'tau-devilfish',
        modelCount: 1,
        isWarlord: false,
        unitWideChoices: {},
        modelSelections: [],
        selectedDrones: [],
      },
    ],
    updatedAt: '',
  };

  const battle = createBattleFromRoster(roster, tau);
  battle.phase = 'shooting';
  // Attach Cadre Fireblade (with Marker Drone) to Breachers
  battle.liveUnits.find((u) => u.instanceId === 'u-fireblade')!.attachedToInstanceId = 'u-breachers';

  const candidates = evaluateObserverCandidates(battle, roster, tau);

  // Attached leader is NOT listed separately
  assert.equal(candidates.some((c) => c.unit.instanceId === 'u-fireblade'), false);

  // Bodyguard displays merged name AND inherits Markerlight from attached Fireblade's Marker Drone!
  const breachers = candidates.find((c) => c.unit.instanceId === 'u-breachers')!;
  assert.equal(breachers.eligible, true);
  assert.ok(breachers.displayNameZh.includes('攻堅小隊'));
  assert.ok(breachers.displayNameZh.includes('火刃首領'));
  assert.equal(breachers.hasMarkerlight, true);

  // Standalone Ethereal is blocked from observing
  const ethereal = candidates.find((c) => c.unit.instanceId === 'u-eth')!;
  assert.equal(ethereal.eligible, false);
  assert.ok(ethereal.blockedReasons.some((r) => r.includes('以太')));

  // Devilfish is flagged as Dedicated Transport without Markerlight and sorted AFTER Markerlight units
  const devilfish = candidates.find((c) => c.unit.instanceId === 'u-devilfish')!;
  assert.equal(devilfish.isDedicatedTransport, true);
  assert.equal(devilfish.hasMarkerlight, false);
  assert.ok(candidates.indexOf(breachers) < candidates.indexOf(devilfish));

  // Guided unit comparison also displays merged Leader+Bodyguard name
  const guided = evaluateGuidedUnitComparisons(battle, roster, tau, {
    id: 'sp-df',
    enemyName: 'Intercessors',
    observerInstanceId: 'u-devilfish',
    observerNameZh: '魔鬼魚運輸艇',
    hasMarkerlight: false,
  });
  const guidedBreachers = guided.find((g) => g.unit.instanceId === 'u-breachers')!;
  assert.ok(guidedBreachers.displayNameZh.includes('火刃首領'));
});

test('Novice UX P1 #5: Opponent Discard Secondary for +1 CP enforces per-round +1 cap in useAppStore', () => {
  const store = useAppStore.getState();
  store.setActiveFactionId('adeptus-custodes');
  store.loadStarter1000Roster();
  assert.equal(useAppStore.getState().roster.battleSize, 'incursion');

  useAppStore.getState().startQuickBattle();
  const oppBefore = useAppStore.getState().battle!.oppCp;

  const first = useAppStore.getState().discardOppSecondaryForCp();
  assert.equal(first.cpGranted, true);
  assert.equal(useAppStore.getState().battle!.oppCp, oppBefore + 1);

  // Second discard in the same battle round must be blocked
  const second = useAppStore.getState().discardOppSecondaryForCp();
  assert.equal(second.cpGranted, false);
  assert.equal(useAppStore.getState().battle!.oppCp, oppBefore + 1);
});
