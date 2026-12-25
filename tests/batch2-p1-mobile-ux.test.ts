import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  advanceBattlePhase,
  applyCommandPhaseCpClaim,
  calculateScoreTotals,
  createBattleFromRoster,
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

test('3-persona playtest regressions: next-phase-cta handoff binding, GuidedBattleView dual switcher, CA 2026-27 default 45/45 caps, header visualFaction, novice IO wording', () => {
  // 1. BattleHudPage next-phase-cta must use handlePrimaryAdvance
  const hudSrc = fs.readFileSync(
    path.resolve('src/components/BattleHUD/BattleHudPage.tsx'),
    'utf8'
  );
  const ctaIdx = hudSrc.indexOf('data-testid="next-phase-cta"');
  assert.ok(ctaIdx > 0, 'next-phase-cta must exist in BattleHudPage');
  const ctaSnippet = hudSrc.slice(ctaIdx, ctaIdx + 200);
  assert.ok(
    ctaSnippet.includes('onClick={handlePrimaryAdvance}'),
    'next-phase-cta must call handlePrimaryAdvance for single-phone dual handoff and scroll reset'
  );

  // 2. GuidedBattleView dual-player switcher, handoff, per-player turnClaimKey, activeRoster
  const guidedSrc = fs.readFileSync(
    path.resolve('src/components/BattleHUD/GuidedBattleView.tsx'),
    'utf8'
  );
  assert.ok(guidedSrc.includes('data-testid="guided-dual-switcher"'));
  assert.ok(guidedSrc.includes('handoffDualTurn()'));
  assert.ok(guidedSrc.includes('`${viewingPlayer}-${battle.round}-${battle.activeTurn}`'));
  assert.ok(guidedSrc.includes('roster={activeRoster}'));

  // 3. createBattleFromRoster defaults to 11E CA 2026-27 (45 / 45 VP caps)
  const tauCfg = getFactionConfig('tau');
  const quickBattle = createBattleFromRoster(
    tauCfg.starter1000Roster ?? tauCfg.defaultRoster,
    tauCfg.baseline
  );
  assert.equal(quickBattle.missionSetup?.missionDeck, 'chapter-approved-2026-27');
  const quickTotals = calculateScoreTotals(quickBattle);
  assert.equal(quickTotals.primaryCap, 45);
  assert.equal(quickTotals.secondaryCap, 45);

  // 4. App.tsx header trigger uses visualFaction instead of activeFaction
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('factionId={visualFaction.id}'));
  assert.ok(appSrc.includes('fallbackNameZh={visualFaction.nameZh}'));

  // 5. BuilderPage novice IO hint does not leak .rosz / TTS jargon
  const builderSrc = fs.readFileSync(
    path.resolve('src/components/Builder/BuilderPage.tsx'),
    'utf8'
  );
  assert.equal(
    builderSrc.includes('進階 .rosz／TTS／列印功能'),
    false,
    'Novice IO hint must not leak .rosz/TTS jargon'
  );
});

test('Unified Command Phase CP claim: atomic +2/+1 with eligible Warlord, per-round bonus cap, next-round reset, and single merged HUD button', () => {
  const tauCfg = getFactionConfig('tau');
  const base = createBattleFromRoster(
    tauCfg.starter1000Roster ?? tauCfg.defaultRoster,
    tauCfg.baseline
  );

  // Eligible alive Warlord in Round 1 -> +2 mine, +1 opp, marks round 1 in extraCpEarnedRounds
  const r1First = applyCommandPhaseCpClaim(base, {
    warlordNameZh: '冷星指揮官',
    warlordAbilityZh: '戰略指揮官',
    canClaimWarlordBonus: true,
    phaseContextZh: '我方指揮階段',
  });
  assert.equal(r1First.myAdded, 2);
  assert.equal(r1First.oppAdded, 1);
  assert.equal(r1First.warlordBonusAdded, true);
  assert.equal(r1First.battle.myCp, 2);
  assert.equal(r1First.battle.oppCp, 1);
  assert.deepEqual(r1First.battle.extraCpEarnedRounds, [1]);
  assert.ok(r1First.battle.cpLedger[0].reason.includes('核心 +1'));
  assert.ok(r1First.battle.cpLedger[0].reason.includes('戰略指揮官'));

  // Claiming again in Round 1 (opponent turn) -> bonus already used, +1 mine, +1 opp
  const r1Second = applyCommandPhaseCpClaim(r1First.battle, {
    warlordNameZh: '冷星指揮官',
    warlordAbilityZh: '戰略指揮官',
    canClaimWarlordBonus: true,
    phaseContextZh: '對手指揮階段',
  });
  assert.equal(r1Second.myAdded, 1);
  assert.equal(r1Second.oppAdded, 1);
  assert.equal(r1Second.warlordBonusAdded, false);
  assert.equal(r1Second.battle.myCp, 3);
  assert.equal(r1Second.battle.oppCp, 2);

  // Round 2 -> bonus re-enables (+2 mine, +1 opp)
  const r2First = applyCommandPhaseCpClaim(
    { ...r1Second.battle, round: 2 },
    {
      warlordNameZh: '冷星指揮官',
      warlordAbilityZh: '戰略指揮官',
      canClaimWarlordBonus: true,
      phaseContextZh: '我方指揮階段',
    }
  );
  assert.equal(r2First.myAdded, 2);
  assert.equal(r2First.oppAdded, 1);
  assert.equal(r2First.warlordBonusAdded, true);
  assert.deepEqual(r2First.battle.extraCpEarnedRounds, [1, 2]);

  // Destroyed / ineligible Warlord -> only core +1 / +1
  const ineligible = applyCommandPhaseCpClaim(base, {
    warlordNameZh: '火刃',
    canClaimWarlordBonus: false,
    phaseContextZh: '我方指揮階段',
  });
  assert.equal(ineligible.myAdded, 1);
  assert.equal(ineligible.oppAdded, 1);
  assert.equal(ineligible.warlordBonusAdded, false);
  assert.deepEqual(ineligible.battle.extraCpEarnedRounds, []);

  // BattleHudPage renders single merged claim buttons and removes legacy split warlord buttons
  const hudSrc = fs.readFileSync(
    path.resolve('src/components/BattleHUD/BattleHudPage.tsx'),
    'utf8'
  );
  assert.ok(hudSrc.includes('data-testid="claim-command-cp-btn"'));
  assert.ok(hudSrc.includes('data-testid="claim-command-cp-opp-btn"'));
  assert.equal(hudSrc.includes('cmd-warlord-cp'), false);
  assert.equal(hudSrc.includes('opp-warlord-cp'), false);

  // GuidedBattleView uses applyCommandPhaseCpClaim & unified button
  const guidedSrc = fs.readFileSync(
    path.resolve('src/components/BattleHUD/GuidedBattleView.tsx'),
    'utf8'
  );
  assert.ok(guidedSrc.includes('data-testid="guided-claim-cp-btn"'));
  assert.ok(guidedSrc.includes('applyCommandPhaseCpClaim('));
});


