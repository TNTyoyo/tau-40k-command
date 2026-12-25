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

  const builderSrc = fs.readFileSync(
    path.resolve('src/components/Builder/BuilderPage.tsx'),
    'utf8'
  );
  assert.ok(builderSrc.includes('data-testid="novice-step-1-faction"'));
  assert.ok(builderSrc.includes('data-testid="novice-step-2-starter1k"'));
  assert.ok(builderSrc.includes('data-testid="novice-step-3-wizard"'));

  const checklistSrc = fs.readFileSync(
    path.resolve('src/components/Builder/ModelChecklistBuilder.tsx'),
    'utf8'
  );
  // Decluttered: the header picks the faction and the single bottom button opens the battle setup
  assert.equal(checklistSrc.includes('checklist-novice-3step-guide'), false);
  assert.ok(checklistSrc.includes('checklist-ready-${size}'));
  assert.ok(checklistSrc.includes('data-testid="checklist-primary-cta"'));
  assert.ok(checklistSrc.includes('startNewBattleWizard();'));
  assert.equal(checklistSrc.includes('startQuickBattle'), false);

  const pickerSrc = fs.readFileSync(
    path.resolve('src/components/common/FactionPickerModal.tsx'),
    'utf8'
  );
  assert.ok(pickerSrc.includes('切換 · {FACTION_CATALOG.length} 陣營'));
});

test('Batch 1 P0 (1.3): BuilderPage gates 清空軍表 behind confirmation modal with Escape close and undo banner', () => {
  const builderSrc = fs.readFileSync(
    path.resolve('src/components/Builder/BuilderPage.tsx'),
    'utf8'
  );
  assert.equal(
    builderSrc.includes('onClick={clearRoster}'),
    false,
    '清空軍表 must not immediately invoke clearRoster without confirmation'
  );
  assert.ok(builderSrc.includes('data-testid="clear-roster-trigger"'));
  assert.ok(builderSrc.includes('data-testid="confirm-clear-roster-modal"'));
  assert.ok(builderSrc.includes('data-testid="undo-clear-banner"'));
  assert.ok(builderSrc.includes("e.key === 'Escape'"));
});
