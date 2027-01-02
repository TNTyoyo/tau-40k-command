import { getPlainScoring, roundsZh } from '../../core/mission-plain.ts';
import { CONSOLIDATE_BODY, PILE_IN_BODY } from '../../core/fight-steps';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { canUnitDeepStrike } from '../../core/builder-engine.ts';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Crosshair,
  LogOut,
  Map as MapIcon,
  PencilLine,
  RotateCcw,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  applyAttacksToGroup,
  applyCommandPhaseCpClaim,
  calculateScoreTotals,
  findPreviousTurnSnapshot,
  getActivePlayer,
  getWarlordBonusCpAbility,
  isCommandCpClaimed,
  isFinalTurn,
  isOpponentWarlordBonusDue,
  isRound1PrimaryLocked,
  PHASE_ORDER,
  switchBattleViewingPlayer,
} from '../../core/battle-engine.ts';
import { plainName } from '../../core/roll-reminders.ts';
import { getOpponentLiveUnits } from '../../core/quick-targets.ts';
import { getFactionArmyRuleWidgets, getFactionConfig } from '../../core/faction-registry.ts';
import { getDeepStrikeDetachments, isLedUnitAlive } from '../../core/formation-engine.ts';
import { getScoutMoves } from '../../core/scout-moves.ts';
import { RuleText, TermLink } from '../../core/glossary-parser.tsx';
import { getSecondaryVpOptions, hasDrawnSecondariesThisTurn } from '../../core/secondary-deck.ts';
import { getSaveLabels } from '../../core/save-labels.ts';
import { getFixedOrderPair, getSideLabels } from '../../core/side-labels.ts';
import { getSecondaryObjectiveMeta } from '../../data/battle-presets.ts';
import { getEffectivePrimaryMissions } from '../../data/mission-deck-11e.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { UNDONE_TOAST_MS, useAppStore } from '../../store/useAppStore.ts';
import { getUndoneViewMessage } from '../../core/undo-label.ts';
import type { LiveUnitState, ActiveBattleState, ArmyRoster, PhaseId, RoundScore } from '../../types/schema.ts';
import { ActionTally, getActionTasks } from './ActionTally.tsx';
import { BattleShockList } from './BattleShockList.tsx';
import { CpEditSheet } from './CpEditSheet.tsx';
import { ReservesList } from './ReservesList.tsx';
import { isDoubleTap } from '../../core/double-tap.ts';
import {
  clearGuidedSpot,
  isDeployDone,
  loadGuidedSpot,
  markDeployDone,
  planGuidedUndo,
  saveGuidedSpot,
  type ViewSpot,
  type ViewStep,
} from '../../core/guided-spot.ts';
import { roundVpCap, shouldConfirmZeroScore } from '../../core/round-score.ts';
import { ArmyRuleWidgetSlot } from './ArmyRuleWidgetSlot.tsx';
import { BattleLookupRow } from './BattleLookupRow.tsx';
import { PracticeOpponentPicker } from '../common/PracticeOpponentPicker.tsx';
import { PhaseHeading, TurnFlare } from '../common/GrimArt.tsx';
import { SwitchRow } from '../common/SwitchRow.tsx';
import { CommandRerollHint } from './CommandRerollHint.tsx';
import { ReactionLine } from './ReactionLine.tsx';
import { DiceStepCoachSheet, getAttackingUnits, getAllShotWeaponIds, getShotWeaponsLeft } from './DiceStepCoachSheet.tsx';
import { MissionMapModal } from './MissionMapModal.tsx';
import { ChargeRollList } from './ChargeRollList.tsx';
import { getActingGroups } from '../../core/unit-groups.ts';
import { PhaseUnitList } from './PhaseUnitList.tsx';
import { ScoreEditSheet } from './ScoreEditSheet.tsx';
import { ActionHowTo, SecondaryHand } from './SecondaryHand.tsx';
import { TeachingStagesPanel } from './TeachingStagesPanel.tsx';
import { UnitWoundPanel } from './UnitWoundPanel.tsx';

interface GuidedBattleViewProps {
  battle: ActiveBattleState;
  roster: ArmyRoster;
  onSwitchToClassic: () => void;
  /** Leaves guided mode with the full scoreboard open */
  onOpenFullScoring: () => void;
}

type VirtualStep = 'deploy' | PhaseId | 'scoring';

const STEP_LABELS: { id: VirtualStep; shortZh: string; en: string }[] = [
  { id: 'deploy', shortZh: '部署', en: 'DEPLOY' },
  { id: 'command', shortZh: '指揮', en: 'COMMAND' },
  { id: 'movement', shortZh: '移動', en: 'MOVEMENT' },
  { id: 'shooting', shortZh: '射擊', en: 'SHOOTING' },
  { id: 'charge', shortZh: '衝鋒', en: 'CHARGE' },
  { id: 'fight', shortZh: '近戰', en: 'FIGHT' },
  { id: 'scoring', shortZh: '計分', en: 'SCORING' },
];

/** Two numbers with their owner in front, so nobody has to guess whose is whose. */
const OwnedPair: React.FC<{ pair: { tag: string; value: number }[] }> = ({ pair }) => (
  <span className="inline-flex items-baseline gap-1">
    {pair.map(({ tag, value }) => (
      <span key={tag}>
        <span className="text-[10px] font-bold text-[var(--text-muted)]">{tag}</span>
        {value}
      </span>
    ))}
  </span>
);

