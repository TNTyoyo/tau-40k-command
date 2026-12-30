import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { calculateScoreTotals, createBattleFromRoster } from '../src/core/battle-engine.ts';
import { evaluateRoster } from '../src/core/builder-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

test('Batch 1 P0 (1.1): Scoreboard secondaryCap matches CA 2026-27 (45) and standard (40) with zero hardcoded 40 VP', () => {
  const tauCfg = getFactionConfig('tau');
  const starter = tauCfg.starter1000Roster ?? tauCfg.defaultRoster;
  const battle = createBattleFromRoster(starter, tauCfg.baseline);

  const caBattle = {
    ...battle,
    missionSetup: {
      ...(battle.missionSetup ?? {}),
      missionDeck: 'chapter-approved-2026-27',
    } as NonNullable<typeof battle.missionSetup>,
  };
  const caTotals = calculateScoreTotals(caBattle);
  assert.equal(caTotals.secondaryCap, 45);
  assert.equal(caTotals.primaryCap, 45);

  const standardBattle = {
    ...battle,
    missionSetup: {
      ...(battle.missionSetup ?? {}),
      missionDeck: 'legacy',
    } as unknown as NonNullable<typeof battle.missionSetup>,
  };
  const stdTotals = calculateScoreTotals(standardBattle);
  assert.equal(stdTotals.secondaryCap, 40);
  assert.equal(stdTotals.primaryCap, 50);

  const scoreboardSrc = fs.readFileSync(
    path.resolve('src/components/Scoreboard/ScoreboardPage.tsx'),
    'utf8'
  );
  assert.equal(
    scoreboardSrc.includes('總上限 40 VP'),
    false,
    'ScoreboardPage must not hardcode 總上限 40 VP'
  );
  assert.ok(
    scoreboardSrc.includes('總上限 {totals.secondaryCap} VP'),
    'ScoreboardPage secondary mission header must bind dynamic totals.secondaryCap'
  );
  assert.ok(
    scoreboardSrc.includes('{totals.mySecondary} / {totals.secondaryCap} VP'),
    'ScoreboardPage secondary progress bar must display dynamic mySecondary / secondaryCap'
  );
});

test('Batch 1 P0 (1.2): Fresh store and first faction switch start with an empty 1,000-pt list', () => {
  const initialState = useAppStore.getState();
  assert.equal(initialState.roster.factionId, 'tau');
  assert.equal(initialState.roster.battleSize, 'incursion');
  assert.equal(initialState.roster.units.length, 0);

  for (const novice of [true, false]) {
    useAppStore.getState().setNoviceMode(novice);
    useAppStore.getState().setActiveFactionId(novice ? 'necrons' : 'orks');
    const afterSwitch = useAppStore.getState().roster;
    assert.equal(afterSwitch.factionId, novice ? 'necrons' : 'orks');
    assert.equal(afterSwitch.battleSize, 'incursion');
    assert.equal(afterSwitch.units.length, 0);
  }

  // Restore tau for clean shared store state
  useAppStore.getState().setNoviceMode(true);
  useAppStore.getState().setActiveFactionId('tau');

  const builderSrc = fs.readFileSync(path.resolve('src/components/Builder/BuilderPage.tsx'), 'utf8');
  const pickSrc = fs.readFileSync(path.resolve('src/components/Builder/PickStep.tsx'), 'utf8');
  // One page with two steps; the single bottom button moves on and then opens the battle setup
  assert.ok(pickSrc.includes('checklist-ready-${size}'));
  assert.ok(builderSrc.includes('data-testid="checklist-primary-cta"'));
  assert.ok(builderSrc.includes('startNewBattleWizard();'));
  assert.equal(builderSrc.includes('startQuickBattle'), false);
  assert.equal(fs.existsSync(path.resolve('src/components/Builder/ModelChecklistBuilder.tsx')), false);

  const pickerSrc = fs.readFileSync(
    path.resolve('src/components/common/FactionPickerModal.tsx'),
    'utf8'
  );
  assert.ok(pickerSrc.includes('切換<span className="header-faction-count"> · {FACTION_CATALOG.length} 陣營</span>'));
});

test('Batch 1 P0 (1.3): 清空重選 always leaves a way back', () => {
  const store = useAppStore.getState;
  store().setActiveFactionId('tau');
  store().loadReadyRoster('1000');
  const count = store().roster.units.length;
  store().clearRoster();
  assert.equal(store().roster.units.length, 0);
  assert.equal(store().builderStep, 'pick');
  store().restoreReplacedRoster();
  assert.equal(store().roster.units.length, count);
  store().clearRoster();
});
