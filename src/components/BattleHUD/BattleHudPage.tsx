import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { getSideLabels } from '../../core/side-labels.ts';
import { ClassicPhaseBasics } from './ClassicPhaseBasics.tsx';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Compass,
  Crosshair,
  Crown,
  Eye,
  Flame,
  Lock,
  Map as MapIcon,
  Minus,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  Sparkles,
  Square,
  Swords,
  Trophy,
  Truck,
  Unlock,
  X,
} from 'lucide-react';
import {
  applyCommandPhaseCpClaim,
  claimMissedCommandCp,
  calculateScoreTotals,
  getMeleeSpecialistUnits,
  getRelevantStratagems,
  getActivePlayer,
  getWarlordBonusCpAbility,
  isCommandCpClaimed,
  isFinalTurn,
  isOpponentWarlordBonusDue,
  isRound1PrimaryLocked,
  isDamagedVehicle,
  PHASE_ORDER,
} from '../../core/battle-engine.ts';
import { getOpponentLiveUnits } from '../../core/quick-targets.ts';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { getBattleShockTests, isAtOrBelowHalfStrength, isLedUnitAlive } from '../../core/formation-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { KeywordPill, RuleText } from '../../core/glossary-parser.tsx';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { getEffectiveGuardOrder } from '../../factions/astra-militarum/voice-of-command-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { ScoreboardPage } from '../Scoreboard/ScoreboardPage.tsx';
import { SetupWizardPage } from '../SetupWizard/SetupWizardPage.tsx';
import { UnitStatNameplate } from '../common/UnitStatNameplate.tsx';
import { ArmyRuleWidgetSlot } from './ArmyRuleWidgetSlot.tsx';
import { GuidedBattleView } from './GuidedBattleView.tsx';
import { BattleFinishedCard } from './BattleFinishedCard.tsx';
import { MissionMapModal } from './MissionMapModal.tsx';
import { OwnPhoneModeRow } from './OwnPhoneModeRow.tsx';
import { planQuickVp, type VpKind } from '../../core/round-score.ts';
import { ActionTally, getActionTasks } from './ActionTally.tsx';
import { BattleShockList } from './BattleShockList.tsx';
import { ReservesList } from './ReservesList.tsx';
import { ScoreEditSheet } from './ScoreEditSheet.tsx';
import { ReactionLine } from './ReactionLine.tsx';
import { RematchDialog } from './RematchDialog.tsx';
import { OpponentUnitsDrawer } from './OpponentUnitsDrawer.tsx';
import { EnhancementNote } from '../common/EnhancementNote.tsx';
import { applyEnhancementStats, findEnhancement } from '../../core/enhancement-stats.ts';
import { getEnhancementView } from '../../core/enhancement-view.ts';
import { withStratagemBlocks } from '../../core/reaction-bar.ts';

function improveSkillDisplay(skill: string): string {
  const m = skill.match(/^(\d)\+$/);
  if (!m) return skill;
  const n = Math.max(2, parseInt(m[1], 10) - 1);
  return `${n}+`;
}