export const GuidedBattleView: React.FC<GuidedBattleViewProps> = ({
  battle,
  roster,
  onSwitchToClassic,
  onOpenFullScoring,
}) => {
  const {
    advancePhase,
    handoffDualTurn,
    switchViewingPlayer,
    setDualViewMode,
    setPhaseDirect,
    noviceMode,
    setSimplifiedGame,
    setTeachingStage,
    setPracticeOpponent,
    returnToPreviousTurn,
    battleUndoStack,
    updateBattleWithUndo,
    undoLastAction,
    asOneStep,
    updateRoundScore,
    updateLiveUnit,
    adjustUnitWounds,
    adjustOpponentUnitWounds,
    updateOpponentUnit,
    applyAttacksToOpponent,
    exitPracticeBattle,
    archiveCurrentBattle,
    showToast,
    dismissToast,
  } = useAppStore();

  const viewingPlayer: 'A' | 'B' = battle.viewingPlayer ?? 'A';
  const oppKey: 'A' | 'B' = viewingPlayer === 'A' ? 'B' : 'A';
  const oppSlot = battle.players?.[oppKey] ?? null;
  const activeRoster = battle.players?.[viewingPlayer]?.rosterSnapshot ?? roster;

  const factionConfig = useMemo(() => getFactionConfig(battle.factionId), [battle.factionId]);
  const unitMap = useMemo(
    () => new Map(factionConfig.baseline.units.map((u) => [u.id, u])),
    [factionConfig.baseline.units]
  );

  // Show Deployment tutorial step automatically at very start of R1 before moving on
  const [inDeployStep, setInDeployStep] = useState<boolean>(
    battle.round === 1 && battle.phase === 'command' && battle.logs.length <= 1 && !isDeployDone(battle.id)
  );
  // Phones drop background tabs in a 3-hour game: come back to the same sub-step after a reload
  const [savedSpot] = useState(() => loadGuidedSpot(battle));
  const [inScoringStep, setInScoringStep] = useState<boolean>(savedSpot?.scoring ?? false);
  const [fightSubStep, setFightSubStep] = useState<0 | 1 | 2>(savedSpot?.fight ?? 0);
  useEffect(() => {
    if (battle.phase === 'fight') saveGuidedSpot(battle, { scoring: inScoringStep, fight: fightSubStep });
    else clearGuidedSpot();
  }, [battle, inScoringStep, fightSubStep]);
  const [viewSteps, setViewSteps] = useState<ViewStep[]>([]);
  const spot: ViewSpot = { deploy: inDeployStep, scoring: inScoringStep, fight: fightSubStep };
  /** 只換畫面的一步：記下來，按「復原」才會退回這裡，不會跳過它 */
  const moveView = (to: Partial<ViewSpot>, remember = true) => {
    if (remember) setViewSteps((steps) => [...steps, { battleId: battle.id, top: battleUndoStack[0], from: spot }].slice(-20));
    const next = { ...spot, ...to };
    if (next.deploy !== spot.deploy) markDeployDone(battle.id, !next.deploy);
    setInDeployStep(next.deploy);
    setInScoringStep(next.scoring);
    setFightSubStep(next.fight);
    scrollToTopInstant();
  };
  const undoPlan = planGuidedUndo(battle, battleUndoStack, viewSteps, spot);
  const handleUndo = () => {
    setViewSteps(undoPlan.steps);
    if (!undoPlan.to) {
      undoLastAction();
      return;
    }
    moveView(undoPlan.to, false);
    showToast(getUndoneViewMessage(undoPlan.to, spot), 'info', UNDONE_TOAST_MS);
  };
  const [diceCoachOpen, setDiceCoachOpen] = useState<boolean>(false);
  const [diceCoachMode, setDiceCoachMode] = useState<'ranged' | 'melee'>('ranged');
  const [diceCoachUnitId, setDiceCoachUnitId] = useState<string | undefined>(undefined);
  const [missionMapOpen, setMissionMapOpen] = useState<boolean>(false);
  const [practiceDoneSeen, setPracticeDoneSeen] = useState<string>('');
  const [scoreEditOpen, setScoreEditOpen] = useState<boolean>(false);
  const [cpEditOpen, setCpEditOpen] = useState<boolean>(false);
  const [drawSkippedTurn, setDrawSkippedTurn] = useState<string>('');
  const [shootSkippedTurn, setShootSkippedTurn] = useState<string>('');
  const [zeroAskedTurn, setZeroAskedTurn] = useState<string>('');

  // Undoing "next player's turn" lands on the scoring step that button was pressed from
  const lastPhaseRef = useRef(battle.phase);
  useEffect(() => {
    if (lastPhaseRef.current === 'command' && battle.phase === 'fight') setInScoringStep(true);
    else if (battle.phase !== 'fight') setInScoringStep(false);
    lastPhaseRef.current = battle.phase;
  }, [battle.phase]);

  const activeStep: VirtualStep = inDeployStep
    ? 'deploy'
    : inScoringStep
      ? 'scoring'
      : battle.phase;
  const activeStepIndex = STEP_LABELS.findIndex((s) => s.id === activeStep);

  const totals = useMemo(() => calculateScoreTotals(battle), [battle]);
  const roundScore =
    battle.roundScores.find((r) => r.round === battle.round) ?? {
      round: battle.round,
      myPrimary: 0,
      mySecondary: 0,
      oppPrimary: 0,
      oppSecondary: 0,
    };

  const boardUnits = useMemo(
    () =>
      battle.liveUnits.filter(
        (u) =>
          u.deploymentStatus === 'board' &&
          u.currentModels > 0 &&
          !isLedUnitAlive(u, battle.liveUnits)
      ),
    [battle.liveUnits]
  );


  // Check 11E v1.7 Strategic Commander / Warlord bonus CP eligibility
  const warlordLive = battle.liveUnits.find((u) => u.isWarlord);
  const warlordDs = warlordLive ? unitMap.get(warlordLive.unitId) : undefined;
  const warlordCpAbility = getWarlordBonusCpAbility(warlordDs);
  const warlordAlive = Boolean(
    warlordLive && warlordLive.deploymentStatus !== 'destroyed' && warlordLive.currentModels > 0
  );
  const bonusCpEligible = Boolean(warlordAlive && warlordCpAbility);
  const earnedRounds = battle.extraCpEarnedRounds ?? [];
  const cpClaimedThisRound = earnedRounds.includes(battle.round);
  const isCpClaimedThisTurn = isCommandCpClaimed(battle);
  const oppCpGain = isOpponentWarlordBonusDue(battle) ? 2 : 1;
  const isSinglePhone = battle.dualViewMode === 'single-phone';
  const isSimplified = Boolean(battle.simplifiedGame);
  const stages = getTeachingStages(battle);
  const side = getSideLabels(battle);

  const isWarlordDestroyed = Boolean(warlordLive && warlordLive.deploymentStatus === 'destroyed');
  const includeWarlordBonusNow = bonusCpEligible && !cpClaimedThisRound;

  const handleClaimCp = () => {
    if (isCpClaimedThisTurn) return;
    let addedMine = 1;
    let bonusAdded = false;
    updateBattleWithUndo((b) => {
      const res = applyCommandPhaseCpClaim(b, {
        warlordNameZh: warlordLive?.nameZh,
        warlordAbilityZh: warlordCpAbility?.nameZh,
        canClaimWarlordBonus: bonusCpEligible,
        phaseContextZh: battle.activeTurn === 'opponent' ? `${side.opponent}指揮階段` : `${side.mine}指揮階段`,
      });
      addedMine = res.myAdded;
      bonusAdded = res.warlordBonusAdded;
      return res.battle;
    });
    // CP keeps accruing while hidden, so its rules can be switched on at any time
    if (!stages.cp) return;
    if (bonusAdded) {
      showToast(
        `已領取指揮點：${side.mine} +${addedMine} CP（核心 +1 ＋ ${warlordCpAbility?.nameZh ?? '戰帥能力'} +1）、${side.opponent} +${oppCpGain} CP`,
        'success'
      );
    } else {
      showToast(`已領取指揮點：${side.mine} +${addedMine} CP、${side.opponent} +${oppCpGain} CP`, 'success');
    }
  };

  const turnKey = `${battle.id}-${battle.round}-${getActivePlayer(battle)}`;
  const secondariesNotDrawn =
    stages.secondaries &&
    battle.activeTurn === 'mine' &&
    (battle.secondaryMode ?? 'tactical') === 'tactical' &&
    !hasDrawnSecondariesThisTurn(battle);

  const shotWeaponsLeft = (u: LiveUnitState) => getShotWeaponsLeft(u, activeRoster, factionConfig.baseline);
  const actingGroups = (mode: 'ranged' | 'melee') =>
    getActingGroups(
      battle.liveUnits,
      getAttackingUnits(battle, activeRoster, factionConfig.baseline, mode),
      mode === 'melee' ? 'hasFought' : 'hasShot',
      mode === 'ranged' ? shotWeaponsLeft : undefined
    );

  // A unit that fired some of its guns is easy to leave half done; ask once before moving on
  const shooters =
    battle.phase === 'shooting' && battle.activeTurn === 'mine' && !inDeployStep
      ? actingGroups('ranged')
      : [];
  const halfShot = shooters.filter((g) => g.status === 'partial');
  // 只打了一部分的隊伍也算還沒打完，和清單上的「已射擊 0/9 隊」對得起來
  const notShotCount = shooters.filter((g) => g.status !== 'done').length;

  // Sideways phones only show about 280px: skip the score bar and land on what to do now
  const stepTopRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia?.('(max-height: 480px) and (orientation: landscape)').matches) return;
    const frame = requestAnimationFrame(() => stepTopRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior }));
    return () => cancelAnimationFrame(frame);
  }, [activeStep, fightSubStep, battle.round, battle.activeTurn, viewingPlayer]);

  const scrollToTopInstant = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // 連點兩下時第二下不算：不然會跳過下一個畫面，最糟是整頁計分沒填就換人
  const lastNextAt = useRef(-Infinity);
  const handleNext = () => {
    const now = performance.now();
    if (isDoubleTap(lastNextAt.current, now)) return;
    lastNextAt.current = now;
    if (inDeployStep) {
      moveView({ deploy: false });
      return;
    }
    if (inScoringStep) {
      if (isZeroScore && zeroAskedTurn !== turnKey) {
        setZeroAskedTurn(turnKey);
        showToast('這回合 0 分嗎？再按一次確認', 'warn');
        document
          .querySelector(`[data-testid^="guided-score-${isMyTurn ? 'primary' : 'opp-primary'}-plus"]`)
          ?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        return;
      }
      setInScoringStep(false);
      setFightSubStep(0);
      if (battle.players) {
        handoffDualTurn();
        const next = useAppStore.getState().battle;
        if (next && !next.isFinished) {
          const slot = next.players?.[getActivePlayer(next)];
          showToast(
            `${isSinglePhone ? '已交棒，' : ''}第 ${next.round} 輪：輪到${slot?.factionNameZh ?? '對手'}的指揮階段`,
            'success'
          );
        }
      } else {
        advancePhase();
      }
      scrollToTopInstant();
      return;
    }
    if (battle.phase === 'fight') {
      if (fightSubStep < 2) {
        moveView({ fight: (fightSubStep + 1) as 1 | 2 });
        return;
      }
      moveView({ scoring: true });
      return;
    }
    if (battle.phase === 'command' && secondariesNotDrawn && drawSkippedTurn !== turnKey) {
      setDrawSkippedTurn(turnKey);
      showToast('還沒抽次要任務，少了拿分機會。先抽牌，或再按一次跳過', 'warn');
      document
        .querySelector('[data-testid="guided-secondary-hand"]')
        ?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      return;
    }
    if (halfShot.length > 0 && shootSkippedTurn !== turnKey) {
      setShootSkippedTurn(turnKey);
      showToast(`「${halfShot[0].nameZh}」${halfShot.length > 1 ? `等 ${halfShot.length} 隊` : ''}還有武器沒打。要打就點它，或再按一次跳過`, 'warn');
      document
        .querySelector('[data-testid="phase-unit-weapons-left"]')
        ?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
      return;
    }
    // Core CP is gained automatically in the rules, so never let a beginner skip past it
    asOneStep(() => {
      if (battle.phase === 'command' && !isCpClaimedThisTurn) handleClaimCp();
      advancePhase();
    });
    scrollToTopInstant();
  };

  const isFirstTurnOfGame = battle.round === 1 && (battle.activeTurn === 'mine') === battle.goingFirst;
  const canGoBack =
    activeStep !== 'deploy' &&
    (activeStep !== 'command' ||
      isFirstTurnOfGame ||
      findPreviousTurnSnapshot(battle, battleUndoStack) >= 0);

  const handleBack = () => {
    if (inDeployStep) return;
    if (inScoringStep) {
      moveView({ scoring: false, fight: 2 });
      return;
    }
    if (battle.phase === 'fight' && fightSubStep > 0) {
      moveView({ fight: (fightSubStep - 1) as 0 | 1 });
      return;
    }
    const idx = PHASE_ORDER.indexOf(battle.phase);
    if (idx === 0) {
      if (isFirstTurnOfGame) {
        moveView({ deploy: true });
      } else if (returnToPreviousTurn()) {
        setInScoringStep(true);
        showToast('已退回上一個回合的計分', 'info');
      }
      scrollToTopInstant();
      return;
    }
    setPhaseDirect(PHASE_ORDER[idx - 1]);
    scrollToTopInstant();
  };

  const isMyTurn = battle.activeTurn === 'mine';
  const firstTurnSlot = battle.players?.[battle.goingFirst ? viewingPlayer : oppKey];
  const missions = getEffectivePrimaryMissions(battle.missionSetup);
  const myMission = missions[viewingPlayer];
  const oppMission = missions[oppKey];
  const turnMission = isMyTurn ? myMission : oppMission;
  const isZeroScore = shouldConfirmZeroScore(battle, !turnMission || getPlainScoring(turnMission, battle.round).nowZh.length > 0);
  const hasMyWounds = battle.liveUnits.length > 0;

  const mySheets = factionConfig.baseline.units.filter((d) => battle.liveUnits.some((u) => u.unitId === d.id));
  const hasInfantry = mySheets.some((d) => d.keywords.some((k) => k.toUpperCase() === 'INFANTRY'));
  const grantedDeepStrike = getDeepStrikeDetachments(factionConfig.baseline, activeRoster).flatMap((d) => d.grantsDeepStrikeToUnitIds ?? []);
  const hasDeepStrike = mySheets.some((d) => canUnitDeepStrike(d) || grantedDeepStrike.includes(d.id));
  const scoutsOf = (units: LiveUnitState[], factionId: string) => getScoutMoves(units, getFactionConfig(factionId).baseline);
  const scoutSides =
    activeStep !== 'deploy'
      ? []
      : [
          { label: side.mine, mine: true, moves: scoutsOf(battle.liveUnits, battle.factionId) },
          { label: side.opponent, mine: false, moves: oppSlot ? scoutsOf(getOpponentLiveUnits(battle), oppSlot.factionId) : [] },
        ]
          .filter((x) => x.moves.length > 0)
          .sort((a, b) => Number(b.mine === battle.goingFirst) - Number(a.mine === battle.goingFirst));
  const armyRules =
    !stages.armyRules || activeStep === 'scoring'
      ? []
      : getFactionArmyRuleWidgets(battle.factionId, battle.phase, battle.activeTurn).filter(
          (w) => activeStep !== 'deploy' || w.chooseBeforeBattleZh
        );
  const guidedArmyRules = armyRules.filter((w) => w.guidedComponent);
  /** Rules come before the step they change; one with a short version already sits inside the step. */
  const armyRulePanel = armyRules.length > 0 && (
    <details
      key={`${battle.round}-${battle.activeTurn}-${activeStep}`}
      data-testid="guided-army-rule"
      open={activeStep === 'deploy' || undefined}
      aria-label="本陣營專屬機制"
      className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]"
    >
      <summary className="min-h-[48px] px-4 py-3 text-sm font-bold cursor-pointer">
        {activeStep === 'deploy'
          ? `開打前先${armyRules.map((w) => w.chooseBeforeBattleZh).join('、')}`
          : `${guidedArmyRules.length > 0 ? '陣營規則完整面板' : '這一步先看陣營規則'}：${armyRules.map((w) => w.nameZh).join('、')}`}
      </summary>
      <div className="p-2 pt-0">
        <ArmyRuleWidgetSlot
          factionId={battle.factionId}
          phase={battle.phase}
          activeTurn={battle.activeTurn}
        />
      </div>
    </details>
  );

  // The Detachment chosen while building is easy to forget; its rule stays one tap away in every phase
  const activeDetachments = factionConfig.baseline.detachments.filter((d) => battle.selectedDetachmentIds.includes(d.id));
  const detachmentPanel = stages.armyRules && activeStep !== 'scoring' && activeDetachments.length > 0 && (
    <details
      data-testid="guided-detachment"
      className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)]"
    >
      <summary className="min-h-[48px] px-4 py-3 text-sm font-bold cursor-pointer">
        {isSinglePhone ? side.mine : '你'}的分遣隊：{activeDetachments.map(plainName).join('＋')}
      </summary>
      <div className="px-4 pb-3 space-y-2 text-sm leading-relaxed">
        {activeDetachments.map((d) => (
          <div key={d.id}>
            <b>{d.ruleNameZh ?? d.ruleName}</b>：<RuleText text={d.ruleTextZh ?? d.ruleText} />
          </div>
        ))}
      </div>
    </details>
  );

  const mapButton = battle.missionSetup && (
    <button
      type="button"
      data-testid="guided-open-map"
      onClick={() => setMissionMapOpen(true)}
      className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
    >
      <MapIcon className="w-4 h-4 text-[var(--faction-text)]" />
      <span>看本場地圖（Layout {battle.missionSetup.layout}）：部署區與據點</span>
    </button>
  );

  // 11E Core Rules 14.01–14.03 (terrain objective, level of control)
  const objectiveHint = (
    <p data-testid="guided-objective-hint" className="text-xs text-[var(--text-muted)] leading-relaxed">
      怎麼佔<TermLink id="basic-objective">據點</TermLink>：據點就是地圖上標示的那塊地形區，模型底座碰到裡面就算數。每個階段結束時，雙方各自加總區內模型的 <TermLink id="basic-oc">OC</TermLink>，總和高的一方控制，平手就沒人控制{stages.secondaries ? '；戰鬥震懾中的單位不算' : ''}。
    </p>
  );

  const renderMission = (owner: 'mine' | 'opponent') => {
    const mission = owner === 'mine' ? myMission : oppMission;
    if (!mission) return null;
    if (isSimplified) {
      const { setupZh, nowZh } = getPlainScoring(mission, battle.round);
      return (
        <div data-testid={`guided-mission-${owner}`} className="rounded-xl bg-[var(--bg-inset)] p-3 space-y-2">
          <div className="text-sm font-bold">
            {isSinglePhone ? `${owner === 'mine' ? side.mine : side.opponent}` : owner === 'mine' ? '你' : '對手'}這回合怎麼得分
          </div>
          {isRound1PrimaryLocked(battle) && battle.round === 1 ? (
            <p className="text-sm">這副任務牌第 1 輪還不算分，先往據點移動。</p>
          ) : nowZh.length === 0 ? (
            <p className="text-sm">第 {battle.round} 輪還沒有分數可拿，先往據點移動。</p>
          ) : (
            nowZh.map(({ whenZh, itemsZh }) => (
              <div key={whenZh} className="space-y-1">
                <div className="text-xs font-bold text-[var(--faction-text)]">{whenZh}</div>
                <ul className="space-y-1 text-sm leading-relaxed">
                  {itemsZh.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
          {setupZh.map((line) => (
            <p key={line} className="text-sm leading-relaxed">{line}</p>
          ))}
          <details className="text-xs">
            <summary className="min-h-[44px] py-3 font-bold text-[var(--text-muted)] cursor-pointer">
              任務「{mission.nameZh}」完整條件
            </summary>
            <ul className="pb-1 space-y-1 leading-relaxed">
              {mission.scoringBulletsZh.map((line) => (
                <li key={line}>• {roundsZh(line)}</li>
              ))}
              {mission.actionZh && <li className="text-[var(--text-muted)]">動作：{mission.actionZh}</li>}
            </ul>
          </details>
          {owner === 'mine' && mission.actionZh && activeStep === 'command' && <ActionHowTo />}
        </div>
      );
    }
    return (
      <div data-testid={`guided-mission-${owner}`} className="rounded-xl bg-[var(--bg-inset)] p-3 space-y-1.5">
        <div className="text-sm font-bold">
          {isSinglePhone ? `${owner === 'mine' ? side.mine : side.opponent}的` : owner === 'mine' ? '我的' : '對手的'}主要任務：{mission.nameZh}
          {' '}
          <span className="text-xs font-normal text-[var(--text-muted)]">{mission.nameEn}</span>
        </div>
        <ul className="space-y-1 text-xs leading-relaxed text-[var(--text-main)]">
          {mission.scoringBulletsZh.map((line) => (
            <li key={line}>• {roundsZh(line)}</li>
          ))}
          {mission.actionZh && <li className="text-[var(--text-muted)]">動作：{mission.actionZh}</li>}
        </ul>
        {owner === 'mine' && mission.actionZh && activeStep === 'command' && <ActionHowTo />}
      </div>
    );
  };

  /** Mission actions are declared in my Shooting phase, before that unit shoots. */
  const renderActionReminder = () => {
    const actions = getActionTasks(battle, stages.secondaries);
    if (actions.length === 0) return null;
    return (
      <details data-testid="guided-actions" className="rounded-xl border border-[var(--border-main)]">
        <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">
          想拿任務分？這階段可以做動作（{actions.length}）
        </summary>
        <div className="px-3 pb-2 space-y-1.5 text-xs leading-relaxed">
          <ActionTally battle={battle} withSecondaries={stages.secondaries} />
          <ActionHowTo />
        </div>
      </details>
    );
  };

  const myWoundPanel = (defaultOpen: boolean) =>
    hasMyWounds && (
      <UnitWoundPanel
        key={`mine-${battle.round}-${battle.activeTurn}-${battle.phase}`}
        testId="guided-my-wounds"
        title={`${side.mine}被打傷了，記錄扣血`}
        units={battle.liveUnits.filter((u) => !u.embarkedInInstanceId)}
        saves={getSaveLabels(battle.liveUnits, activeRoster, battle.factionId)}
        defaultOpen={defaultOpen}
        onAdjust={adjustUnitWounds}
      />
    );
  const oppLiveUnits = getOpponentLiveUnits(battle);
  const oppWoundPanel = oppLiveUnits.length > 0 && (
    <UnitWoundPanel
      testId="guided-opp-wounds"
      title={`已經自己擲好了？直接扣${side.opponent}的血`}
      units={oppLiveUnits}
      saves={oppSlot ? getSaveLabels(oppLiveUnits, oppSlot.rosterSnapshot, oppSlot.factionId) : undefined}
      onAdjust={adjustOpponentUnitWounds}
    />
  );

  const openDiceCoach = (mode: 'ranged' | 'melee', unitId?: string) => {
    // A message from the previous attack must not cover the inputs of the next one
    dismissToast();
    setDiceCoachMode(mode);
    setDiceCoachUnitId(unitId);
    setDiceCoachOpen(true);
  };
  const markActed = (mode: 'ranged' | 'melee', instanceId: string, acted: boolean) =>
    updateLiveUnit(instanceId, mode === 'melee' ? { hasFought: acted } : { hasShot: acted });
  const renderActingUnits = (mode: 'ranged' | 'melee') => (
    <PhaseUnitList
      groups={actingGroups(mode)}
      actedKey={mode === 'melee' ? 'hasFought' : 'hasShot'}
      onRoll={(id) => openDiceCoach(mode, id)}
      onToggleActed={(units, acted) =>
        asOneStep(() => units.forEach((u) => markActed(mode, u.instanceId, acted)))
      }
      weaponsLeft={mode === 'ranged' ? shotWeaponsLeft : undefined}
      onSkipRest={(units) =>
        asOneStep(() =>
          units.forEach((u) =>
            mode === 'ranged' && shotWeaponsLeft(u) > 0
              ? updateLiveUnit(u.instanceId, {
                  hasShot: true,
                  resolvedWeaponIds: getAllShotWeaponIds(u, activeRoster, factionConfig.baseline),
                })
              : markActed(mode, u.instanceId, true)
          )
        )
      }
    />
  );

  const measureHint = (
    <p data-testid="guided-measure-hint" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-xs leading-relaxed">
      <b>量距離：</b>所有距離皆從模型底座邊緣量到另一個底座邊緣（有 HULL 標籤的載具量到車體）。
    </p>
  );

  /** 突進和衝鋒的骰子沒有輸入到畫面上，所以由玩家自己點開看能不能重擲 */
  const renderDistanceReroll = (rollZh: '突進', howZh: string) =>
    stages.cp && (
      <details data-testid="guided-distance-reroll" className="rounded-xl border border-[var(--border-main)] px-3">
        <summary className="min-h-[44px] py-3 text-sm font-bold cursor-pointer">{rollZh}擲得不夠遠？看能不能重擲</summary>
        <div className="pb-3">
          <CommandRerollHint
            battle={battle}
            by="mine"
            titleZh=""
            howZh={howZh}
            afterZh="重擲後照新的點數走。"
            checkZh={`剛擲完${rollZh}、還沒移動，這次沒有重擲過；這隊沒有在震懾中，這階段也沒用過別的計謀。`}
          />
        </div>
      </details>
    );

  const renderIntro = (text: React.ReactNode) => (
    <div className="space-y-1.5">
      <p className="text-base font-bold leading-relaxed">{text}</p>
    </div>
  );

  /** 11E Core Rules 05.03–05.04: saves work the same against shooting and fighting. */
  const saveSteps = (
    <ol data-testid="guided-save-steps" className="space-y-1.5 text-sm leading-relaxed">
      <li>1. 問對手：致傷幾顆？武器 AP 多少？每顆幾點傷害？</li>
      <li>2. 有幾顆致傷就擲幾顆 D6，達到護甲值就擋下。AP 會讓護甲變差，例如 AP-1 讓 3+ 變成 4+；有無敵豁免時可改用它，不受 AP 影響。</li>
      <li>3. 沒擋下的在下面扣血。一顆只傷一個模型，多的傷害不會轉給下一個。</li>
    </ol>
  );

  const arriveMine = (id: string) => updateLiveUnit(id, { deploymentStatus: 'board' });

  /** Opponent's turn on my own phone: I defend instead of attacking. */
  const renderDefensePhase = () => {
    if (activeStep === 'movement') {
      return (
        <>
          {renderIntro('對手在移動。看清楚誰靠近你的據點和部隊，等對手移動完再按下一步。')}
          {battle.round >= 2 && (
            <>
              <ReservesList
                owner={side.opponent}
                round={battle.round}
                units={oppLiveUnits}
                onArrive={(id) => updateOpponentUnit(id, { deploymentStatus: 'board' })}
              />
              {/* 快速介入 (Rapid Ingress) brings my own reserves in during this phase */}
              <ReservesList owner={side.mine} round={battle.round} units={battle.liveUnits} onArrive={arriveMine} askRapidIngress={stages.cp && 'mine'} />
            </>
          )}
          {myWoundPanel(false)}
        </>
      );
    }
    if (activeStep === 'shooting') {
      return (
        <>
          {renderIntro('對手在射擊。被打中時由你擲豁免，沒擋下的就扣血。')}
          <div className="pt-2 border-t border-[var(--border-main)]">{saveSteps}</div>
          {myWoundPanel(true)}
        </>
      );
    }
    return (
      <>
        {renderIntro('對手在宣告衝鋒。衝鋒成功的單位會跟你近戰，下一步再處理扣血。')}
        {myWoundPanel(false)}
      </>
    );
  };

  const renderPhaseContent = () => {
    if (!isMyTurn && ['movement', 'shooting', 'charge'].includes(activeStep)) {
      return renderDefensePhase();
    }
    if (activeStep === 'deploy') {
      return (
        <>
          <div className="space-y-1.5">
            <p className="text-base font-bold leading-relaxed">
              與對手輪流把模型放進己方部署區，準備開打！
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            <ol className="space-y-2.5">
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">1</span>
                <span>
                  {hasInfantry ? '把步兵藏在地形後面以取得 ' : '這支軍隊沒有步兵：盡量讓模型待在大型地形後面，別讓對手第 1 輪全都打得到。地形也能給 '}
                  <RuleText text="掩體 (Cover)" />{hasInfantry ? '，開局不容易被直接打爆。' : '。'}
                </span>
              </li>
              {hasDeepStrike && (
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">2</span>
                <span>有 <RuleText text="深打 (Deep Strike)" /> 標籤的單位可先放預備隊，第 2 輪起離敵 &gt; 8&quot; 空降。</span>
              </li>
              )}
              {scoutSides.length > 0 && (
              <li className="flex gap-2.5" data-testid="deploy-scouts">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">{hasDeepStrike ? 3 : 2}</span>
                <div className="min-w-0 space-y-1">
                  <p>
                    全部放好後，有<TermLink id="scouts">斥候 (Scouts)</TermLink>的部隊先動一次，停下時要離敵人超過 8"。
                    {scoutSides.length > 1 ? '先手那邊先動。' : ''}
                  </p>
                  {scoutSides.map(({ label, moves }) => (
                    <p key={label} className="text-xs text-[var(--text-muted)]">
                      <b className="text-[var(--text-main)]">{label}：</b>
                      {moves.map((m) => `${m.nameZh}最多 ${m.inches}"${m.noteZh ? `（${m.noteZh}）` : ''}`).join('、')}
                    </p>
                  ))}
                </div>
              </li>
              )}
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">{2 + Number(hasDeepStrike) + Number(scoutSides.length > 0)}</span>
                <span>{scoutSides.length > 0 ? '接著' : '全部放好就'}開始第 1 輪，由<b>{battle.goingFirst ? side.mine : side.opponent}{firstTurnSlot && !isSinglePhone ? `（${firstTurnSlot.factionNameZh}）` : ''}</b>先手（First Turn）。</span>
              </li>
            </ol>
            {measureHint}
            {mapButton}
            {isSimplified && battle.isPracticePresetBattle && (
              <div data-testid="practice-veteran" className="rounded-xl border border-[var(--border-main)] px-3 py-1 text-xs">
                已經會玩？
                <button
                  type="button"
                  data-testid="practice-full-rules"
                  onClick={() => {
                    setSimplifiedGame(false);
                    showToast('已改成完整規則：有指揮點、計謀和次要任務', 'success');
                  }}
                  className="min-h-[44px] px-1.5 font-bold underline underline-offset-4 cursor-pointer"
                >
                  用完整規則
                </button>
                <button
                  type="button"
                  data-testid="practice-classic"
                  onClick={onSwitchToClassic}
                  className="min-h-[44px] px-1.5 font-bold underline underline-offset-4 cursor-pointer"
                >
                  改用熟手清單
                </button>
              </div>
            )}
          </div>
        </>
      );
    }

    if (activeStep === 'command' && !stages.cp && !stages.secondaries) {
      return isMyTurn ? (
        <>
          {renderIntro('簡化模式這一步不用擲骰。看一下怎麼得分，就可以開始移動。')}
          {renderMission('mine')}
        </>
      ) : (
        renderIntro('輪到對手了。接下來對手攻擊你時，由你擲豁免並記錄扣血。')
      );
    }

    if (activeStep === 'command') {
      return (
        <>
          <div className="space-y-1.5">
            <p className="text-base font-bold leading-relaxed">
              {isMyTurn ? (
                <>
                  {secondariesNotDrawn && '先抽 2 張次要任務，'}
                  {stages.cp && '領指揮點（CP）'}
                  {stages.cp && stages.secondaries && '，'}
                  {stages.secondaries && (
                    <>
                      再檢查半血單位有沒有陷入 <RuleText text="戰鬥震懾 (Battle-shock)" />
                    </>
                  )}
                  。
                </>
              ) : stages.cp ? (
                '輪到對手，雙方一樣先拿指揮點（CP）。接下來對手攻擊時，由你擲豁免並記錄扣血。'
              ) : (
                '輪到對手了。接下來對手攻擊時，由你擲豁免並記錄扣血。'
              )}
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
            {/* 抽牌只有這時候能做，漏掉就少分；CP 忘了會自動領，所以抽牌放最上面 */}
            {isMyTurn && <SecondaryHand battle={battle} scoring={false} />}
            {stages.cp && (
            <>
            <button
              type="button"
              disabled={isCpClaimedThisTurn}
              data-testid="guided-claim-cp-btn"
              onClick={handleClaimCp}
              className={`w-full min-h-[48px] rounded-xl border text-sm font-black transition ${
                isCpClaimedThisTurn
                  ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-70 cursor-not-allowed'
                  : 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] cursor-pointer hover:brightness-105'
              }`}
            >
              {isCpClaimedThisTurn
                ? '已領取本回合指揮點 ✓'
                : includeWarlordBonusNow
                  ? `領取指揮點（${side.mine} +2 CP · ${side.opponent} +${oppCpGain}）`
                  : `領取指揮點（${side.mine} +1 CP · ${side.opponent} +${oppCpGain}）`}
            </button>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {!isCpClaimedThisTurn && '直接按下一步也會自動領。'}
              {!isCpClaimedThisTurn && oppCpGain > 1 && `${side.opponent}的戰帥也會多給 1 CP。`}
              {includeWarlordBonusNow && warlordLive && warlordCpAbility
                ? `來源：核心 +1 ＋ 戰帥「${warlordLive.nameZh} · ${warlordCpAbility.nameZh}」+1（每輪限 1 次）`
                : bonusCpEligible && cpClaimedThisRound && warlordLive && warlordCpAbility
                  ? `來源：核心 +1（戰帥「${warlordLive.nameZh} · ${warlordCpAbility.nameZh}」本輪 +1 CP 已領 ✓）`
                  : isWarlordDestroyed && warlordCpAbility
                    ? `戰帥已陣亡，不獲得 ${warlordCpAbility.nameZh} +1 CP（v1.7）`
                    : warlordLive && !warlordCpAbility
                      ? `戰帥（${warlordLive.nameZh}）不具戰略指揮官能力，無額外 +1 CP`
                      : 'v1.7 規則：只有戰帥具備「戰略指揮官／對應能力」且未陣亡時，每一輪開始才會額外獲得 +1 CP。'}
            </p>

            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              CP 用來發動<TermLink id="basic-stratagem">計謀 (Stratagem)</TermLink>，按上方「計謀」看現在能用哪些。
            </p>
            </>
            )}

            {isMyTurn && renderMission('mine')}

            {stages.secondaries && (
              <BattleShockList
                owner={isMyTurn ? side.mine : side.opponent}
                cpTaught={stages.cp}
                units={isMyTurn ? battle.liveUnits : oppLiveUnits}
                onSet={(id, isBattleShocked) =>
                  isMyTurn ? updateLiveUnit(id, { isBattleShocked }) : updateOpponentUnit(id, { isBattleShocked })
                }
              />
            )}
          </div>
        </>
      );
    }

    if (activeStep === 'movement') {
      return (
        <>
          <div className="space-y-1.5">
            <p className="text-base font-bold leading-relaxed">
              把單位往前推向目標據點，或躲進地形取得 <RuleText text="掩體 (Cover)" />。
            </p>
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-main)] text-sm">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">點選標記已移動的單位</div>
            <div className="space-y-1.5 ">
              {boardUnits.map((u) => {
                const ds = unitMap.get(u.unitId);
                const leaders = battle.liveUnits.filter(
                  (l) => l.attachedToInstanceId === u.instanceId && l.currentModels > 0
                );
                return (
                  <button
                    key={u.instanceId}
                    type="button"
                    onClick={() => updateLiveUnit(u.instanceId, { hasMoved: !u.hasMoved })}
                    className={`w-full min-h-[44px] px-3 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition ${
                      u.hasMoved
                        ? 'border-emerald-500/50 bg-emerald-500/10 text-[var(--text-main)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                    }`}
                  >
                    <span className="min-w-0 py-1.5 font-semibold">
                      {[u, ...leaders].map((x) => x.nameZh).join('＋')}
                    </span>
                    <span className="text-xs font-mono-hud shrink-0 inline-flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)]">M {ds?.stats.m ?? '6"'}</span>
                      {u.hasMoved && <Check className="w-4 h-4 text-emerald-500" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p data-testid="guided-advance-hint" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-xs leading-relaxed">
              <b>想走更遠？可以「突進 (Advance)」：</b>先擲 1D6，加到 <TermLink id="basic-m">M</TermLink> 上，最多走這麼遠。代價是這回合不能衝鋒、不能做動作，也只有{' '}
              <RuleText text="突擊 (Assault)" /> 武器能射擊。已經貼著敵人的單位不能突進。
            </p>
            {renderDistanceReroll('突進', '那一顆重擲一次。')}
            {measureHint}
            {objectiveHint}
            <ReservesList
              owner={side.mine}
              round={battle.round}
              units={battle.liveUnits}
              onArrive={arriveMine}
            />
            {/* 對手可以用「快速介入 (Rapid Ingress)」在我的移動階段進場 */}
            <ReservesList
              owner={side.opponent}
              round={battle.round}
              units={oppLiveUnits}
              onArrive={(id) => updateOpponentUnit(id, { deploymentStatus: 'board' })}
              askRapidIngress={stages.cp && 'opponent'}
            />
            {myWoundPanel(false)}
            <details className="text-xs text-[var(--text-muted)] leading-relaxed">
              <summary className="min-h-[44px] py-3 font-bold cursor-pointer">有單位要從空中降落（深打）？</summary>
            <p>
              第 2 輪起可降落 <RuleText text="深打 (Deep Strike)" /> 單位（距離所有敵人 &gt; 8&quot;）。
            </p>
            </details>
          </div>
        </>
      );
    }

    if (activeStep === 'shooting') {
      return (
        <>
          <div className="space-y-1.5">
            <p className="text-base font-bold leading-relaxed">
              選一個看得見敵人的單位，開擲骰卡，照著擲就好。
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            {guidedArmyRules.map(({ id, guidedComponent: Guided }) => Guided && <Guided key={id} />)}
            <button
              type="button"
              data-testid="open-ranged-dice-coach"
              onClick={() => openDiceCoach('ranged')}
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)] text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Crosshair className="w-4 h-4 text-[var(--faction-text)]" />
              <span>開啟射擊擲骰卡</span>
            </button>
            {renderActingUnits('ranged')}
            {renderActionReminder()}
            {oppWoundPanel}
            {myWoundPanel(false)}
          </div>
        </>
      );
    }

    if (activeStep === 'charge') {
      return (
        <>
          <div className="space-y-1.5">
            <p className="text-base font-bold leading-relaxed">
              想衝進去近戰的單位，在 11 版是「<strong>先擲 2D6，再選目標</strong>」。
            </p>
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            <ol className="space-y-2">
              <li className="flex gap-2">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">1</span>
                <span>選 1 支離敵人 12&quot; 內的單位，擲 <strong>2D6</strong>（兩顆六面骰相加）決定可衝鋒距離。</span>
              </li>
              <li className="flex gap-2">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">2</span>
                <span>距離夠讓模型進入敵軍的 <TermLink id="engagement-range">接戰範圍（2&quot; 內）</TermLink>才算衝鋒成功；這隊近戰時會先打（先攻，Fights First）。</span>
              </li>
            </ol>
            <ChargeRollList battle={battle} roster={activeRoster} baseline={factionConfig.baseline} />
            {measureHint}
            <p className="text-xs text-[var(--text-muted)]">
              沒有近戰需求？直接按下方「完成，下一步」進入近戰階段即可。
            </p>
            {myWoundPanel(false)}
          </div>
        </>
      );
    }

    if (activeStep === 'fight') {
      const subSteps = [
        {
          title: '第 1 小步：全體集結 (Pile In)',
          body: PILE_IN_BODY,
        },
        {
          title: '第 2 小步：交替作戰 (Fight)',
          body: '衝鋒成功或有「先攻 (Fights First)」的單位先打，由輪到回合的這一方先選。之後雙方一人選一隊輪流攻擊。',
        },
        {
          title: '第 3 小步：全體重整 (Consolidate)',
          body: CONSOLIDATE_BODY,
        },
      ];
      return (
        <>
          <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="11版近戰三步驟">
            {(['1.集結', '2.交替作戰', '3.重整'] as const).map((label, i) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={fightSubStep === i}
                onClick={() => setFightSubStep(i as 0 | 1 | 2)}
                className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer transition ${
                  fightSubStep === i
                    ? 'bg-[var(--faction-soft)] border border-[var(--faction-primary)] text-[var(--faction-text)]'
                    : 'bg-[var(--bg-inset)] border border-[var(--border-main)] text-[var(--text-muted)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="space-y-1.5 pt-1">
            <div className="text-base font-black text-[var(--text-main)]">
              {subSteps[fightSubStep].title}
            </div>
            <p className="text-sm leading-relaxed text-[var(--text-main)]">
              {subSteps[fightSubStep].body}
            </p>
          </div>
          {fightSubStep < 2 && (
            <button
              type="button"
              data-testid="guided-skip-fight"
              onClick={() => {
                setInScoringStep(true);
                scrollToTopInstant();
              }}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold cursor-pointer"
            >
              雙方都沒有部隊貼到敵人，直接計分
            </button>
          )}
          {fightSubStep === 1 && (
            <button
              type="button"
              data-testid="open-melee-dice-coach"
              onClick={() => openDiceCoach('melee')}
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)] text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[var(--faction-text)]" />
              <span>開啟近戰擲骰卡</span>
            </button>
          )}
          {fightSubStep === 1 && renderActingUnits('melee')}
          {fightSubStep === 1 && oppWoundPanel}
          {fightSubStep === 1 && (
            <details
              open={!isMyTurn}
              data-testid="guided-fight-saves"
              className="rounded-xl border border-[var(--border-main)]"
            >
              <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">
                對手打你時，怎麼擋？
              </summary>
              <div className="px-3 pb-3 space-y-1.5">
                {saveSteps}
                <p className="text-xs text-[var(--text-muted)]">近戰和射擊一樣擲豁免，只是掩體沒有作用。</p>
              </div>
            </details>
          )}
          {fightSubStep === 1 && myWoundPanel(!isMyTurn)}
        </>
      );
    }

    // Scoring step: the player whose turn just ended scores first
    const primaryLockedR1 = battle.round === 1 && isRound1PrimaryLocked(battle);
    const renderScoreRow = (
      field: keyof Omit<RoundScore, 'round'>,
      kind: 'primary' | 'secondary',
      isMine: boolean
    ) => {
      const owner = isMine ? side.mine : side.opponent;
      const locked = kind === 'primary' && primaryLockedR1;
      const value = roundScore[field];
      const label = kind === 'primary' ? '主要任務' : '次要任務';
      const testPrefix = isMine ? `guided-score-${kind}` : `guided-score-opp-${kind}`;
      return (
        <div
          className={`rounded-xl bg-[var(--bg-inset)] p-3 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 ${locked ? 'opacity-60' : ''}`}
        >
          <div className="flex-1 min-w-[6.5rem]">
            <div className="text-sm font-bold">
              {owner}
              {label}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {locked ? '這副任務牌第 1 輪不計主要分' : field.endsWith('Primary') && battle.round === 5
                  ? '這回合最多 15 分，「戰鬥結束時」的得分另外加'
                  : kind === 'secondary' && (isMine ? battle.activeSecondaries.length > 0 : otherHasCards)
                    ? '只用來更正，得分按上面的卡'
                    : '每輪最多 15 分（VP）'}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {([-1, 0, 1, 5] as const).map((delta) =>
              delta === 0 ? (
                <span
                  key="value"
                  className="w-8 text-center text-base font-black font-mono-hud tabular-nums"
                >
                  {value}
                </span>
              ) : (
                <button
                  key={delta}
                  type="button"
                  disabled={locked || (delta < 0 ? value <= 0 : value >= roundVpCap(battle.round, field))}
                  data-testid={`${testPrefix}-${delta < 0 ? 'minus' : 'plus'}${Math.abs(delta)}`}
                  aria-label={`${owner}${label}${delta < 0 ? '減' : '加'} ${Math.abs(delta)} 分`}
                  onClick={() =>
                    updateRoundScore(battle.round, field, value + delta)
                  }
                  className={`min-h-[44px] min-w-[44px] rounded-xl border text-sm font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                    delta < 0
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                      : 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                  }`}
                >
                  {delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`}
                </button>
              )
            )}
          </div>
        </div>
      );
    };
    const canScoreNow = (b: ActiveBattleState) =>
      stages.secondaries &&
      b.activeSecondaries.some((name) => {
        const meta = getSecondaryObjectiveMeta(name);
        return meta && getSecondaryVpOptions(b, meta).length > 0;
      });
    // On a shared phone the other player holds cards too, and some score at the end of this turn
    const otherView = isSinglePhone && battle.players ? switchBattleViewingPlayer(battle, oppKey) : null;
    const otherHasCards = Boolean(stages.secondaries && otherView && otherView.activeSecondaries.length > 0);
    const mineRows = (
      <>
        {renderMission('mine')}
        {renderScoreRow('myPrimary', 'primary', true)}
        <SecondaryHand battle={battle} scoring />
        {stages.secondaries && renderScoreRow('mySecondary', 'secondary', true)}
      </>
    );
    const oppRows = (
      <>
        {renderMission('opponent')}
        {renderScoreRow('oppPrimary', 'primary', false)}
        {otherView && <SecondaryHand battle={otherView} scoring player={oppKey} />}
        {stages.secondaries && renderScoreRow('oppSecondary', 'secondary', false)}
      </>
    );
    return (
      <>
        <div className="space-y-1.5">
          <p className="text-base font-bold leading-relaxed flex items-center gap-1.5">
            <Trophy className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
            <span>
              {isMyTurn ? side.mine : side.opponent}回合結束，對照任務條件記錄{isMyTurn ? side.mine : side.opponent}分數
            </span>
          </p>
        </div>
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
          {isMyTurn ? mineRows : oppRows}
          <details
            className="rounded-xl border border-[var(--border-main)]"
            data-testid="guided-score-other-side"
            open={isMyTurn ? Boolean(otherView && canScoreNow(otherView)) : canScoreNow(battle)}
          >
            <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">
              {isMyTurn ? side.opponent : side.mine}這回合也有得分？
            </summary>
            <div className="p-2 pt-0 space-y-2.5">{isMyTurn ? oppRows : mineRows}</div>
          </details>
        </div>
      </>
    );
  };

  const showTeachingStages = isSimplified || Boolean(battle.teachingStages);
  // One full battle round is all there is to learn; say so instead of implying all 5 are needed
  const practiceDone =
    Boolean(battle.isPracticePresetBattle) &&
    battle.round === 2 &&
    activeStep === 'command' &&
    practiceDoneSeen !== battle.id;

  return (
    <div className="guided-view space-y-3.5 max-w-2xl mx-auto" data-testid="guided-battle-view">
      {/* Temporary Practice Banner (non-destructive) */}
      {battle.isPracticePresetBattle && (
        <div
          data-testid="practice-battle-banner"
          className="rounded-xl border border-[var(--faction-primary)]/50 bg-[var(--faction-soft)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="min-w-0 basis-32 flex-1 font-bold text-[var(--text-main)]">
            練習局{battle.players ? `・對手是${battle.players.B.factionNameZh}` : ''}
            {isSimplified && (
              <span data-testid="simplified-note" className="block font-normal text-[var(--text-muted)]">
                簡化教學，不是完整規則
              </span>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
          {battle.players && (
            <PracticeOpponentPicker
              opponentId={battle.players.B.factionId}
              onPick={(id) => {
                setPracticeOpponent(id);
                showToast(`對手換成${getFactionConfig(id).nameZh}`, 'success');
              }}
            />
          )}
          <button
            type="button"
            data-testid="exit-practice-battle"
            onClick={exitPracticeBattle}
            className="min-h-[44px] px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>結束練習</span>
          </button>
          </span>
        </div>
      )}

      {isSimplified && !battle.isPracticePresetBattle && (
        <p data-testid="simplified-note" className="px-1 text-xs text-[var(--text-muted)]">
          簡化教學，不是完整規則
        </p>
      )}

      {practiceDone && (
        <section
          data-testid="practice-learned"
          className="gd-plate rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-4 space-y-2.5"
        >
          <p className="text-sm leading-relaxed">
            <b>你已經會玩了。</b>雙方都走完一輪「移動、射擊、衝鋒、近戰、計分」，後面 4 輪都是重複這些步驟。
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="practice-learned-exit"
              onClick={exitPracticeBattle}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer"
            >
              練夠了，去組我的軍隊
            </button>
            <button
              type="button"
              data-testid="practice-learned-stay"
              onClick={() => setPracticeDoneSeen(battle.id)}
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] text-sm font-bold cursor-pointer"
            >
              繼續練習
            </button>
          </div>
        </section>
      )}

      <TurnFlare key={`${battle.round}-${battle.activeTurn}`} />

      {/* Compact Top HUD Bar */}
      <section className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-2.5">
        {battle.players && isSinglePhone && (
          <div
            data-testid="guided-dual-switcher"
            className="grid grid-cols-2 gap-1.5 pb-2 border-b border-[var(--border-main)]"
          >
            {(['A', 'B'] as const).map((slotId) => {
              const slot = battle.players?.[slotId];
              if (!slot) return null;
              const isViewing = viewingPlayer === slotId;
              return (
                <button
                  key={slotId}
                  type="button"
                  data-testid={`guided-switch-player-${slotId}`}
                  onClick={() => {
                    if (!isViewing) {
                      // 只是換人看，回合沒變：近戰小步和計分頁都留在原地
                      switchViewingPlayer(slotId);
                      scrollToTopInstant();
                      showToast(`已切換視角：玩家 ${slotId}（${slot.factionNameZh}）`, 'info');
                    }
                  }}
                  className={`min-h-[44px] px-2.5 rounded-xl border text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    isViewing
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span className="min-w-0 leading-tight">
                    玩家 {slotId}・{slot.factionNameZh}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-x-1 min-[375px]:gap-x-2.5 sm:gap-x-3 text-sm font-black font-mono-hud tabular-nums whitespace-nowrap">
            <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-[var(--faction-soft)] text-[var(--faction-text)]">
              {battle.round}/5 輪
            </span>
            {stages.cp && (
              <span className="inline-flex items-center gap-1">
                <button
                  type="button"
                  data-testid="guided-edit-cp"
                  aria-label={`修改 CP，目前${side.mine} ${battle.myCp}、${side.opponent} ${battle.oppCp}`}
                  onClick={() => setCpEditOpen(true)}
                  className="min-h-[44px] min-w-[44px] -my-3 px-0.5 inline-flex items-center gap-1 cursor-pointer"
                >
                  <span className="underline decoration-dotted underline-offset-4">CP</span>
                  <OwnedPair pair={getFixedOrderPair(battle, battle.myCp, battle.oppCp)} />
                </button>
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <button
                type="button"
                data-testid="guided-edit-score"
                aria-label={`修改分數，目前${side.mine} ${totals.myTotal} 分、${side.opponent} ${totals.oppTotal} 分`}
                onClick={() => setScoreEditOpen(true)}
                className="min-h-[44px] -my-3 px-1 inline-flex items-center gap-1 cursor-pointer"
              >
                <span className="underline decoration-dotted underline-offset-4">VP</span>
                <OwnedPair pair={getFixedOrderPair(battle, totals.myTotal, totals.oppTotal)} />
                <PencilLine className="hidden min-[375px]:block w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            </span>
          </div>
          <span className="ml-auto flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <span className="text-right leading-tight">
              <b className="block text-[var(--text-main)]">{isMyTurn ? side.mine : side.opponent}回合</b>
              <span className="block whitespace-nowrap">第 {activeStepIndex + 1}/{STEP_LABELS.length} 步</span>
            </span>
            <button
              type="button"
              data-testid="guided-undo"
              aria-label="復原：取消剛才那個操作"
              title="復原：取消剛才那個操作"
              disabled={!undoPlan.to && battleUndoStack.length === 0}
              onClick={handleUndo}
              className="min-w-[44px] h-[44px] shrink-0 -my-3 -mr-1.5 inline-flex flex-col items-center justify-center text-[var(--text-main)] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-xs font-bold leading-tight">復原</span>
            </button>
          </span>
        </div>

        {/* Step Progress Bars */}
        <div className="flex items-center gap-1 h-2.5 px-0.5">
          {STEP_LABELS.map((s, idx) => (
            <span
              key={s.id}
              className="gd-step"
              data-state={idx < activeStepIndex ? 'done' : idx === activeStepIndex ? 'now' : 'todo'}
            />
          ))}
        </div>
        <BattleLookupRow
          battle={battle}
          roster={activeRoster}
          onOpenMap={battle.missionSetup ? () => setMissionMapOpen(true) : undefined}
        />
      </section>

      <div ref={stepTopRef} className="guided-step-top" />
      {guidedArmyRules.length === 0 && armyRulePanel}

      {/* Main Single-Step Focus Card */}
      <section
        className="gd-plate gd-plate-focus rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-4 space-y-4"
      >
        <PhaseHeading
          id={activeStep}
          titleZh={STEP_LABELS[activeStepIndex]?.shortZh}
          en={STEP_LABELS[activeStepIndex]?.en}
        />

        {activeStep !== 'deploy' && activeStep !== 'scoring' && <ReactionLine battle={battle} />}
        {renderPhaseContent()}
        {activeStep === 'scoring' && noviceMode && !isSimplified && (
          <button
            type="button"
            data-testid="scoring-switch-advanced"
            onClick={onOpenFullScoring}
            className="w-full min-h-[44px] text-center text-xs text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
          >
            想算 100 分完整主／次要矩陣？改成全部顯示 →
          </button>
        )}
      </section>

      {guidedArmyRules.length > 0 && armyRulePanel}
      {detachmentPanel}

      {showTeachingStages && (
        <TeachingStagesPanel
          battle={battle}
          armyRuleNameZh={factionConfig.baseline.armyRuleNameZh}
          armyRuleTextZh={factionConfig.baseline.armyRuleTextZh}
          onToggle={setTeachingStage}
          onAllOn={() => {
            setSimplifiedGame(false);
            showToast('已加回完整 11 版規則', 'success');
          }}
        />
      )}

      {/* Settings that are picked once stay below the step, so the step itself comes first */}
      {battle.players && (
        <SwitchRow
          testId="guided-shared-phone"
          label="共用一支手機（雙人交棒）"
          hint={isSinglePhone ? undefined : `現在只看你自己的部隊：${battle.players.A.factionNameZh}`}
          checked={isSinglePhone}
          onChange={(on) => {
            setDualViewMode(on ? 'single-phone' : 'own-phone');
            showToast(on ? '輪到誰，畫面就換成誰的部隊' : `只看${battle.players!.A.factionNameZh}`, 'info');
          }}
        />
      )}

      <div className="flex items-center justify-between gap-3 px-1 text-xs text-[var(--text-muted)]">
        {showTeachingStages ? (
          <span />
        ) : (
          <button
            type="button"
            data-testid="guided-toggle-simplified"
            onClick={() => {
              setSimplifiedGame(true);
              showToast('已改成簡化模式：先玩移動、射擊、衝鋒和近戰就好', 'success');
            }}
            className="min-h-[44px] text-left underline underline-offset-4 cursor-pointer"
          >
            太複雜？改成簡化模式
          </button>
        )}
        <button
          type="button"
          data-testid="guided-end-early"
          onClick={() => {
            archiveCurrentBattle();
            showToast('已存成戰報。想繼續打，按下方「實戰中」回來', 'success');
          }}
          className="min-h-[44px] underline underline-offset-4 cursor-pointer"
        >
          提早結束，存戰報
        </button>
        <button
          type="button"
          data-testid="switch-hud-classic"
          onClick={onSwitchToClassic}
          className="min-h-[44px] underline underline-offset-4 cursor-pointer"
        >
          熟手清單
        </button>
      </div>

      {/* Fixed Bottom Action Bar: Back + ONE Primary CTA */}
      <div className="gd-bar guided-action-bar fixed bottom-[calc(67px+max(0.65rem,env(safe-area-inset-bottom)))] lg:bottom-0 left-0 right-0 z-30 border-t border-[var(--border-main)] bg-[var(--bg-surface)] shadow-[0_-6px_20px_rgba(0,0,0,0.22)] px-4 py-2.5">
        <div className="max-w-2xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            disabled={!canGoBack}
            data-testid="guided-back"
            onClick={handleBack}
            className="min-h-[52px] px-4 gd-plate rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>上一步</span>
          </button>
          <button
            type="button"
            data-testid="guided-primary-next"
            onClick={handleNext}
            className="flex-1 min-h-[52px] rounded-2xl px-2 gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 shadow-lg hover:brightness-105 cursor-pointer transition"
          >
            <span>
              {activeStep === 'fight' && fightSubStep < 2
                ? fightSubStep === 0
                  ? '集結完成 → 交替作戰'
                  : '作戰完成 → 全體重整'
                : activeStep === 'scoring'
                  ? isZeroScore && zeroAskedTurn === turnKey
                    ? '確定 0 分，下一步'
                    : isFinalTurn(battle)
                    ? '完成計分，看最終比分'
                    : isSinglePhone && isMyTurn && oppSlot
                      ? `完成計分，交棒給${side.opponent}`
                      : isMyTurn
                        ? `完成計分，換${side.opponent}回合`
                        : `完成計分，換${side.mine}回合`
                  : activeStep === 'command' && secondariesNotDrawn && drawSkippedTurn === turnKey
                    ? '不抽，下一步'
                    : halfShot.length > 0 && shootSkippedTurn === turnKey
                      ? '剩下的不打，下一步'
                      : '完成，下一步'}
              {activeStep === 'command' && secondariesNotDrawn && drawSkippedTurn === turnKey && (
                <span className="block text-xs font-bold leading-tight">次要任務還沒抽</span>
              )}
              {activeStep === 'shooting' && notShotCount > 0 && (
                <span data-testid="guided-not-shot" className="block text-xs font-bold leading-tight">
                  還有 {notShotCount} 隊沒打完
                </span>
              )}
            </span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <MissionMapModal
        isOpen={missionMapOpen}
        onClose={() => setMissionMapOpen(false)}
        battle={battle}
      />

      {cpEditOpen && <CpEditSheet battle={battle} onClose={() => setCpEditOpen(false)} />}
      {scoreEditOpen && <ScoreEditSheet battle={battle} onClose={() => setScoreEditOpen(false)} />}

      {/* 4-Step Dice Coach Sheet */}
      <DiceStepCoachSheet
        isOpen={diceCoachOpen}
        mode={diceCoachMode}
        battle={battle}
        roster={activeRoster}
        faction={factionConfig.baseline}
        initialUnitId={diceCoachUnitId}
        onClose={() => setDiceCoachOpen(false)}
        onMarkActed={(id, acted) => markActed(diceCoachMode, id, acted)}
        onApplyDamageToOpponent={(oppId, damagePerAttack, otherWeaponsLeft) => {
          const target = oppLiveUnits.find((u) => u.instanceId === oppId);
          if (!target) return;
          const { woundsLost, modelsLost } = applyAttacksToGroup(oppLiveUnits, oppId, damagePerAttack);
          applyAttacksToOpponent(oppId, damagePerAttack);
          showToast(
            `「${target.nameZh}」扣 ${woundsLost} 血${modelsLost > 0 ? `，陣亡 ${modelsLost} 模` : ''}${
              otherWeaponsLeft > 0 ? `。還有 ${otherWeaponsLeft} 把武器沒打` : ''
            }`,
            'success'
          );
        }}
      />
    </div>
  );
};
