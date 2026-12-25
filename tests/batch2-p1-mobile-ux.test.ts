import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  advanceBattlePhase,
  createDualPlayerBattle,
  switchBattleViewingPlayer,
} from '../src/core/battle-engine.ts';
import { getFactionConfig } from '../src/core/faction-registry.ts';
import { useAppStore } from '../src/store/useAppStore.ts';

test('Batch 2 P1 (2.4): single-phone dual battle auto-orients to Player B attacking view when Player B wins first turn & hands off symmetrically', () => {
  const tauCfg = getFactionConfig('tau');
  const orksCfg = getFactionConfig('orks');

  const battle = createDualPlayerBattle({
    rosterA: tauCfg.starter1000Roster ?? tauCfg.defaultRoster,
    rosterB: orksCfg.starter1000Roster ?? orksCfg.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'priority-assets',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'secure-asset',
      primaryMissionIdB: 'inescapable-dominion',
      layout: 'B',
      twistEnabled: false,
      attacker: 'B',
      defender: 'A',
      firstTurn: 'B',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
    dualViewMode: 'single-phone',
  });

  // Player B won first turn -> immediately starts as Player B attacking (mine)
  assert.equal(battle.hostFactionId, 'tau');
  assert.equal(battle.viewingPlayer, 'B');
  assert.equal(battle.factionId, 'orks');
  assert.equal(battle.activeTurn, 'mine');
  assert.equal(battle.goingFirst, true);
  assert.equal(battle.round, 1);

  // Move to Fight phase -> handoff to Player A -> still Round 1, Player A attacking (mine)
  let b = { ...battle, phase: 'fight' as const };
  b = switchBattleViewingPlayer(advanceBattlePhase(b), 'A');
  assert.equal(b.viewingPlayer, 'A');
  assert.equal(b.factionId, 'tau');
  assert.equal(b.activeTurn, 'mine');
  assert.equal(b.goingFirst, false);
  assert.equal(b.round, 1);
  assert.equal(b.phase, 'command');

  // Player A finishes Fight phase -> handoff to Player B -> advances to Round 2, Player B attacking (mine)
  b = { ...b, phase: 'fight' as const };
  b = switchBattleViewingPlayer(advanceBattlePhase(b), 'B');
  assert.equal(b.viewingPlayer, 'B');
  assert.equal(b.factionId, 'orks');
  assert.equal(b.activeTurn, 'mine');
  assert.equal(b.goingFirst, true);
  assert.equal(b.round, 2);
  assert.equal(b.phase, 'command');

  // Store action handoffDualTurn works atomically
  useAppStore.getState().startDualPlayerBattle({
    rosterA: tauCfg.starter1000Roster ?? tauCfg.defaultRoster,
    rosterB: orksCfg.starter1000Roster ?? orksCfg.defaultRoster,
    missionSetup: {
      missionDeck: 'chapter-approved-2026-27',
      dispositionA: 'priority-assets',
      dispositionB: 'take-and-hold',
      primaryMissionIdA: 'secure-asset',
      primaryMissionIdB: 'inescapable-dominion',
      layout: 'B',
      twistEnabled: false,
      attacker: 'B',
      defender: 'A',
      firstTurn: 'B',
    },
    secondaryModeA: 'tactical',
    secondaryModeB: 'tactical',
    dualViewMode: 'single-phone',
  });
  assert.equal(useAppStore.getState().battle?.viewingPlayer, 'B');
  useAppStore.getState().setPhaseDirect('fight');
  useAppStore.getState().handoffDualTurn();
  const handed = useAppStore.getState().battle!;
  assert.equal(handed.viewingPlayer, 'A');
  assert.equal(handed.activeTurn, 'mine');
  assert.equal(handed.round, 1);
  assert.equal(handed.phase, 'command');

  // Clean up shared store back to tau
  useAppStore.getState().resetCurrentBattle('empty');
  useAppStore.getState().setActiveFactionId('tau');
});

test('Batch 2 P1 (2.1–2.3): scroll reset, dock clearance, mobile labels, 2-line weapon cards, and responsive scoreboard matrix', () => {
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes("window.scrollTo({ top: 0, behavior: 'instant'"));
  assert.ok(appSrc.includes('pb-32 lg:pb-6'));
  assert.ok(appSrc.includes("currentTab === 'report' ? '戰報' : '工具'"));

  const cssSrc = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('var(--bg-surface) 97%, transparent'));

  const wizardSrc = fs.readFileSync(
    path.resolve('src/components/SetupWizard/SetupWizardPage.tsx'),
    'utf8'
  );
  assert.ok(wizardSrc.includes("window.scrollTo({ top: 0, behavior: 'instant'"));

  const builderSrc = fs.readFileSync(
    path.resolve('src/components/Builder/BuilderPage.tsx'),
    'utf8'
  );
  assert.ok(builderSrc.includes('handleSwitchMobilePane'));
  assert.ok(builderSrc.includes('mobilePaneAnchorRef'));

  const unitCardSrc = fs.readFileSync(
    path.resolve('src/components/Builder/UnitConfigCard.tsx'),
    'utf8'
  );
  assert.equal(
    unitCardSrc.includes('<span className="hidden sm:inline">{hasWargearControls ? \'裝備\' : \'詳情\'}</span>'),
    false,
    'UnitConfigCard expand button must show 裝備/詳情 label on mobile'
  );
  assert.ok(unitCardSrc.includes('sm:hidden border border-[var(--border-main)] rounded-xl divide-y'));

  const scoreboardSrc = fs.readFileSync(
    path.resolve('src/components/Scoreboard/ScoreboardPage.tsx'),
    'utf8'
  );
  assert.equal(
    scoreboardSrc.includes('min-w-[540px]'),
    false,
    'ScoreboardPage 5-round matrix must not enforce min-w-[540px] causing 390px horizontal scroll'
  );
  assert.ok(scoreboardSrc.includes('table-fixed'));
});