export const BattleHudPage: React.FC = () => {
  const {
    activeFactionId,
    noviceMode,
    switchUiMode,
    dismissToast,
    battle: storeBattle,
    roster,
    battleUndoStack,
    touchLocked,
    setTouchLocked,
    undoLastAction,
    asOneStep,
    showTouchLockedToast,
    advancePhase,
    handoffDualTurn,
    switchToMyTurn,
    switchToOpponentTurn,
    switchViewingPlayer,
    setDualViewMode,
    adjustOpponentUnitWounds,
    attachOpponentRosterMidBattle,
    setPhaseDirect,
    adjustCp,
    updateBattleWithUndo,
    updateRoundScore,
    castStratagem,
    adjustUnitWounds,
    updateLiveUnit,
    updateOpponentUnit,
    disembarkUnit,
    toggleOncePerBattle,
    toggleGuidedUnit,
    archiveCurrentBattle,
    openCalculatorWithWeapon,
    startNewBattleWizard,
    startQuickBattle,
    setActiveTab,
    startPracticeFromPreset,
    resetCurrentBattle,
    showToast,
    activeFx,
    hudViewMode,
    setHudViewMode,
  } = useAppStore();

  // Strictly isolate Battle HUD to the active host faction (while allowing single-device A↔B perspective switching!)
  const battle =
    storeBattle && (storeBattle.hostFactionId ?? storeBattle.factionId) === activeFactionId
      ? storeBattle
      : null;

  const [selectedStratTargetId, setSelectedStratTargetId] = useState('');
  const [showFullUnits, setShowFullUnits] = useState(false);
  const [showAllStrats, setShowAllStrats] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showChargeRules, setShowChargeRules] = useState(false);
  const [scoreboardOpen, setScoreboardOpen] = useState(false);
  const [quickVpKind, setQuickVpKind] = useState<VpKind>('primary');
  const [scoreEditOpen, setScoreEditOpen] = useState(false);
  const [battleMoreOpen, setBattleMoreOpen] = useState(false);
  const [mobileHudToolsOpen, setMobileHudToolsOpen] = useState(false);
  const battleMoreRef = useRef<HTMLDivElement | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [openUnitCards, setOpenUnitCards] = useState<Record<string, boolean>>({});
  const [expandedCardWeapons, setExpandedCardWeapons] = useState<Record<string, boolean>>({});
  const [expandedMoreWeapons, setExpandedMoreWeapons] = useState<Record<string, boolean>>({});
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [rematchOpen, setRematchOpen] = useState<null | 'menu' | 'end'>(null);
  // An undo offered before a dialog opened must not be tapped from on top of it
  useEffect(() => {
    if (confirmEndOpen || confirmResetOpen || rematchOpen) dismissToast();
  }, [confirmEndOpen, confirmResetOpen, rematchOpen, dismissToast]);
  const [oppDrawerOpen, setOppDrawerOpen] = useState(false);
  const [missionModalOpen, setMissionModalOpen] = useState(false);

  // Close battle more-actions dropdown or confirmation modals on outside click / Escape
  useBackStep(confirmResetOpen, () => setConfirmResetOpen(false));
  useBackStep(confirmEndOpen, () => setConfirmEndOpen(false));
  useEffect(() => {
    if (!battleMoreOpen && !confirmResetOpen && !confirmEndOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (battleMoreOpen && battleMoreRef.current && !battleMoreRef.current.contains(e.target as Node)) {
        setBattleMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBattleMoreOpen(false);
        setConfirmResetOpen(false);
        setConfirmEndOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [battleMoreOpen, confirmResetOpen, confirmEndOpen]);

  // Reset phase mini-checklist whenever round, turn, phase, viewing player, or active faction changes
  useEffect(() => {
    setCheckedSteps({});
    setShowChargeRules(false);
  }, [activeFactionId, battle?.viewingPlayer, battle?.round, battle?.activeTurn, battle?.phase]);

  const notify = (msg: string, kind: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    showToast(msg, kind);
  };

  // Use the currently viewed player's factionConfig inside an active dual-player battle
  const effectiveFactionId = battle?.factionId ?? activeFactionId;
  const factionConfig = useMemo(
    () => getFactionConfig(effectiveFactionId),
    [effectiveFactionId]
  );
  const faction = factionConfig.baseline;

  if ((!battle || !battle.setupCompleted) && roster.units.length === 0) {
    return (
      <div className="tac-card p-8 text-center space-y-4" data-testid="battle-needs-army">
        <div className="text-lg font-black">先組一支軍隊，才能開打</div>
        <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
          你的{factionConfig.nameZh}軍表還是空的。想先玩玩看，可以直接打練習局，軍表和對手都會配好。
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('builder')}
            className="touch-btn px-5 py-2.5 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black text-sm cursor-pointer"
          >
            去組軍
          </button>
          <button
            type="button"
            onClick={() => startPracticeFromPreset(activeFactionId)}
            className="touch-btn px-5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] font-bold text-sm cursor-pointer"
          >
            先打練習局
          </button>
        </div>
      </div>
    );
  }

  if (!battle) {
    return (
      <div className="tac-card tac-card-accent dataslate-stripe p-8 text-center space-y-4">
        <div className="text-lg font-black text-[var(--text-main)]">還沒開始對戰</div>
        <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
          會用你的軍表「{roster.name}」開打。
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startNewBattleWizard}
            className="touch-btn px-5 py-2.5 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black text-sm hover:brightness-110 transition cursor-pointer"
          >
            選對手開戰
          </button>
          <button
            type="button"
            onClick={startQuickBattle}
            className="touch-btn px-5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--faction-primary)] font-bold text-sm transition cursor-pointer"
          >
            不設對手，直接開打
          </button>
        </div>
      </div>
    );
  }

  if (!battle.setupCompleted) {
    return <SetupWizardPage />;
  }

  if (battle.isFinished) {
    return <BattleFinishedCard battle={battle} />;
  }

  if (hudViewMode === 'guided') {
    return (
      <GuidedBattleView
        battle={battle}
        roster={roster}
        onSwitchToClassic={() => {
          setHudViewMode('classic');
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
        onOpenFullScoring={() => {
          setScoreboardOpen(true);
          setHudViewMode('classic');
          switchUiMode(false);
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }}
      />
    );
  }

  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const viewedRosterUnits =
    battle.players?.[battle.viewingPlayer ?? 'A']?.rosterSnapshot.units ?? roster.units;
  const rosterUnitMap = new Map(viewedRosterUnits.map((ru) => [ru.instanceId, ru]));
  const phaseDef = CORE_RULES.phases.find((p) => p.id === battle.phase) ?? CORE_RULES.phases[0];
  const relevantStrats = getRelevantStratagems(battle, faction);
  const stratOptions = withStratagemBlocks(battle, faction, relevantStrats);
  const usableStratCount = stratOptions.filter((o) => !o.blockedZh).length;
  const totals = calculateScoreTotals(battle);

  const oppSlotKey: 'A' | 'B' = (battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A';
  const oppSlot = battle.players?.[oppSlotKey] ?? null;
  const oppLiveUnits = getOpponentLiveUnits(battle);
  const oppSurvivingCount = oppLiveUnits.filter((u) => u.deploymentStatus !== 'destroyed').length;

  const isOpponentTurn = battle.activeTurn === 'opponent';
  const warlordLiveUnit = battle.liveUnits.find((u) => u.isWarlord);
  const isWarlordDestroyed = Boolean(
    warlordLiveUnit && warlordLiveUnit.deploymentStatus === 'destroyed'
  );
  const isWarlordAlive = Boolean(
    warlordLiveUnit && warlordLiveUnit.deploymentStatus !== 'destroyed'
  );
  const warlordDatasheet = warlordLiveUnit ? unitMap.get(warlordLiveUnit.unitId) : undefined;
  const warlordCpAbility = getWarlordBonusCpAbility(warlordDatasheet);
  const canClaimWarlordBonusCp = isWarlordAlive && Boolean(warlordCpAbility);
  const warlordBonusClaimedThisRound = (battle.extraCpEarnedRounds ?? []).includes(battle.round);
  const includeWarlordBonusNow = canClaimWarlordBonusCp && !warlordBonusClaimedThisRound;

  const unitsInReserves = battle.liveUnits.filter(
    (u) => u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
  );
  const belowHalfUnits = getBattleShockTests(battle.liveUnits);
  const embarkedUnits = battle.liveUnits.filter(
    (u) => u.deploymentStatus === 'board' && Boolean(u.embarkedInInstanceId)
  );
  const meleeSpecialists = getMeleeSpecialistUnits(battle, faction);

  // Merge attached Leaders onto Bodyguard live cards
  const attachedByBodyguard = new Map<string, typeof battle.liveUnits>();
  for (const lu of battle.liveUnits) {
    if (lu.attachedToInstanceId && isLedUnitAlive(lu, battle.liveUnits)) {
      const arr = attachedByBodyguard.get(lu.attachedToInstanceId) ?? [];
      arr.push(lu);
      attachedByBodyguard.set(lu.attachedToInstanceId, arr);
    }
  }
  const topLevelUnits = battle.liveUnits.filter((u) => !isLedUnitAlive(u, battle.liveUnits));
  const activeBoardUnits = topLevelUnits.filter(
    (u) => u.deploymentStatus === 'board' && !u.embarkedInInstanceId
  );

  // Collect active defensive / damage-reduction reminders for Opponent Turn
  const activeDefenseReminders: { unitName: string; note: string }[] = [];
  for (const lu of activeBoardUnits) {
    const ds = unitMap.get(lu.unitId);
    const ru = rosterUnitMap.get(lu.instanceId);
    const synth = ds && ru ? resolveUnitLoadout(ds, ru, battle.factionId) : null;
    if (synth?.defenseBadges.length) {
      for (const b of synth.defenseBadges) {
        activeDefenseReminders.push({ unitName: lu.nameZh, note: b });
      }
    }
    if (ds?.keywords.includes('STEALTH')) {
      activeDefenseReminders.push({ unitName: lu.nameZh, note: '匿蹤 [STEALTH]：敵方遠程命中 -1' });
    }
  }
  if (factionConfig.phaseCoach?.opponentDefenseReminders) {
    activeDefenseReminders.push(
      ...factionConfig.phaseCoach.opponentDefenseReminders(activeBoardUnits, unitMap)
    );
  }

  const observerIds = new Set(battle.ftgg.spottedTargets.map((s) => s.observerInstanceId));
  const anyMarkerlightSpot = battle.ftgg.spottedTargets.some((s) => s.hasMarkerlight);
  const montkaOn = battle.selectedDetachmentIds.includes('tau-montka') && battle.round <= 3;
  const kauyonOn = battle.selectedDetachmentIds.includes('tau-kauyon') && battle.round >= 3;

  const cpClaimed = isCommandCpClaimed(battle);
  const oppCpGain = isOpponentWarlordBonusDue(battle) ? 2 : 1;
  const guardTouch = (fn: () => void) => {
    if (touchLocked) {
      showTouchLockedToast();
      return;
    }
    fn();
  };

  const handleQuickSwitchToMyTurn = () => {
    guardTouch(() => {
      const nextRound = battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
      const missedZh = endWithMissedCp(switchToMyTurn);
      notify(`已一鍵切回我方回合（第 ${nextRound} 輪指揮階段）${missedZh}`, 'success');
    });
  };

  const handleQuickSwitchToOpponentTurn = () => {
    guardTouch(() => {
      const nextRound = !battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
      const missedZh = endWithMissedCp(switchToOpponentTurn);
      notify(`已一鍵切至對手回合（第 ${nextRound} 輪防禦反應模式）${missedZh}`, 'info');
    });
  };

  const adjustQuickVp = (side: 'mine' | 'opponent', delta: number) => {
    guardTouch(() => {
      const plan = planQuickVp(battle, side, quickVpKind, delta);
      if ('field' in plan) updateRoundScore(battle.round, plan.field, plan.value);
      if (plan.warnZh) notify(plan.warnZh, 'warn');
    });
  };

  const toggleStep = (stepKey: string) =>
    setCheckedSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));

  // Toggle unit movement chip (Actions are declared in the Shooting phase, not Movement phase)
  const cycleMovementChip = (lu: (typeof activeBoardUnits)[number]) => {
    guardTouch(() => {
      updateLiveUnit(lu.instanceId, { hasMoved: !lu.hasMoved });
    });
  };

  const movedDoneCount = activeBoardUnits.filter((u) => u.hasMoved).length;
  const shotDoneCount = activeBoardUnits.filter((u) => u.hasShot).length;
  const coach = factionConfig.phaseCoach;

  const isSinglePhone = battle.dualViewMode === 'single-phone';
  const side = getSideLabels(battle);
  /** 結束回合前補上忘了領的指揮點；和換人算同一步，按一次復原就都回去 */
  const endWithMissedCp = (end: () => void): string => {
    const missed = claimMissedCommandCp(battle);
    asOneStep(() => {
      if (missed) updateBattleWithUndo((b) => claimMissedCommandCp(b)?.battle ?? b);
      end();
    });
    return missed ? `。這回合忘了領的指揮點已補上：${side.mine} +${missed.myAdded}、${side.opponent} +${missed.oppAdded}` : '';
  };
  const handleEndTurn = () => {
    guardTouch(() => {
      const missedZh = endWithMissedCp(handoffDualTurn);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      const next = useAppStore.getState().battle;
      if (!next || next.isFinished) return;
      const slot = next.players?.[getActivePlayer(next)];
      notify(
        `${isSinglePhone ? '已交棒，' : ''}第 ${next.round} 輪：輪到${slot?.factionNameZh ?? '對手'}的指揮階段${missedZh}`,
        'success'
      );
    });
  };

  const isDualFightHandoff = Boolean(
    battle.players && battle.phase === 'fight' && !isOpponentTurn
  );


  const handlePrimaryAdvance = () => {
    if (isDualFightHandoff) {
      handleEndTurn();
      return;
    }
    guardTouch(() => {
      if (battle.phase === 'fight') {
        const missedZh = endWithMissedCp(advancePhase);
        if (missedZh) notify(missedZh.slice(1), 'success');
      } else {
        advancePhase();
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    });
  };

  const handleClaimCommandCp = (stepKey: 'cmd-cp' | 'opp-cp') => {
    guardTouch(() => {
      if (cpClaimed) return;
      let addedMine = 1;
      let addedOpp = 1;
      let bonusAdded = false;
      updateBattleWithUndo((b) => {
        const res = applyCommandPhaseCpClaim(b, {
          warlordNameZh: warlordLiveUnit?.nameZh,
          warlordAbilityZh: warlordCpAbility?.nameZh,
          canClaimWarlordBonus: canClaimWarlordBonusCp,
          phaseContextZh: stepKey === 'opp-cp' ? '對手指揮階段' : '我方指揮階段',
        });
        addedMine = res.myAdded;
        addedOpp = res.oppAdded;
        bonusAdded = res.warlordBonusAdded;
        return res.battle;
      });
      setCheckedSteps((p) => ({ ...p, [stepKey]: true }));
      if (bonusAdded) {
        notify(
          `已領取指揮點：我方 +${addedMine} CP（核心 +1 ＋ ${warlordCpAbility?.nameZh ?? '戰帥能力'} +1）、對手 +${addedOpp} CP`,
          'success'
        );
      } else {
        notify(`已領取指揮點：我方 +${addedMine} CP、對手 +${addedOpp} CP`, 'success');
      }
    });
  };

  const nextPhaseButtonLabel = (() => {
    if (battle.phase === 'fight' && isFinalTurn(battle)) return '結束第 5 輪 → 看最終比分';
    if (isOpponentTurn) {
      if (battle.phase === 'command') return `${side.opponent}指揮完成 → 進入移動階段`;
      if (battle.phase === 'movement') return `${side.opponent}移動完成 → 進入射擊階段`;
      if (battle.phase === 'shooting') return `${side.opponent}射擊完成 → 進入衝鋒階段`;
      if (battle.phase === 'charge') return `${side.opponent}衝鋒完成 → 進入近戰階段`;
      return `結束${side.opponent}回合 → 換${side.mine}回合`;
    }
    if (battle.phase === 'command') return '指揮完成 → 進入移動階段';
    if (battle.phase === 'movement')
      return coach?.movementNextCtaZh ?? '移動完成 → 進入射擊階段';
    if (battle.phase === 'shooting') return '射擊完成 → 進入衝鋒階段';
    if (battle.phase === 'charge') {
      return meleeSpecialists.length === 0
        ? coach?.chargeEmptyNextCtaZh ?? '無近戰特化單位（通常跳過）→ 進入近戰階段'
        : '衝鋒完成 → 進入近戰階段';
    }
    if (isDualFightHandoff && oppSlot && isSinglePhone) {
      return `結束${side.mine}回合，交棒給${side.opponent} →`;
    }
    return `結束${side.mine}回合 → 換${side.opponent}回合`;
  })();

  const renderUndoButton = (visibility: string) => (
    <button
      type="button"
      data-testid="hud-undo"
      aria-label="復原上一步"
      title="復原：取消剛才的操作（最多 10 步）"
      disabled={battleUndoStack.length === 0}
      onClick={undoLastAction}
      className={`${visibility} min-w-[44px] min-h-[44px] px-2 sm:px-2.5 shrink-0 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] items-center justify-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
      <span>復原</span>
    </button>
  );

  const renderCheckStep = (
    key: string,
    num: number,
    text: string,
    actionNode?: React.ReactNode,
    forceDone?: boolean
  ) => {
    const done = Boolean(forceDone || checkedSteps[key]);
    return (
      <div
        key={key}
        className={`rounded-xl border px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-xs transition ${
          done
            ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]'
            : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleStep(key)}
          className="min-h-[44px] flex items-center gap-2 text-left flex-1 min-w-[180px] cursor-pointer"
        >
          {done ? (
            <CheckSquare className="w-4 h-4 text-[var(--status-ok-text)] shrink-0" />
          ) : (
            <Square className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          )}
          <span className="w-5 h-5 rounded-full bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-mono-hud font-black text-[11px] flex items-center justify-center shrink-0">
            {num}
          </span>
          <span className={`font-bold leading-snug ${done ? 'line-through opacity-75' : ''}`}>
            {text}
          </span>
        </button>
        {actionNode && <div className="max-w-full min-w-0">{actionNode}</div>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Sample Battle Notice Banner (when viewing a demo/coach battle) */}
      {battle.isSample && (
        <div className="rounded-xl border border-amber-400/60 bg-amber-500/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black text-[11px] font-black">
              [範例]
            </span>
            <span>目前為教學／示範對戰進度，非正式對局紀錄。</span>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs hover:brightness-110 cursor-pointer"
          >
            清空範例並開始全新對戰
          </button>
        </div>
      )}

      {/* Top Data-Slate Command Dashboard: Round / Turn / Hero VP+CP / Tiered Actions / 5-Phase Stepper */}
      <section
        data-testid="battle-hud-top-dashboard"
        className={`tac-card dataslate-stripe transition-colors ${
          isOpponentTurn
            ? 'border border-red-500/70 bg-red-500/[0.03]'
            : 'border border-[var(--border-strong)]'
        }`}
      >
        {/* High-Contrast Top Accent Bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full rounded-t-2xl overflow-hidden"
          style={{
            backgroundImage: isOpponentTurn
              ? 'linear-gradient(90deg, #DC2626, #38BDF8, #DC2626)'
              : 'linear-gradient(90deg, var(--faction-primary), var(--faction-secondary), var(--faction-primary))',
          }}
        />

        <div className="p-2.5 sm:p-3.5 space-y-2 sm:space-y-3">
          {/* Lightweight Single-Device Dual-Perspective Switcher (when both rosters loaded) */}
          {battle.players && !isSinglePhone && (
            <OwnPhoneModeRow
              factionNameZh={battle.players[battle.viewingPlayer ?? 'A'].factionNameZh}
              onSwitchToSinglePhone={() => setDualViewMode('single-phone')}
            />
          )}
          {battle.players && isSinglePhone && (
            <div className="flex items-center justify-between gap-1.5 pb-1.5 sm:pb-2 border-b border-[var(--border-main)] text-xs">
              <div className="flex items-center gap-1 text-[var(--text-muted)] font-bold shrink-0">
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--faction-text)] shrink-0" />
                <span className="sm:hidden text-[11px]">雙人</span>
                <span className="hidden sm:inline">單機雙人視角：</span>
              </div>
              <div className="inline-flex rounded-lg sm:rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] p-0.5 min-w-0">
                {(['A', 'B'] as const).map((slotId) => {
                  const slot = battle.players![slotId];
                  const active = (battle.viewingPlayer ?? 'A') === slotId;
                  return (
                    <button
                      key={slotId}
                      type="button"
                      data-testid={`dual-view-player-${slotId}`}
                      onClick={() => {
                        if (!active) {
                          switchViewingPlayer(slotId);
                          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                          notify(
                            `已切換為【玩家 ${slotId} · ${slot.factionNameZh}】視角（HUD 與軍團規則已同步切換）`,
                            'info'
                          );
                        }
                      }}
                      className={`min-h-[44px] sm:min-h-[36px] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-xs font-black transition cursor-pointer truncate max-w-[130px] sm:max-w-none ${
                        active
                          ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <span className="sm:hidden">{slotId}·{slot.factionNameZh}</span>
                      <span className="hidden sm:inline">玩家 {slotId}（{slot.factionNameZh}）</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 1: Chamfered Round Hero + Turn Switcher */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <div
                className="dataslate-chamfer px-2.5 sm:px-3 py-1 sm:py-1.5 inline-flex items-baseline gap-0.5 sm:gap-1 font-display shrink-0"
                style={{
                  backgroundColor: isOpponentTurn ? '#DC2626' : 'var(--faction-primary)',
                  color: isOpponentTurn ? '#FFFFFF' : 'var(--faction-on-primary)',
                }}
              >
                <span className="text-[11px] sm:text-[11px] font-bold tracking-wider opacity-85">R</span>
                <span className="text-lg sm:text-2xl font-bold leading-none">{battle.round}</span>
                <span className="text-[11px] sm:text-xs font-semibold opacity-80">/5</span>
              </div>

              {battle.isSample && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 font-mono-hud font-black text-[11px] sm:text-[11px] shrink-0">
                  [範例]
                </span>
              )}

              {battle.players && oppSlot ? (
                <button
                  type="button"
                  data-testid="dual-quick-handoff-btn"
                  onClick={handleEndTurn}
                  title={isSinglePhone ? '結束整個回合並把手機交給另一位玩家' : '結束整個回合，輪到另一位玩家'}
                  className={`min-h-[44px] px-2.5 sm:px-3 py-1 rounded-xl border font-black text-xs inline-flex items-center gap-1 transition cursor-pointer truncate max-w-[235px] sm:max-w-none ${
                    isOpponentTurn
                      ? 'border-red-500/80 bg-red-500/18 text-red-300'
                      : 'border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {isOpponentTurn ? '對手回合' : '我方回合'} · {isSinglePhone ? '交棒' : '結束'}
                  </span>
                </button>
              ) : isOpponentTurn ? (
                <button
                  type="button"
                  onClick={handleQuickSwitchToMyTurn}
                  title="點擊一鍵切回我方回合（指揮階段）"
                  className="min-h-[44px] px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-red-500/80 bg-red-500/18 hover:bg-red-600 hover:text-white text-red-300 font-black text-[11px] sm:text-xs inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <span>對手回合 · 防禦</span>
                  <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-black/25 text-[11px] font-bold">
                    切回我方 →
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleQuickSwitchToOpponentTurn}
                  title="點擊一鍵切至對手回合（防禦反應模式）"
                  className="min-h-[44px] px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl border border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)] hover:brightness-110 font-black text-[11px] sm:text-xs inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer"
                >
                  <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 fill-current" />
                  <span>我方回合 · 進攻</span>
                  <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-black/20 text-[11px] font-bold">
                    切至對手 →
                  </span>
                </button>
              )}
            </div>

            {renderUndoButton('inline-flex sm:hidden')}
            {/* Desktop Primary Quick Shortcuts */}
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="switch-hud-guided"
                onClick={() => setHudViewMode('guided')}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--faction-primary)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Compass className="w-3.5 h-3.5 shrink-0 text-[var(--faction-text)]" />
                單步引導
              </button>
              <button
                type="button"
                onClick={() => setOppDrawerOpen(true)}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] hover:brightness-110 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                對手活卡
                {oppLiveUnits.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-black/25 font-display text-[11px] leading-none">
                    {oppSurvivingCount}/{oppLiveUnits.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setMissionModalOpen(true)}
                className="min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)] hover:brightness-110 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition"
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                任務與地圖 {battle.missionSetup?.layout}
              </button>
            </div>
          </div>

          {/* Which kind of points the + / - buttons below change: primary and secondary have separate limits */}
          <div className="flex items-center gap-1.5" role="group" aria-label="加減分要算在哪一種任務">
            <span className="text-[11px] font-bold text-[var(--text-muted)] shrink-0">加到</span>
            {(['primary', 'secondary'] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={quickVpKind === k}
                data-testid={`quick-vp-${k}`}
                onClick={() => setQuickVpKind(k)}
                className={`flex-1 min-h-[44px] rounded-lg border text-xs font-black cursor-pointer ${
                  quickVpKind === k
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                    : 'border-[var(--border-main)] text-[var(--text-muted)]'
                }`}
              >
                {k === 'primary' ? '主要任務' : '次要任務'}
              </button>
            ))}
            <button
              type="button"
              data-testid="classic-edit-score"
              onClick={() => setScoreEditOpen(true)}
              className="min-h-[44px] px-2.5 rounded-lg border border-[var(--border-strong)] text-xs font-bold cursor-pointer shrink-0"
            >
              改各輪
            </button>
          </div>

          {/* Row 2: Hero VP & CP Scoreboard Grid (compact 2-col on mobile to save vertical space!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2">
            {/* Mine Dashboard Tile */}
            <div className="rounded-xl border border-[var(--border-main)] border-l-[3px] border-l-[var(--faction-primary)] bg-[var(--bg-inset)] px-2 sm:px-4 py-1 sm:py-2 flex flex-wrap items-center justify-between sm:justify-center gap-1 sm:gap-6">
              <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-2 shrink-0">
                <div className="flex items-baseline gap-0.5 sm:flex-col sm:leading-none shrink-0">
                  <span className="text-[11px] sm:text-[11px] font-bold text-[var(--text-muted)]">我</span>
                  <span className="text-[11px] sm:text-[11px] font-display font-bold text-[var(--faction-text)]">VP</span>
                </div>
                <div className="flex items-center gap-0.5 sm:gap-1">
                  <button
                    type="button"
                    aria-label="我方 VP 減 1"
                    onClick={() => adjustQuickVp('mine', -1)}
                    className="w-[40px] h-[44px] sm:w-[36px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center hover:border-[var(--faction-primary)] cursor-pointer transition active:scale-95"
                  >
                    <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <span className="min-w-[1.6rem] sm:min-w-[2.4rem] flex flex-col items-center">
                    <span className="text-center font-display text-lg sm:text-[26px] font-bold leading-none text-[var(--faction-text)] tabular-nums">
                    {totals.myTotal}
                  </span>
                    <span className="text-[11px] leading-tight text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                      主{totals.myPrimary} 次{totals.mySecondary}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="我方 VP 加 1"
                    onClick={() => adjustQuickVp('mine', 1)}
                    className="w-[40px] h-[44px] sm:w-[36px] rounded-lg border border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)] flex items-center justify-center hover:brightness-110 cursor-pointer transition active:scale-95"
                  >
                    <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="我方 VP 加 5"
                    onClick={() => adjustQuickVp('mine', 5)}
                    className="w-[40px] h-[44px] rounded-lg border border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)] font-display font-bold text-xs cursor-pointer hover:brightness-110 transition active:scale-95"
                  >
                    +5
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 pl-1.5 sm:pl-5 border-l border-[var(--border-main)] shrink-0">
                <span className="text-[11px] sm:text-[11px] font-display font-bold text-[var(--accent-cyan)]">CP</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="我方 CP 減 1"
                    disabled={battle.myCp <= 0}
                    onClick={() => guardTouch(() => adjustCp('mine', -1, 'HUD 手動 -1 CP'))}
                    className="w-[36px] h-[44px] sm:w-[32px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-center disabled:opacity-30 cursor-pointer transition active:scale-95"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="min-w-[1.25rem] sm:min-w-[1.5rem] text-center font-display text-base sm:text-lg font-bold leading-none text-[var(--text-main)] tabular-nums">
                    {battle.myCp}
                  </span>
                  <button
                    type="button"
                    aria-label="我方 CP 加 1"
                    onClick={() => guardTouch(() => adjustCp('mine', 1, 'HUD 手動 +1 CP'))}
                    className="w-[36px] h-[44px] sm:w-[32px] rounded-lg border border-[var(--accent-cyan)]/50 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] flex items-center justify-center cursor-pointer transition active:scale-95"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Opponent Dashboard Tile */}
            <div className="rounded-xl border border-[var(--border-main)] border-l-[3px] border-l-red-500 bg-[var(--bg-inset)] px-2 sm:px-4 py-1 sm:py-2 flex flex-wrap items-center justify-between sm:justify-center gap-1 sm:gap-6">
              <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-2 shrink-0">
                <div className="flex items-baseline gap-0.5 sm:flex-col sm:leading-none shrink-0">
                  <span className="text-[11px] sm:text-[11px] font-bold text-[var(--text-muted)]">敵</span>
                  <span className="text-[11px] sm:text-[11px] font-display font-bold text-red-400">VP</span>
                </div>
                <div className="flex items-center gap-0.5 sm:gap-1">
                  <button
                    type="button"
                    aria-label="對手 VP 減 1"
                    onClick={() => adjustQuickVp('opponent', -1)}
                    className="w-[40px] h-[44px] sm:w-[36px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] flex items-center justify-center hover:border-red-500/70 cursor-pointer transition active:scale-95"
                  >
                    <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <span className="min-w-[1.6rem] sm:min-w-[2.4rem] flex flex-col items-center">
                    <span className="text-center font-display text-lg sm:text-[26px] font-bold leading-none text-[var(--text-main)] tabular-nums">
                    {totals.oppTotal}
                  </span>
                    <span className="text-[11px] leading-tight text-[var(--text-muted)] tabular-nums whitespace-nowrap">
                      主{totals.oppPrimary} 次{totals.oppSecondary}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="對手 VP 加 1"
                    onClick={() => adjustQuickVp('opponent', 1)}
                    className="w-[40px] h-[44px] sm:w-[36px] rounded-lg border border-red-400/50 bg-red-500/12 text-red-400 flex items-center justify-center hover:brightness-110 cursor-pointer transition active:scale-95"
                  >
                    <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="對手 VP 加 5"
                    onClick={() => adjustQuickVp('opponent', 5)}
                    className="w-[40px] h-[44px] rounded-lg border border-red-400/55 bg-red-500/12 text-red-400 font-display font-bold text-xs cursor-pointer hover:brightness-110 transition active:scale-95"
                  >
                    +5
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 pl-1.5 sm:pl-5 border-l border-[var(--border-main)] shrink-0">
                <span className="text-[11px] sm:text-[11px] font-display font-bold text-red-400">CP</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="對手 CP 減 1"
                    disabled={battle.oppCp <= 0}
                    onClick={() => guardTouch(() => adjustCp('opponent', -1, 'HUD 手動對手 -1 CP'))}
                    className="w-[36px] h-[44px] sm:w-[32px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-center disabled:opacity-30 cursor-pointer transition active:scale-95"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="min-w-[1.25rem] sm:min-w-[1.5rem] text-center font-display text-base sm:text-lg font-bold leading-none text-[var(--text-main)] tabular-nums">
                    {battle.oppCp}
                  </span>
                  <button
                    type="button"
                    aria-label="對手 CP 加 1"
                    onClick={() => guardTouch(() => adjustCp('opponent', 1, 'HUD 手動對手 +1 CP'))}
                    className="w-[36px] h-[44px] sm:w-[32px] rounded-lg border border-red-400/50 bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer transition active:scale-95"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Compact Mobile Shortcut Row + Collapsible Secondary Controls */}
          <div className="space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setOppDrawerOpen(true)}
                  className="sm:hidden min-h-[44px] px-2 py-1 rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-black text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Eye className="w-3 h-3 shrink-0" />
                  <span>對手</span>
                  {oppLiveUnits.length > 0 && (
                    <span className="font-display text-[11px] leading-none">
                      {oppSurvivingCount}/{oppLiveUnits.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMissionModalOpen(true)}
                  className="sm:hidden min-h-[44px] px-2 py-1 rounded-lg border border-[var(--faction-border)] bg-[var(--faction-soft)] text-[var(--faction-text)] font-black text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <MapIcon className="w-3 h-3 shrink-0" />
                  <span>地圖 {battle.missionSetup?.layout}</span>
                </button>
                <button
                  type="button"
                  data-testid="toggle-scoreboard-btn"
                  onClick={() => setScoreboardOpen((v) => !v)}
                  aria-expanded={scoreboardOpen}
                  className={`min-h-[44px] px-2 sm:px-2.5 py-1 rounded-lg sm:rounded-xl border font-bold text-[11px] sm:text-xs inline-flex items-center gap-1 sm:gap-1.5 transition cursor-pointer shrink-0 ${
                    scoreboardOpen
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'border-[var(--border-main)] bg-transparent text-[var(--text-main)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-inset)]'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">{scoreboardOpen ? '收計分' : '完整計分板'}</span>
                  <span className="hidden sm:inline">{scoreboardOpen ? '收合完整計分板' : '完整計分板'}</span>
                  {scoreboardOpen ? (
                    <ChevronUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
              {renderUndoButton('hidden sm:inline-flex')}
              {/* Mobile collapsible toggle for secondary actions */}
              <button
                type="button"
                data-testid="mobile-hud-tools-toggle"
                aria-expanded={mobileHudToolsOpen}
                onClick={() => setMobileHudToolsOpen((v) => !v)}
                className={`sm:hidden min-h-[44px] px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                  mobileHudToolsOpen
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <Settings className="w-3 h-3 shrink-0" />
                <span>操作</span>
                {mobileHudToolsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              {/* Desktop Safe Utility Controls */}
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTouchLocked(!touchLocked)}
                  aria-label={touchLocked ? '解除防誤觸鎖定' : '開啟防誤觸鎖定'}
                  className={`min-h-[44px] px-2.5 py-1 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                    touchLocked
                      ? 'bg-red-500/20 border border-red-500/50 text-red-400'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-inset)]'
                  }`}
                >
                  {touchLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{touchLocked ? '已鎖定' : '防誤觸'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setConfirmEndOpen(true)}
                  className="min-h-[44px] px-2.5 py-1 rounded-xl border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] hover:brightness-110 text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>結算戰報</span>
                </button>

                <div ref={battleMoreRef} className="relative">
                  <button
                    type="button"
                    data-testid="battle-more-actions"
                    aria-expanded={battleMoreOpen}
                    aria-haspopup="menu"
                    aria-label="更多對戰操作"
                    onClick={() => setBattleMoreOpen((v) => !v)}
                    className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                      battleMoreOpen
                        ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                        : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <Settings className="w-3.5 h-3.5 shrink-0" />
                    <span>更多</span>
                  </button>

                  {battleMoreOpen && (
                    <div
                      role="menu"
                      aria-label="次要與高風險對戰操作"
                      className="absolute right-0 mt-1.5 w-52 gd-plate rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl p-1.5 space-y-1 z-50"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        data-testid="battle-menu-rematch"
                        onClick={() => {
                          setBattleMoreOpen(false);
                          setRematchOpen('menu');
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl text-left text-xs font-bold text-[var(--text-main)] hover:bg-[var(--bg-surface-2)] inline-flex items-center gap-2 cursor-pointer transition"
                      >
                        <Swords className="w-3.5 h-3.5 shrink-0" />
                        <span>原軍表再戰一局</span>
                      </button>

                      <div className="border-t border-[var(--border-main)] pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          data-testid="battle-menu-reset"
                          onClick={() => {
                            setBattleMoreOpen(false);
                            setConfirmResetOpen(true);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-bold text-red-400 hover:bg-red-500/10 inline-flex items-center gap-2 cursor-pointer transition"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>{battle.isSample ? '清空範例並重開' : '全新對戰（重置）'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              </div>
            </div>

            {/* Expandable Mobile Secondary Actions Drawer */}
            {mobileHudToolsOpen && (
              <div className="sm:hidden flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-[var(--border-main)]">
                <button
                  type="button"
                  data-testid="switch-hud-guided-mobile"
                  onClick={() => {
                    setMobileHudToolsOpen(false);
                    setHudViewMode('guided');
                  }}
                  className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--faction-primary)]/60 bg-[var(--faction-soft)] text-[var(--faction-text)] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5 shrink-0" />
                  <span>單步引導</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTouchLocked(!touchLocked)}
                  className={`min-h-[44px] px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1 cursor-pointer ${
                    touchLocked
                      ? 'bg-red-500/20 border-red-500/50 text-red-400'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                  }`}
                >
                  {touchLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  <span>{touchLocked ? '已鎖定' : '防誤觸'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileHudToolsOpen(false);
                    setConfirmEndOpen(true);
                  }}
                  className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span>結算戰報</span>
                </button>
                <button
                  type="button"
                  data-testid="battle-rematch-mobile"
                  onClick={() => {
                    setMobileHudToolsOpen(false);
                    setRematchOpen('menu');
                  }}
                  className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Swords className="w-3.5 h-3.5" />
                  <span>原軍表再戰一局</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileHudToolsOpen(false);
                    setConfirmResetOpen(true);
                  }}
                  className="min-h-[44px] px-2.5 py-1 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>全新對戰</span>
                </button>
              </div>
            )}
          </div>

          {/* Row 4: Clean Single-Track 5-Phase Tactical Stepper (Only active phase is solid) */}
          {(() => {
            const currentPhaseIdx = PHASE_ORDER.indexOf(battle.phase);
            return (
              <div
                className="flex items-stretch gap-0.5 sm:gap-1 rounded-xl bg-[var(--bg-inset)] p-0.5 sm:p-1 border border-[var(--border-main)]"
                role="tablist"
                aria-label="五階段回合進度條"
              >
                {PHASE_ORDER.map((pid, idx) => {
                  const p = CORE_RULES.phases.find((x) => x.id === pid)!;
                  const active = battle.phase === pid;
                  const completed = idx < currentPhaseIdx;
                  return (
                    <React.Fragment key={pid}>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => guardTouch(() => setPhaseDirect(pid))}
                        className={`relative flex-1 min-w-0 min-h-[44px] sm:min-h-[44px] py-1 sm:py-1.5 px-0.5 sm:px-1 rounded-lg text-center transition cursor-pointer flex flex-col items-center justify-center ${
                          active
                            ? isOpponentTurn
                              ? 'bg-red-600 text-white font-black shadow-sm'
                              : 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black shadow-sm'
                            : completed
                              ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] font-bold'
                              : 'bg-transparent text-[var(--text-muted)] font-semibold hover:bg-[var(--bg-surface)]/80 hover:text-[var(--text-main)]'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-0.5 text-[11px] sm:text-[11px] font-display font-bold leading-none">
                          {completed ? (
                            <Check className="w-3 h-3 stroke-[3]" />
                          ) : (
                            <span>0{idx + 1}</span>
                          )}
                        </div>
                        <div className="text-[11px] sm:text-xs leading-tight mt-0.5 truncate max-w-full">
                          <span className="sm:hidden">{p.nameZh.replace('階段', '')}</span>
                          <span className="hidden sm:inline">{p.nameZh}</span>
                        </div>
                      </button>
                      {idx < PHASE_ORDER.length - 1 && (
                        <ChevronRight
                          aria-hidden="true"
                          className="hidden sm:block w-3 h-3 self-center shrink-0 text-[var(--text-muted)]/50"
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })()}

          <ReactionLine battle={battle} />
          {/* 對手移動階段：對手的預備隊進場，或我方用「快速介入」提早進場 */}
          {isOpponentTurn && battle.phase === 'movement' && battle.round >= 2 && (
            <>
              <ReservesList
                owner={side.opponent}
                round={battle.round}
                units={oppLiveUnits}
                onArrive={(id) => guardTouch(() => updateOpponentUnit(id, { deploymentStatus: 'board' }))}
              />
              <ReservesList
                owner={side.mine}
                round={battle.round}
                units={battle.liveUnits}
                onArrive={(id) => guardTouch(() => updateLiveUnit(id, { deploymentStatus: 'board' }))}
                askRapidIngress="mine"
              />
            </>
          )}
          {isOpponentTurn && battle.phase === 'command' && (
            <BattleShockList
              owner={side.opponent}
              units={oppLiveUnits}
              onSet={(id, isBattleShocked) => guardTouch(() => updateOpponentUnit(id, { isBattleShocked }))}
            />
          )}
        </div>
      </section>

      {/* Collapsible Full 100-Pt Scoreboard & Secondary Objectives Panel (Default collapsed in Novice mode) */}
      {scoreboardOpen && (
        <section aria-label="完整 100 分制計分板與次要任務" className="space-y-4">
          <ScoreboardPage embedded />
        </section>
      )}

      {/* =====================================================================
          OPPONENT TURN: DEDICATED DEFENSIVE REACTION PANEL
         ===================================================================== */}
      {isOpponentTurn ? (
        <section
          aria-label="對手回合防禦反應面板"
          className="tac-card border-2 border-red-500/80 ring-1 ring-sky-500/30 p-4 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/35 pb-3">
            <div>
              <div className="text-xs font-mono-hud font-bold text-sky-300">
                對手回合 · 防禦反應模式（{phaseDef.nameZh}）
              </div>
              <h2 className="text-base sm:text-lg font-black mt-0.5">
                專注幫我方扣血、發動反制計謀與確認減傷能力
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {battle.phase === 'command' && (
                <div className="flex flex-col items-start gap-1.5">
                  <button
                    type="button"
                    data-testid="claim-command-cp-opp-btn"
                    disabled={cpClaimed}
                    onClick={() => handleClaimCommandCp('opp-cp')}
                    className={`touch-btn min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 transition ${
                      cpClaimed
                        ? 'border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-70 cursor-not-allowed'
                        : includeWarlordBonusNow
                          ? 'bg-[var(--accent-cyan)] text-[var(--bg-page)] cursor-pointer hover:brightness-110 ring-1 ring-[var(--accent-gold)]/70'
                          : 'bg-[var(--accent-cyan)] text-[var(--bg-page)] cursor-pointer hover:brightness-110'
                    }`}
                  >
                    {includeWarlordBonusNow && !cpClaimed && (
                      <Crown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {cpClaimed
                        ? '已領取指揮點 ✓'
                        : includeWarlordBonusNow
                          ? `領取指揮點（我方 +2 CP · 對手 +${oppCpGain}）`
                          : `領取指揮點（我方 +1 CP · 對手 +${oppCpGain}）`}
                    </span>
                  </button>
                  {warlordLiveUnit && (
                    includeWarlordBonusNow && warlordCpAbility ? (
                      <span
                        data-testid="warlord-cp-guard-opp"
                        className="text-[11px] font-bold text-[var(--accent-gold)] inline-flex items-center gap-1 leading-snug"
                      >
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>
                          來源：核心 +1 ＋ 戰帥「{warlordLiveUnit.nameZh} · {warlordCpAbility.nameZh}」+1（每戰輪限 1 次）
                        </span>
                      </span>
                    ) : canClaimWarlordBonusCp && warlordBonusClaimedThisRound && warlordCpAbility ? (
                      <span
                        data-testid="warlord-cp-guard-opp"
                        className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 leading-snug"
                      >
                        <Crown className="w-3 h-3 shrink-0 opacity-70" />
                        <span>
                          來源：核心 +1（戰帥「{warlordLiveUnit.nameZh} · {warlordCpAbility.nameZh}」本戰輪 +1 CP 已領 ✓）
                        </span>
                      </span>
                    ) : isWarlordDestroyed && warlordCpAbility ? (
                      <span
                        data-testid="warlord-cp-guard-opp"
                        className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 leading-snug"
                      >
                        <Crown className="w-3 h-3 shrink-0 opacity-60" />
                        <span>
                          戰帥已陣亡，不獲得 {warlordCpAbility.nameZh} +1 CP（v1.7）
                        </span>
                      </span>
                    ) : (
                      <span
                        data-testid="warlord-cp-ineligible-opp"
                        className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 leading-snug"
                      >
                        <Crown className="w-3 h-3 shrink-0 opacity-60" />
                        <span>戰帥（{warlordLiveUnit.nameZh}）不具戰略指揮官能力，無額外 +1 CP</span>
                      </span>
                    )
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={handleQuickSwitchToMyTurn}
                className="touch-btn px-3.5 py-2 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] font-black text-xs inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
              >
                <span>一鍵切回我方回合</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 1. Defensive & Damage Reduction Reminders */}
          <div className="rounded-xl border border-orange-500/35 bg-orange-500/10 p-3 space-y-1.5 text-xs">
            <div className="font-black text-orange-400 flex items-center gap-1.5">
              <Shield className="w-4 h-4 shrink-0" /> 我方防禦與減傷提醒
            </div>
            <ul className="space-y-1 text-[var(--text-main)]">
              <li>• <b>11 版掩體增益</b>：躲在地形內時，敵方遠程命中技巧 <b>BS 惡化 1</b>（不是加護甲）。</li>
              <li>• <b>15&quot; 隱藏偵測</b>：步兵待在地形且未開火時，敵軍須拉近至 15&quot; 內才能看見。</li>
              {activeDefenseReminders.map((rem, idx) => (
                <li key={`${rem.unitName}-${idx}`}>
                  • <b>{rem.unitName}</b>：{rem.note}
                </li>
              ))}
            </ul>
          </div>

          {/* 2. Quick Wound Stepper Rows for Surviving Friendly Units */}
          <details
            key={`wounds-${battle.round}-${battle.phase}`}
            data-testid="classic-quick-wounds"
            open={battle.phase === 'shooting' || battle.phase === 'fight'}
          >
            <summary className="min-h-[44px] py-2.5 flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="font-black text-[var(--accent-gold)]">▾ 快速幫我方單位扣血</span>
              <span className="text-[var(--text-muted)] font-mono-hud">
                存活 {activeBoardUnits.length} 隊
              </span>
            </summary>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-3">
              {activeBoardUnits.map((lu) => {
                const belowHalf = isAtOrBelowHalfStrength(lu, battle.liveUnits);
                return (
                  <div
                    key={lu.instanceId}
                    className={`py-0.5 flex items-center justify-between gap-2 text-xs border-b ${
                      belowHalf ? 'border-red-500/70' : 'border-[var(--border-main)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold leading-tight">{lu.nameZh}</div>
                      <div className="text-[11px] font-mono-hud text-[var(--text-muted)]">
                        {lu.currentModels}/{lu.maxModels} 模 · W {lu.currentModelWounds}/{lu.woundsPerModel}
                        {belowHalf && <span className="ml-1 text-red-400 font-bold">半血</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`扣除 ${lu.nameZh} 2 血`}
                        onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, -2))}
                        className="min-w-[44px] min-h-[44px] px-2 rounded-lg border border-red-500/50 bg-red-500/15 text-red-400 font-mono-hud font-black cursor-pointer"
                      >
                        -2
                      </button>
                      <button
                        type="button"
                        aria-label={`扣除 ${lu.nameZh} 1 血`}
                        onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, -1))}
                        className="min-w-[44px] min-h-[44px] px-2.5 rounded-lg border border-red-500/60 bg-red-500/20 text-red-400 font-mono-hud font-black cursor-pointer"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        aria-label={`回復 ${lu.nameZh} 1 血`}
                        onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, 1))}
                        className="min-w-[44px] min-h-[44px] px-2 rounded-lg border border-[var(--border-main)] text-[var(--text-muted)] font-mono-hud font-bold cursor-pointer"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </details>

          {/* 3. Counter-Play Reaction Stratagems */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-black text-orange-400 inline-flex items-center gap-1.5">
                <Flame className="w-4 h-4" /> 反應計謀：現在能用 {usableStratCount} 個
              </span>
              <span className="font-mono-hud text-[var(--text-muted)]">
                我方可用 {battle.myCp} CP
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {stratOptions.map(({ strat: st, blockedZh }) => (
                <div
                  key={st.id}
                  className="tac-inset p-2 pl-3 flex items-center gap-2 text-xs border-orange-500/35"
                >
                  <details className="min-w-0 flex-1">
                    <summary className="min-h-[44px] py-2 font-black text-[var(--accent-gold)] cursor-pointer">
                      {st.nameZh ?? st.nameEn}
                      {blockedZh && (
                        <span className="block font-normal text-[var(--status-warn-text)]">{blockedZh}</span>
                      )}
                    </summary>
                    <div className="pb-2 space-y-1 leading-snug text-[var(--text-muted)]">
                      <p><b>何時：</b>{st.whenZh ?? st.whenEn}</p>
                      <p><b>對誰：</b>{st.targetZh ?? st.targetEn}</p>
                      <p><b>效果：</b>{st.effectZh ?? st.effectEn}</p>
                    </div>
                  </details>
                  <button
                    type="button"
                    disabled={Boolean(blockedZh)}
                    onClick={() =>
                      guardTouch(() => {
                        const res = castStratagem(st, selectedStratTargetId || undefined);
                        if (!res.ok) notify(res.error ?? '發動失敗');
                        else notify(`已發動反應計謀「${st.nameZh ?? st.nameEn}」(-${st.cp} CP)`);
                      })
                    }
                    className="shrink-0 self-start min-h-[44px] px-3 rounded-lg border border-orange-500/60 bg-orange-500/15 text-orange-400 font-black text-xs disabled:opacity-40 cursor-pointer"
                  >
                    發動 {st.cp} CP
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : (
        /* ===================================================================
           MY TURN: UNIFIED 1-2-3 PLAIN CHECKLIST + UNIT CHIPS PER PHASE
           =================================================================== */
        <section className="tac-card tac-card-accent p-4 space-y-3.5">
          {/* COMMAND PHASE */}
          {battle.phase === 'command' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[var(--accent-gold)]">
                  指揮階段待辦清單
                </h2>
                <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                  {battle.secondaryMode === 'tactical' ? '步驟 1 → 3' : '步驟 1 → 2'}
                </span>
              </div>

              <div className="space-y-2">
                {renderCheckStep(
                  'cmd-cp',
                  1,
                  includeWarlordBonusNow
                    ? `領取本回合指揮點（我方 +2 CP / 對手 +${oppCpGain} CP）`
                    : `領取本回合指揮點（我方 +1 CP / 對手 +${oppCpGain} CP）`,
                  <div className="flex flex-col items-start gap-1.5 w-full">
                    <button
                      type="button"
                      data-testid="claim-command-cp-btn"
                      disabled={cpClaimed}
                      onClick={() => handleClaimCommandCp('cmd-cp')}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl font-black text-xs inline-flex items-center gap-1.5 transition ${
                        cpClaimed
                          ? 'border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-70 cursor-not-allowed'
                          : includeWarlordBonusNow
                            ? 'bg-[var(--accent-cyan)] text-[var(--bg-page)] cursor-pointer hover:brightness-110 ring-1 ring-[var(--accent-gold)]/70'
                            : 'bg-[var(--accent-cyan)] text-[var(--bg-page)] cursor-pointer hover:brightness-110'
                      }`}
                    >
                      {includeWarlordBonusNow && !cpClaimed && (
                        <Crown className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        {cpClaimed
                          ? '已領取指揮點 ✓'
                          : includeWarlordBonusNow
                            ? `領取指揮點（我方 +2 CP · 對手 +${oppCpGain}）`
                            : `領取指揮點（我方 +1 CP · 對手 +${oppCpGain}）`}
                      </span>
                    </button>
                    {warlordLiveUnit && (
                      includeWarlordBonusNow && warlordCpAbility ? (
                        <span
                          data-testid="warlord-cp-guard"
                          className="text-[11px] font-bold text-[var(--accent-gold)] inline-flex items-center gap-1 text-left leading-snug max-w-full"
                        >
                          <Crown className="w-3 h-3 shrink-0" />
                          <span>
                            來源：核心 +1 ＋ 戰帥「{warlordLiveUnit.nameZh} · {warlordCpAbility.nameZh}」+1（每戰輪限 1 次）
                          </span>
                        </span>
                      ) : canClaimWarlordBonusCp && warlordBonusClaimedThisRound && warlordCpAbility ? (
                        <span
                          data-testid="warlord-cp-guard"
                          className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 text-left leading-snug max-w-full"
                        >
                          <Crown className="w-3 h-3 shrink-0 opacity-70" />
                          <span>
                            來源：核心 +1（戰帥「{warlordLiveUnit.nameZh} · {warlordCpAbility.nameZh}」本戰輪 +1 CP 已領 ✓）
                          </span>
                        </span>
                      ) : isWarlordDestroyed && warlordCpAbility ? (
                        <span
                          data-testid="warlord-cp-guard"
                          className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 text-left leading-snug max-w-full"
                        >
                          <Crown className="w-3 h-3 shrink-0 opacity-60" />
                          <span>
                            戰帥已陣亡，不獲得 {warlordCpAbility.nameZh} +1 CP（v1.7）
                          </span>
                        </span>
                      ) : (
                        <span
                          data-testid="warlord-cp-ineligible"
                          className="text-[11px] font-bold text-[var(--text-muted)] inline-flex items-center gap-1 text-left leading-snug max-w-full"
                        >
                          <Crown className="w-3 h-3 shrink-0 opacity-60" />
                          <span>戰帥（{warlordLiveUnit.nameZh}）不具戰略指揮官能力，無額外 +1 CP</span>
                        </span>
                      )
                    )}
                  </div>
                )}

                {renderCheckStep(
                  'cmd-shock',
                  2,
                  belowHalfUnits.length > 0
                    ? `執行戰鬥震懾測試（共 ${belowHalfUnits.length} 隊剩一半以下，點擊標記震懾）`
                    : '戰鬥震懾測試（目前沒有剩一半以下的單位）',
                  belowHalfUnits.length === 0 ? (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-xs font-black">
                      本回合免測 ✓
                    </span>
                  ) : undefined
                )}

                {battle.secondaryMode === 'tactical' &&
                  renderCheckStep(
                    'cmd-tactical-draw',
                    3,
                    '抽 2 張戰術次要任務卡（11 版每回合抽 2 張，還沒得分的可保留）',
                    <button
                      type="button"
                      onClick={() =>
                        guardTouch(() => {
                          setScoreboardOpen(true);
                          setCheckedSteps((p) => ({ ...p, 'cmd-tactical-draw': true }));
                          notify('已展開上方計分板，可於次要任務區抽卡／計分', 'info');
                        })
                      }
                      className="min-h-[44px] px-2.5 py-1 rounded-lg border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-bold text-xs cursor-pointer hover:brightness-110"
                    >
                      {checkedSteps['cmd-tactical-draw'] ? '已展開抽牌 ✓' : '展開計分／抽牌'}
                    </button>
                  )}
              </div>

              <BattleShockList
                owner={side.mine}
                units={battle.liveUnits}
                onSet={(id, isBattleShocked) => guardTouch(() => updateLiveUnit(id, { isBattleShocked }))}
              />
            </div>
          )}

          {/* MOVEMENT PHASE */}
          {battle.phase === 'movement' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-[var(--accent-gold)]">
                  移動階段待辦清單
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-mono-hud font-bold">
                  已移動 {movedDoneCount} / {activeBoardUnits.length} 隊
                </span>
              </div>
              <ClassicPhaseBasics phase="movement" />

              <div className="space-y-2">
                {renderCheckStep(
                  'mov-main',
                  1,
                  '移動／突進部隊搶佔掩體或據點（載具內步兵可一鍵下車）'
                )}
                {renderCheckStep(
                  'mov-chips',
                  2,
                  '點擊下方單位膠囊快速標記「已移動」（任務動作 Action 請於射擊階段宣告）'
                )}
              </div>

              {/* 1-Tap Disembark Buttons for Embarked Units */}
              {embarkedUnits.length > 0 && (
                <div className="rounded-xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-3 space-y-2">
                  <div className="text-xs font-black text-[var(--status-info-text)] flex items-center gap-1.5">
                    <Truck className="w-4 h-4" /> 運輸載具一鍵下車
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {embarkedUnits.map((inf) => {
                      const tr = battle.liveUnits.find((u) => u.instanceId === inf.embarkedInInstanceId);
                      return (
                        <button
                          key={inf.instanceId}
                          type="button"
                          onClick={() =>
                            guardTouch(() => {
                              disembarkUnit(inf.instanceId);
                              notify(`「${inf.nameZh}」已從「${tr?.nameZh ?? '載具'}」下車`);
                            })
                          }
                          className="touch-btn px-3 py-1.5 rounded-xl bg-[var(--accent-cyan)] text-[var(--bg-page)] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          {tr?.nameZh ?? '載具'} → {inf.nameZh} 下車
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Reserves Landing (R2+) */}
              {battle.round >= 2 && unitsInReserves.length > 0 && (
                <div
                  className={`rounded-xl border p-3 space-y-2 ${
                    battle.round >= 3
                      ? 'border-red-500 bg-red-500/12 text-red-400'
                      : 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-black">
                    <Rocket className="w-4 h-4" />
                    {battle.round >= 3
                      ? `第 3 輪最後期限！尚有 ${unitsInReserves.length} 隊預備隊須進場`
                      : `增援降落（尚有 ${unitsInReserves.length} 隊在預備隊 / 深打）`}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {unitsInReserves.map((ru) => (
                      <button
                        key={ru.instanceId}
                        type="button"
                        onClick={() =>
                          guardTouch(() => {
                            updateLiveUnit(ru.instanceId, { deploymentStatus: 'board' });
                            notify(`「${ru.nameZh}」已降落進場`);
                          })
                        }
                        className="touch-btn px-3 py-1.5 rounded-xl border border-current bg-black/15 text-xs font-black cursor-pointer"
                      >
                        🚀 {ru.nameZh} 降落進場
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {battle.round >= 2 && (
                <ReservesList
                  owner={side.opponent}
                  round={battle.round}
                  units={oppLiveUnits}
                  onArrive={(id) => guardTouch(() => updateOpponentUnit(id, { deploymentStatus: 'board' }))}
                  askRapidIngress="opponent"
                />
              )}

              {/* Unit Status Chips */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activeBoardUnits.map((lu) => {
                  const statusLabel = lu.hasMoved ? '已移 ✓' : '待移動';
                  return (
                    <button
                      key={lu.instanceId}
                      type="button"
                      onClick={() => cycleMovementChip(lu)}
                      className={`min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                        lu.hasMoved
                          ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                      }`}
                    >
                      <span>{lu.nameZh}</span>
                      <span className="text-[11px] font-mono-hud opacity-85">{statusLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {battle.phase === 'shooting' && getActionTasks(battle, true).length > 0 && (
            <details data-testid="classic-actions" className="mb-3 rounded-xl border border-[var(--border-main)]">
              <summary className="min-h-[44px] px-3 py-2.5 text-sm font-bold cursor-pointer">
                任務動作做了幾次？（{getActionTasks(battle, true).length} 項）
              </summary>
              <div className="px-3 pb-3">
                <ActionTally battle={battle} withSecondaries />
              </div>
            </details>
          )}

          {/* SHOOTING PHASE */}
          {battle.phase === 'shooting' && (() => {
            const spotStepDone = battle.ftgg.spottedTargets.length > 0;
            const fireStepDone =
              battle.ftgg.guidedUnitIds.length > 0 || (spotStepDone && shotDoneCount > 0);
            const isTauShooting = battle.factionId === 'tau';

            if (isTauShooting) {
              const nonFtggBoardUnits = activeBoardUnits.filter((lu) => {
                const ds = unitMap.get(lu.unitId);
                if (!ds) return false;
                const kws = ds.keywords.map((k) => k.toUpperCase());
                return (
                  ds.isFortification ||
                  kws.includes('AUXILIARY') ||
                  kws.includes('KROOT') ||
                  kws.includes('VESPID')
                );
              });

              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-[var(--accent-gold)]">
                        射擊階段（為了上上善道）
                      </h2>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        直接依下方 ① 選目標＋點標記光觀測者 → ② 點友軍檢視改後 BS 開火並勾選已射擊
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {spotStepDone && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-xs font-mono-hud font-black">
                          已標記 {battle.ftgg.spottedTargets.length} 目標
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-mono-hud font-bold">
                        已射擊 {shotDoneCount} / {activeBoardUnits.length} 隊
                      </span>
                    </div>
                  </div>

                  {nonFtggBoardUnits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--border-main)] text-xs">
                      <span className="text-[11px] font-bold text-[var(--text-muted)]">
                        盟軍／無 FTGG 射擊狀態：
                      </span>
                      {nonFtggBoardUnits.map((lu) => (
                        <button
                          key={lu.instanceId}
                          type="button"
                          onClick={() =>
                            guardTouch(() => updateLiveUnit(lu.instanceId, { hasShot: !lu.hasShot }))
                          }
                          className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                            lu.hasShot
                              ? 'opacity-60 border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                              : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                          }`}
                        >
                          {lu.hasShot && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                          <span>{lu.nameZh}</span>
                          <span className="text-[11px] font-mono-hud opacity-80">
                            {lu.hasShot ? '已射擊' : '未射擊'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-[var(--accent-gold)]">
                    射擊階段待辦清單
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-mono-hud font-bold">
                    已射擊 {shotDoneCount} / {activeBoardUnits.length} 隊
                  </span>
                </div>

                <div className="space-y-2">
                  {renderCheckStep(
                    'sht-spot',
                    1,
                    coach?.shootingChecklistStep1Zh ?? '確認軍團射擊增益並選定優先集火目標',
                    spotStepDone ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-[11px] font-mono-hud font-black">
                        已標記 {battle.ftgg.spottedTargets.length} 目標 ✓
                      </span>
                    ) : undefined,
                    spotStepDone
                  )}
                  {renderCheckStep(
                    'sht-fire',
                    2,
                    coach?.shootingChecklistStep2Zh ?? '依序結算各單位遠程射擊並點擊下方膠囊標記已射擊',
                    fireStepDone ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] text-[11px] font-mono-hud font-black">
                        已開火 {Math.max(battle.ftgg.guidedUnitIds.length, shotDoneCount)} 隊 ✓
                      </span>
                    ) : undefined,
                    fireStepDone
                  )}
                </div>

                {/* Compact Shooting Status Chips */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {activeBoardUnits.map((lu) => (
                    <button
                      key={lu.instanceId}
                      type="button"
                      onClick={() =>
                        guardTouch(() => updateLiveUnit(lu.instanceId, { hasShot: !lu.hasShot }))
                      }
                      className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        lu.hasShot
                          ? 'opacity-60 border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                      }`}
                    >
                      {lu.hasShot && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      <span>{lu.nameZh}</span>
                      <span className="text-[11px] font-mono-hud opacity-80">
                        {lu.hasShot ? '已射擊' : '未射擊'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* CHARGE PHASE (Smart Skip + Lightweight Charge Unit Chips) */}
          {battle.phase === 'charge' && (() => {
            const chargedCount = activeBoardUnits.filter((u) => u.hasCharged).length;
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-[var(--accent-gold)]">衝鋒階段</h2>
                  <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                    {chargedCount > 0
                      ? `已標記衝鋒 ${chargedCount} 隊`
                      : meleeSpecialists.length === 0
                        ? '無近戰特化單位'
                        : `${meleeSpecialists.length} 隊近戰可用`}
                  </span>
                </div>
                <ClassicPhaseBasics phase="charge" />

                {meleeSpecialists.length === 0 ? (
                  <div className="space-y-2.5">
                    <div className="tac-inset p-3 text-xs text-[var(--text-muted)] leading-relaxed">
                      {coach?.chargeEmptyNoteZh ??
                        '目前場上沒有近戰特化單位，本階段通常可直接跳過；若需衝鋒搶點或猛烈衝擊，可直接點擊下方單位標記成功衝鋒。'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowChargeRules((v) => !v)}
                      className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      {showChargeRules ? '收合衝鋒規則細節' : '仍要衝鋒？查看 11 版衝鋒細節'}
                      {showChargeRules ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    {showChargeRules && (
                      <div className="space-y-1.5">
                        {renderCheckStep('chg-1', 1, '11 版先擲 2D6 距離，再選定可進入 2" 接戰範圍之敵軍')}
                        {renderCheckStep('chg-2', 2, '載具衝鋒後可考慮發動 1 CP「猛烈衝擊」造成致命傷（擲出 1 時自己也會受傷）')}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] p-2.5 text-xs font-bold text-[var(--accent-gold)]">
                      可衝鋒近戰單位：{meleeSpecialists.map((u) => u.nameZh).join('、')}
                    </div>
                    {renderCheckStep('chg-1', 1, '先擲 2D6 決定衝鋒距離，再選定可達目標')}
                    {renderCheckStep('chg-2', 2, '衝鋒移動結束須進入敵軍接戰範圍內')}
                  </div>
                )}

                {/* Lightweight Charge Phase Unit Chips */}
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-bold text-[var(--text-muted)]">
                    點擊標記「本回合成功衝鋒」（近戰階段自動高亮為先攻 Fights First）：
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBoardUnits.map((lu) => (
                      <button
                        key={lu.instanceId}
                        type="button"
                        onClick={() =>
                          guardTouch(() => {
                            const next = !lu.hasCharged;
                            updateLiveUnit(lu.instanceId, { hasCharged: next });
                            if (next) notify(`已標記「${lu.nameZh}」本回合成功衝鋒（近戰享有先攻）`);
                          })
                        }
                        className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                          lu.hasCharged
                            ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] ring-1 ring-[var(--accent-gold)]/40'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)] hover:border-[var(--accent-gold)]/60'
                        }`}
                      >
                        <span>{lu.hasCharged ? '⚡' : ''} {lu.nameZh}</span>
                        <span className="text-[11px] font-mono-hud opacity-85">
                          {lu.hasCharged ? '成功衝鋒' : '未衝鋒'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* FIGHT PHASE (3-Step Visual Stepper Bar + Auto Fights First Highlight) */}
          {battle.phase === 'fight' && (() => {
            const chargedUnits = activeBoardUnits.filter((u) => u.hasCharged);
            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-black text-[var(--accent-gold)] flex items-center gap-1.5">
                    <Swords className="w-4 h-4" /> 近戰階段三步驟
                  </h2>
                  <span className="text-xs text-[var(--text-muted)]">點擊步驟可勾選完成</span>
                </div>
                <ClassicPhaseBasics phase="fight" />

                {/* Automatic Fights First Banner for Units Charged This Turn */}
                {chargedUnits.length > 0 && (
                  <div
                    role="region"
                    aria-label="本回合衝鋒先攻單位"
                    className="rounded-xl border-2 border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] p-3 space-y-2"
                  >
                    <div className="text-xs font-black text-[var(--accent-gold)] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 shrink-0" />
                      本回合成功衝鋒・享有先攻 (Fights First)（{chargedUnits.length} 隊）
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {chargedUnits.map((lu) => (
                        <button
                          key={lu.instanceId}
                          type="button"
                          onClick={() =>
                            guardTouch(() => updateLiveUnit(lu.instanceId, { hasCharged: false }))
                          }
                          title="點擊取消衝鋒標記"
                          className="min-h-[44px] px-3 py-1 rounded-xl border border-[var(--accent-gold)] bg-black/20 text-[var(--accent-gold)] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>⚡ {lu.nameZh}</span>
                          <span className="text-[11px] font-mono-hud px-1.5 py-0.5 rounded bg-[var(--accent-gold)] text-[var(--bg-page)]">
                            先攻 Fights First
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['fgt-1', '① 聚攏 3"', '所有接戰單位先向最近敵軍移動最多 3"'],
                      ['fgt-2', '② 交替搏鬥', '衝鋒方先打，接著雙方輪流選單位進行近戰攻擊'],
                      ['fgt-3', '③ 重整 3"', '打完後向最近敵軍或據點移動最多 3" 搶點'],
                    ] as const
                  ).map(([key, title, desc]) => {
                    const done = Boolean(checkedSteps[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleStep(key)}
                        className={`p-3 rounded-xl border text-left space-y-1 transition cursor-pointer ${
                          done
                            ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--accent-gold)]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-xs font-black">
                          <span className={done ? 'text-[var(--status-ok-text)]' : 'text-[var(--accent-gold)]'}>
                            {title}
                          </span>
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-[var(--status-ok-text)] shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug">{desc}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Who already fought: marked units move to the end and fade */}
                <div className="space-y-1.5" data-testid="classic-fought-chips">
                  <div className="text-xs font-bold text-[var(--text-muted)]">打完近戰點一下（再點取消）</div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeBoardUnits.map((lu) => (
                      <button
                        key={lu.instanceId}
                        type="button"
                        aria-pressed={Boolean(lu.hasFought)}
                        onClick={() =>
                          guardTouch(() => updateLiveUnit(lu.instanceId, { hasFought: !lu.hasFought }))
                        }
                        className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold cursor-pointer ${
                          lu.hasFought
                            ? 'opacity-60 border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-main)]'
                        }`}
                      >
                        {lu.nameZh}
                        {lu.hasFought && ' ✓ 已近戰'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs font-bold text-[var(--text-muted)]">標記先攻</div>
                {/* Lightweight Fight Phase Unit Chips */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {activeBoardUnits.map((lu) => (
                    <button
                      key={lu.instanceId}
                      type="button"
                      onClick={() =>
                        guardTouch(() => updateLiveUnit(lu.instanceId, { hasCharged: !lu.hasCharged }))
                      }
                      className={`min-h-[44px] px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer ${
                        lu.hasCharged
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                          : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      <span>{lu.hasCharged ? '⚡' : ''} {lu.nameZh}</span>
                      <span className="text-[11px] font-mono-hud">
                        {lu.hasCharged ? '先攻' : '一般搏鬥'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

        </section>
      )}

      {/* Pluggable Faction Army Rule Widget Slot (triggers automatically for registered phase/turn) */}
      <ArmyRuleWidgetSlot
        factionId={battle.factionId}
        phase={battle.phase}
        activeTurn={battle.activeTurn}
      />

      {/* Unified Primary Next Phase CTA (always anchored at bottom of active phase content) */}
      <button
        type="button"
        data-testid="next-phase-cta"
        onClick={handlePrimaryAdvance}
        className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-black text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition cursor-pointer shadow-md ${
          isOpponentTurn
            ? 'bg-red-600 text-white'
            : 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
        }`}
      >
        <Play className="w-4 h-4" />
        {nextPhaseButtonLabel}
      </button>

      {/* Secondary Collapsible Drawers (Full Unit Cards / Full Stratagems / Battle Logs) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setShowFullUnits((v) => !v)}
          className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
        >
          <span>完整部隊活卡與武器 ({topLevelUnits.length})</span>
          {showFullUnits ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setShowAllStrats((v) => !v)}
          className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
        >
          <span>本階段完整計謀庫 ({relevantStrats.length})</span>
          {showAllStrats ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setShowLogs((v) => !v)}
          className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
        >
          <span>實戰事件流 ({battle.logs.length})</span>
          {showLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible Full Details Workspace */}
      {(showFullUnits || showAllStrats || showLogs) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* LEFT COLUMN: Full Live Unit Cards */}
          {showFullUnits && (
            <div className={!showAllStrats && !showLogs ? 'lg:col-span-12 space-y-3' : 'lg:col-span-7 space-y-3'}>
              {topLevelUnits.map((lu) => {
                const ds = unitMap.get(lu.unitId);
                const ru = rosterUnitMap.get(lu.instanceId);
                const synth = ds && ru ? resolveUnitLoadout(ds, ru, battle.factionId) : null;
                const stats = ds
                  ? applyEnhancementStats(
                      {
                        m: synth?.effectiveMove ?? ds.stats.m,
                        w: lu.woundsPerModel,
                        invuln: synth?.effectiveInvuln ?? ds.stats.invuln,
                      },
                      ds.stats,
                      findEnhancement(faction, lu.enhancementId)
                    )
                  : null;
                const attachedLeaders = attachedByBodyguard.get(lu.instanceId) ?? [];
                const belowHalf = isAtOrBelowHalfStrength(lu, battle.liveUnits);
                const damaged = isDamagedVehicle(lu, ds?.stats.damagedThreshold);
                const destroyed = lu.deploymentStatus === 'destroyed';
                const cardOpen = openUnitCards[lu.instanceId] ?? false;
                const isObserver = observerIds.has(lu.instanceId);
                const isGuided = battle.ftgg.guidedUnitIds.includes(lu.instanceId);
                const canToggleGuided =
                  battle.phase === 'shooting' &&
                  !isOpponentTurn &&
                  battle.ftgg.spottedTargets.length > 0 &&
                  !isObserver &&
                  !destroyed;

                const extraDetKeywords: string[] = [];
                if (montkaOn) {
                  extraDetKeywords.push('ASSAULT');
                  if (isGuided) extraDetKeywords.push('LETHAL HITS');
                }
                if (kauyonOn) {
                  extraDetKeywords.push('SUSTAINED HITS 1');
                }

                const onceAbilities = [
                  ...(ds?.oncePerBattleAbilities ?? []),
                  ...attachedLeaders.flatMap((al) => unitMap.get(al.unitId)?.oncePerBattleAbilities ?? []),
                ];
                const showMoreWeapons = Boolean(expandedMoreWeapons[lu.instanceId]);
                const activeGuardOrder = getEffectiveGuardOrder(battle, lu.instanceId);
                const isGaussScanning =
                  activeFx?.primitive === 'gauss-scan' &&
                  activeFx.targetUnitInstanceId === lu.instanceId;

                return (
                  <div
                    key={lu.instanceId}
                    className={`tac-card p-3.5 space-y-3 transition ${
                      isGaussScanning ? 'fx-unit-gauss-scan' : ''
                    } ${
                      destroyed
                        ? 'opacity-45 grayscale'
                        : belowHalf || damaged
                          ? 'border-red-500 ring-1 ring-red-500/60'
                          : isGuided
                            ? 'border-[var(--accent-cyan)] ring-1 ring-[var(--accent-cyan)]/50'
                            : activeGuardOrder
                              ? 'border-[#84CC16] ring-1 ring-[#84CC16]/45'
                              : ''
                    }`}
                  >
                    {/* Merged Leader Buff Banner */}
                    {attachedLeaders.map((ldr) => {
                      const ldrDs = unitMap.get(ldr.unitId);
                      const ldrAbility =
                        ldrDs?.abilities.find((a) => a.type === 'datasheet') ?? ldrDs?.abilities[0];
                      return (
                        <div
                          key={ldr.instanceId}
                          className="rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] px-2.5 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-[var(--accent-gold)]">
                              ★ 附掛領袖：{ldr.nameZh} ({ldr.currentModelWounds}/{ldr.woundsPerModel} W)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`扣除領袖 ${ldr.nameZh} 1 點生命`}
                                onClick={() => guardTouch(() => adjustUnitWounds(ldr.instanceId, -1))}
                                className="touch-btn rounded bg-black/30 flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                aria-label={`回復領袖 ${ldr.nameZh} 1 點生命`}
                                onClick={() => guardTouch(() => adjustUnitWounds(ldr.instanceId, 1))}
                                className="touch-btn rounded bg-black/30 flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <EnhancementNote view={getEnhancementView(faction, ldrDs, ldr.enhancementId)} />
                          {cardOpen && ldrAbility && (
                            <div className="text-xs">
                              <RuleText text={ldrAbility.textZh ?? ldrAbility.textEn} />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Unit Title + Wound/Model Stepper */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {lu.deploymentStatus !== 'board' && (
                            <span className="px-2 py-0.5 rounded bg-purple-500/20 border border-purple-400 text-purple-300 font-bold">
                              {lu.deploymentStatus === 'destroyed'
                                ? '已全滅'
                                : lu.deploymentStatus === 'deep-strike'
                                  ? '深打待命'
                                  : '戰略預備隊'}
                            </span>
                          )}
                          {lu.embarkedInInstanceId && (
                            <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold">
                              乘車中
                            </span>
                          )}
                          {activeGuardOrder && (
                            <span
                              data-testid="live-unit-guard-order-badge"
                              className="px-2 py-0.5 rounded font-black text-[11px] border"
                              style={{
                                borderColor: `${activeGuardOrder.badgeColor}99`,
                                backgroundColor: `${activeGuardOrder.badgeColor}24`,
                                color: activeGuardOrder.badgeColor,
                              }}
                            >
                              📢 {activeGuardOrder.nameZh} · {activeGuardOrder.shortZh}
                            </span>
                          )}
                          {battle.factionId === 'drukhari' &&
                            (battle.powerFromPain?.empoweredUnitIds.includes(lu.instanceId) ||
                              (lu.attachedToInstanceId &&
                                battle.powerFromPain?.empoweredUnitIds.includes(
                                  lu.attachedToInstanceId
                                ))) && (
                              <span
                                data-testid="live-unit-empowered-badge"
                                className="px-2 py-0.5 rounded font-black text-[11px] border border-[#10B981]/80 bg-[#10B981]/22 text-[#6EE7B7]"
                              >
                                ⚡ 本階段已賦能 (Empowered)
                              </span>
                            )}
                          {belowHalf && (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-black">
                              剩一半以下（需震懾檢定）
                            </span>
                          )}
                          {damaged && (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-black">
                              剩 {ds?.stats.damagedThreshold} 血以下：{ds?.stats.damagedText}
                            </span>
                          )}
                          {lu.stratagemLockedThisPhase && (
                            <span className="px-2 py-0.5 rounded border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] font-bold">
                              🔒 本階段已受計謀影響
                            </span>
                          )}
                          {isObserver && (
                            <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan)] text-[var(--bg-page)] font-black">
                              FTGG 觀測者
                            </span>
                          )}
                        </div>

                        <div className="font-black text-base mt-1">
                          {lu.nameZh}{' '}
                          <span className="text-xs font-mono-hud font-normal text-[var(--text-muted)]">
                            {lu.nameEn}
                          </span>
                        </div>

                        {synth?.defenseBadges.map((b) => (
                          <div key={b} className="text-xs font-bold text-[var(--status-ok-text)] mt-0.5">
                            🛡 {b}
                          </div>
                        ))}
                        <EnhancementNote view={getEnhancementView(faction, ds, lu.enhancementId)} />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, -1))}
                          className="touch-btn rounded-xl border border-red-500/60 bg-red-500/15 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-center font-black cursor-pointer"
                          aria-label={`扣除 ${lu.nameZh} 1 血`}
                        >
                          <Minus className="w-5 h-5" />
                        </button>
                        <div className="text-center min-w-[78px] font-mono-hud">
                          <div className="text-sm font-black">
                            {lu.currentModels}/{lu.maxModels} 模
                          </div>
                          <div className="text-xs text-[var(--accent-gold)] font-bold">
                            W {lu.currentModelWounds}/{lu.woundsPerModel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, 1))}
                          className="touch-btn rounded-xl border border-emerald-500/60 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-black flex items-center justify-center font-black cursor-pointer"
                          aria-label={`回復 ${lu.nameZh} 1 血`}
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid={`unit-card-open-${lu.instanceId}`}
                      aria-expanded={cardOpen}
                      aria-label={`${cardOpen ? '收起' : '看'}「${lu.nameZh}」的數值、武器和技能`}
                      onClick={() => setOpenUnitCards((prev) => ({ ...prev, [lu.instanceId]: !cardOpen }))}
                      className="w-full min-h-[44px] flex items-center justify-between gap-2 text-xs font-bold text-[var(--accent-cyan)] border-t border-[var(--border-main)] cursor-pointer"
                    >
                      {cardOpen ? '收起' : '看數值、武器和技能'}
                      {cardOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {/* Official 40K App-Style 7-Stat Nameplate (M / T / Sv / InSv / W / Ld / OC) */}
                    {cardOpen && ds && stats && (
                      <UnitStatNameplate
                        m={stats.m}
                        t={stats.t}
                        sv={stats.sv}
                        invuln={stats.invuln}
                        enhanced={stats.changed}
                        w={lu.woundsPerModel}
                        ld={ds.stats.ld}
                        oc={stats.oc}
                        moveBuffed={Boolean(synth && synth.effectiveMove !== ds.stats.m)}
                        invulnBuffed={Boolean(
                          synth?.effectiveInvuln && synth.effectiveInvuln !== ds.stats.invuln
                        )}
                        woundsBuffed={Boolean(synth && synth.woundsBonus > 0)}
                        battleShocked={lu.isBattleShocked}
                      />
                    )}

                    {/* Action & Status Switches */}
                    {cardOpen && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          guardTouch(() =>
                            updateLiveUnit(lu.instanceId, { isBattleShocked: !lu.isBattleShocked })
                          )
                        }
                        className={`min-h-[44px] px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                          lu.isBattleShocked
                            ? 'border-red-500 bg-red-600 text-white'
                            : 'border-[var(--border-main)] text-[var(--text-muted)]'
                        }`}
                      >
                        <ShieldAlert className="w-4 h-4 inline mr-1" />
                        {lu.isBattleShocked ? '震懾中 (OC 0)' : '戰鬥震懾'}
                      </button>

                      {(
                        [
                          ['hasMoved', '已移動'],
                          ['hasShot', '已射擊'],
                          ['hasPerformedAction', '執行動作'],
                        ] as const
                      ).map(([field, lbl]) => (
                        <button
                          key={field}
                          type="button"
                          onClick={() =>
                            guardTouch(() => updateLiveUnit(lu.instanceId, { [field]: !lu[field] }))
                          }
                          className={`min-h-[44px] px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                            lu[field]
                              ? 'border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)]'
                              : 'border-[var(--border-main)] text-[var(--text-muted)]'
                          }`}
                        >
                          {lu[field] && <CheckCircle2 className="w-4 h-4 inline mr-1" />}
                          {lbl}
                        </button>
                      ))}

                      {canToggleGuided && (
                        <button
                          type="button"
                          onClick={() => toggleGuidedUnit(lu.instanceId)}
                          className={`ml-auto min-h-[44px] px-3 py-1.5 rounded-xl border font-black cursor-pointer inline-flex items-center gap-1.5 ${
                            isGuided
                              ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-[var(--bg-page)]'
                              : 'border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                          }`}
                        >
                          <Crosshair className="w-4 h-4" />
                          {isGuided ? '引導開火中 (BS+1)' : '引導開火'}
                        </button>
                      )}
                    </div>
                    )}

                    {/* Once-Per-Battle Abilities */}
                    {cardOpen && onceAbilities.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-main)]">
                        <span className="text-xs text-[var(--text-muted)]">每場限一次：</span>
                        {onceAbilities.map((ab) => {
                          const spent = lu.usedOncePerBattle.includes(ab);
                          return (
                            <button
                              key={ab}
                              type="button"
                              onClick={() => guardTouch(() => toggleOncePerBattle(lu.instanceId, ab))}
                              className={`min-h-[44px] px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer ${
                                spent
                                  ? 'border-[var(--border-main)] text-[var(--text-muted)] line-through opacity-60'
                                  : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                              }`}
                            >
                              {ab}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Collapsible Equipped Weapons & Abilities (Available in ALL Phases) */}
                    {cardOpen && ds && !destroyed && (() => {
                      const rangedList =
                        synth?.rangedWeapons ??
                        ds.rangedWeapons.map((w) => ({ weapon: w, equippedCount: 1 }));
                      const meleeList =
                        synth?.meleeWeapons ??
                        ds.meleeWeapons.map((w) => ({ weapon: w, equippedCount: 1 }));
                      const allEquippedWeapons = [
                        ...rangedList.map((e) => ({ ...e, kind: 'ranged' as const })),
                        ...meleeList.map((e) => ({ ...e, kind: 'melee' as const })),
                      ];
                      // The card itself is already opened on purpose, so its weapons are what the player came for
                      const weaponsExpanded = expandedCardWeapons[lu.instanceId] ?? true;

                      return (
                        <div className="border-t border-[var(--border-main)] pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCardWeapons((prev) => ({
                                ...prev,
                                [lu.instanceId]: !weaponsExpanded,
                              }))
                            }
                            className="w-full min-h-[44px] py-1 text-xs font-bold text-[var(--accent-cyan)] inline-flex items-center justify-between cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Shield className="w-3.5 h-3.5" />
                              已裝備武器與單位技能（{allEquippedWeapons.length} 種武器）
                            </span>
                            {weaponsExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>

                          {weaponsExpanded && (
                            <div className="mt-2 tac-inset p-3 space-y-2.5">
                              {battle.phase === 'shooting' && isGuided && (
                                <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[var(--accent-cyan)]">
                                  <Sparkles className="w-4 h-4" />
                                  <span>至上善道引導生效：BS 改善 1</span>
                                  {anyMarkerlightSpot && <KeywordPill label="IGNORES COVER" highlight="cyan" />}
                                  {extraDetKeywords.map((kw) => (
                                    <KeywordPill key={kw} label={kw} highlight="gold" />
                                  ))}
                                </div>
                              )}

                              {allEquippedWeapons.length > 0 && (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11px] font-mono-hud">
                                    <thead>
                                      <tr className="text-[var(--text-muted)] border-b border-[var(--border-main)]">
                                        <th className="text-left py-1 pr-2">武器</th>
                                        <th className="px-1">射程</th>
                                        <th className="px-1">A</th>
                                        <th className="px-1">BS/WS</th>
                                        <th className="px-1">S</th>
                                        <th className="px-1">AP</th>
                                        <th className="px-1">D</th>
                                        <th className="pl-1 text-right">試算</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[var(--border-main)]/50">
                                      {allEquippedWeapons.map(({ weapon: w, equippedCount, kind }, idx) => {
                                        const showGuidedBs =
                                          kind === 'ranged' && battle.phase === 'shooting' && isGuided;
                                        const displaySkill = showGuidedBs
                                          ? improveSkillDisplay(w.skill)
                                          : w.skill;
                                        return (
                                          <tr key={`${w.id}-${idx}`}>
                                            <td className="py-1.5 pr-2 text-left font-sans">
                                              <div className="flex flex-wrap items-center gap-1">
                                                <span className="font-bold text-[var(--text-main)]">
                                                  {w.nameZh ?? w.nameEn}
                                                </span>
                                                {equippedCount > 1 && (
                                                  <span className="text-[11px] font-mono-hud text-[var(--accent-gold)] font-bold">
                                                    ×{equippedCount}
                                                  </span>
                                                )}
                                              </div>
                                              {w.keywords.length > 0 && (
                                                <div className="flex flex-wrap gap-1 mt-0.5">
                                                  {w.keywords.map((kw) => (
                                                    <KeywordPill key={kw} label={kw} />
                                                  ))}
                                                </div>
                                              )}
                                            </td>
                                            <td className="text-center px-1">{w.range}</td>
                                            <td className="text-center px-1 text-[var(--accent-gold)] font-bold">
                                              {w.attacks}
                                            </td>
                                            <td
                                              className={`text-center px-1 ${
                                                showGuidedBs && displaySkill !== w.skill
                                                  ? 'text-[var(--accent-cyan)] font-black'
                                                  : ''
                                              }`}
                                            >
                                              {showGuidedBs && displaySkill !== w.skill
                                                ? `${w.skill}→${displaySkill}`
                                                : displaySkill}
                                            </td>
                                            <td className="text-center px-1">{w.strength}</td>
                                            <td className="text-center px-1">{w.ap}</td>
                                            <td className="text-center px-1 font-bold">{w.damage}</td>
                                            <td className="pl-1 text-right">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  openCalculatorWithWeapon({
                                                    weapon: w,
                                                    weaponCount: equippedCount,
                                                    unitNameZh: lu.nameZh,
                                                    isGuided: showGuidedBs,
                                                    observerHasMarkerlight: anyMarkerlightSpot,
                                                  })
                                                }
                                                aria-label={`試算 ${w.nameZh ?? w.nameEn}`}
                                                className="min-h-[44px] min-w-[44px] justify-center rounded-lg border border-[var(--border-main)] hover:border-[var(--accent-gold)] text-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer font-sans"
                                              >
                                                <Calculator className="w-3.5 h-3.5" />
                                              </button>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}

                              {ds.abilities.length > 0 && (
                                <div className="space-y-1 pt-1 border-t border-[var(--border-main)]/60">
                                  {ds.abilities.map((ab) => (
                                    <div
                                      key={ab.id}
                                      className="text-[11px] rounded-lg bg-[var(--bg-surface)] px-2.5 py-1.5 text-[var(--text-muted)]"
                                    >
                                      <b className="text-[var(--text-main)]">
                                        {ab.nameZh ?? ab.nameEn}：
                                      </b>
                                      <RuleText text={ab.textZh ?? ab.textEn} />
                                    </div>
                                  ))}
                                </div>
                              )}

                              {synth && synth.unequippedRangedWeapons.length > 0 && (
                                <div className="pt-1 border-t border-[var(--border-main)]/60">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedMoreWeapons((prev) => ({
                                        ...prev,
                                        [lu.instanceId]: !prev[lu.instanceId],
                                      }))
                                    }
                                    className="min-h-[44px] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {showMoreWeapons ? (
                                      <ChevronUp className="w-4 h-4" />
                                    ) : (
                                      <ChevronDown className="w-4 h-4" />
                                    )}
                                    更多未配備武器 ({synth.unequippedRangedWeapons.length})
                                  </button>
                                  {showMoreWeapons && (
                                    <div className="mt-1.5 space-y-1 text-xs text-[var(--text-muted)]">
                                      {synth.unequippedRangedWeapons.map((uw) => (
                                        <div key={uw.id} className="flex justify-between font-mono-hud">
                                          <span>{uw.nameZh ?? uw.nameEn}</span>
                                          <span>
                                            {uw.range} A {uw.attacks} {uw.skill} S {uw.strength} AP {uw.ap} D {uw.damage}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}

          {/* RIGHT COLUMN: Full Stratagems + Battle Log */}
          {(showAllStrats || showLogs) && (
            <div className={!showFullUnits ? 'lg:col-span-12 space-y-4' : 'lg:col-span-5 space-y-4'}>
              {showAllStrats && (
                <div className="tac-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-hud font-black uppercase tracking-wider text-[var(--accent-gold)]">
                      <Flame className="w-4 h-4" />
                      {phaseDef.nameZh}合法計謀 ({relevantStrats.length})
                    </div>
                    <span className="text-xs font-mono-hud text-[var(--text-muted)]">
                      11版：單階段 1 單位限 1 次
                    </span>
                  </div>

                  <select
                    value={selectedStratTargetId}
                    onChange={(e) => setSelectedStratTargetId(e.target.value)}
                    aria-label="選擇計謀目標單位"
                    className="tac-input w-full min-h-[44px] px-3 py-2 text-xs font-bold"
                  >
                    <option value="">選擇指定目標單位（檢查防疊加鎖定）...</option>
                    {battle.liveUnits
                      .filter((u) => u.deploymentStatus !== 'destroyed')
                      .map((u) => (
                        <option key={u.instanceId} value={u.instanceId} disabled={u.stratagemLockedThisPhase}>
                          {u.stratagemLockedThisPhase ? '🔒 [本階段已鎖定] ' : ''}
                          {u.nameZh} {u.isBattleShocked ? '(震懾不可受計謀)' : ''}
                        </option>
                      ))}
                  </select>

                  <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
                    {stratOptions.map(({ strat: st, blockedZh }) => (
                      <div key={st.id} className="tac-inset p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-black text-sm text-[var(--accent-gold)]">
                              {st.nameZh ?? st.nameEn}
                            </span>
                            <span className="ml-1.5 text-xs font-mono-hud text-[var(--text-muted)]">
                              {st.nameEn}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[var(--accent-gold)] text-[var(--bg-page)] font-mono-hud font-black shrink-0">
                            {st.cp} CP
                          </span>
                        </div>
                        <div className="text-xs text-[var(--text-muted)]">
                          時機：{st.whenZh ?? st.whenEn}
                        </div>
                        {(st.targetZh || st.targetEn) && (
                          <div className="text-xs text-[var(--text-muted)]">
                            目標：<RuleText text={st.targetZh ?? st.targetEn} />
                          </div>
                        )}
                        <div className="leading-relaxed text-xs">
                          <RuleText text={st.effectZh ?? st.effectEn} />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            guardTouch(() => {
                              const res = castStratagem(st, selectedStratTargetId || undefined);
                              if (!res.ok) notify(res.error ?? '發動失敗');
                              else {
                                notify(`已發動「${st.nameZh ?? st.nameEn}」(-${st.cp} CP)`);
                                setSelectedStratTargetId('');
                              }
                            })
                          }
                          disabled={Boolean(blockedZh)}
                          className="w-full min-h-[44px] py-2 rounded-xl border border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] enabled:hover:bg-[var(--accent-gold)] enabled:hover:text-[var(--bg-page)] font-black text-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {blockedZh ?? `發動計謀（-${st.cp} CP）`}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {showLogs && (
                <div className="tac-card p-3.5 space-y-2">
                  <div className="text-xs font-hud font-bold uppercase text-[var(--accent-cyan)] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" /> 實戰事件流 ({battle.logs.length})
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
                    {battle.logs.map((l) => (
                      <div key={l.id} className="tac-inset px-2.5 py-2">
                        <div className="text-xs font-mono-hud text-[var(--text-muted)] flex justify-between">
                          <span>
                            第 {l.round} 輪 · {l.phase}
                          </span>
                          <span>{l.timestamp}</span>
                        </div>
                        <div className="mt-0.5">{l.message}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Reset / Clear Sample Confirmation Modal */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認清空並重新開始對戰"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="tac-card w-full max-w-md p-5 space-y-4 border-red-500/60">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <h3 className="text-base font-black">
                  {battle.isSample ? '清空範例並開始全新對戰？' : '重置目前對戰並重新開局？'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                aria-label="關閉確認視窗"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              此操作將清空【{factionConfig.nameZh}】目前的回合進度、單位傷口、陣營規則標記與計分板（不會影響其他陣營的進行中對戰）。
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="touch-btn py-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold cursor-pointer"
              >
                取消保留
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResetOpen(false);
                  resetCurrentBattle('wizard');
                  notify('已清空舊進度，進入開局快速設定', 'info');
                }}
                className="touch-btn py-2.5 rounded-xl border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-black cursor-pointer"
              >
                開局快速設定
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmResetOpen(false);
                  resetCurrentBattle('quick');
                  notify('已開始全新 0:0 正式對戰！', 'success');
                }}
                className="touch-btn py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer transition"
              >
                直接全新開打
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Battle Confirmation Modal */}
      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認結算戰報"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="tac-card w-full max-w-md p-5 space-y-4 border-[var(--faction-border)]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
                <h3 className="text-base font-black">確認結束對戰並產出戰報？</h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                aria-label="關閉確認視窗"
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="tac-inset p-3.5 space-y-1 text-center">
              <div className="text-xs font-mono-hud text-[var(--text-muted)]">
                目前進度：第 {battle.round} / 5 輪
              </div>
              <div className="text-2xl font-black font-mono-hud">
                <span className="text-[var(--faction-text)]">我方 {totals.myTotal}</span>
                <span className="mx-2 text-sm text-[var(--text-muted)]">VS</span>
                <span className="text-red-400">對手 {totals.oppTotal}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="touch-btn py-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-xs font-bold cursor-pointer"
              >
                繼續對局
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEndOpen(false);
                  archiveCurrentBattle();
                  notify('已封存戰報並切換至戰報頁面！');
                }}
                className="touch-btn py-2.5 rounded-xl gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-xs font-black hover:brightness-110 cursor-pointer transition"
              >
                確認結算並產戰報
              </button>
            </div>
            <button
              type="button"
              data-testid="end-rematch"
              onClick={() => {
                setConfirmEndOpen(false);
                setRematchOpen('end');
              }}
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-3.5 h-3.5" />
              原軍表再戰一局
            </button>
          </div>
        </div>
      )}

      {rematchOpen && (
        <RematchDialog
          battle={battle}
          saveReport={rematchOpen === 'end'}
          onClose={() => setRematchOpen(null)}
        />
      )}

      {/* Opponent Live Unit Cards Drawer */}
      <OpponentUnitsDrawer
        isOpen={oppDrawerOpen}
        onClose={() => setOppDrawerOpen(false)}
        battle={battle}
        onAdjustOpponentWounds={(instanceId, delta) =>
          guardTouch(() => adjustOpponentUnitWounds(instanceId, delta))
        }
        onAttachOpponentRoster={attachOpponentRosterMidBattle}
        onNotify={notify}
      />

      {/* Active Match Mission & Battlefield Layout Quick Reference Modal */}
      {scoreEditOpen && <ScoreEditSheet battle={battle} onClose={() => setScoreEditOpen(false)} />}
      <MissionMapModal
        isOpen={missionModalOpen}
        onClose={() => setMissionModalOpen(false)}
        battle={battle}
      />
    </div>
  );
};
