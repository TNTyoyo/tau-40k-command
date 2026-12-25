import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Crosshair,
  LayoutList,
  LogOut,
  Plus,
  Swords,
  Trophy,
} from 'lucide-react';
import {
  applyAttackDamage,
  applyCommandPhaseCpClaim,
  calculateScoreTotals,
  getWarlordBonusCpAbility,
  isBelowHalfStrength,
  PHASE_ORDER,
} from '../../core/battle-engine.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { RuleText } from '../../core/glossary-parser.tsx';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, PhaseId } from '../../types/schema.ts';
import { ArmyRuleWidgetSlot } from './ArmyRuleWidgetSlot.tsx';
import { DiceStepCoachSheet } from './DiceStepCoachSheet.tsx';

interface GuidedBattleViewProps {
  battle: ActiveBattleState;
  roster: ArmyRoster;
  onSwitchToClassic: () => void;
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

export const GuidedBattleView: React.FC<GuidedBattleViewProps> = ({
  battle,
  roster,
  onSwitchToClassic,
}) => {
  const {
    advancePhase,
    handoffDualTurn,
    switchViewingPlayer,
    setPhaseDirect,
    updateBattleWithUndo,
    updateRoundScore,
    updateLiveUnit,
    applyAttacksToOpponent,
    exitPracticeBattle,
    showToast,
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
    battle.round === 1 && battle.phase === 'command' && battle.logs.length <= 1
  );
  const [inScoringStep, setInScoringStep] = useState<boolean>(false);
  const [fightSubStep, setFightSubStep] = useState<0 | 1 | 2>(0);
  const [diceCoachOpen, setDiceCoachOpen] = useState<boolean>(false);
  const [diceCoachMode, setDiceCoachMode] = useState<'ranged' | 'melee'>('ranged');
  const [claimedTurnKeys, setClaimedTurnKeys] = useState<Record<string, boolean>>({});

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
        (u) => u.deploymentStatus === 'board' && u.currentModels > 0 && !u.attachedToInstanceId
      ),
    [battle.liveUnits]
  );

  const belowHalfUnits = useMemo(
    () => boardUnits.filter((u) => isBelowHalfStrength(u)),
    [boardUnits]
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
  const turnClaimKey = `${viewingPlayer}-${battle.round}-${battle.activeTurn}`;
  const isCpClaimedThisTurn = Boolean(claimedTurnKeys[turnClaimKey]);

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
        phaseContextZh: battle.activeTurn === 'opponent' ? '對手指揮階段' : '我方指揮階段',
      });
      addedMine = res.myAdded;
      bonusAdded = res.warlordBonusAdded;
      return res.battle;
    });
    setClaimedTurnKeys((prev) => ({ ...prev, [turnClaimKey]: true }));
    if (bonusAdded) {
      showToast(
        `已領取指揮點：我方 +${addedMine} CP（核心 +1 ＋ ${warlordCpAbility?.nameZh ?? '戰帥能力'} +1）、對手 +1 CP`,
        'success'
      );
    } else {
      showToast('已領取指揮點：雙方各 +1 核心 CP', 'success');
    }
  };

  const scrollToTopInstant = () => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleNext = () => {
    if (inDeployStep) {
      setInDeployStep(false);
      setPhaseDirect('command');
      scrollToTopInstant();
      return;
    }
    if (inScoringStep) {
      setInScoringStep(false);
      setFightSubStep(0);
      if (battle.players && battle.activeTurn === 'mine' && oppSlot) {
        handoffDualTurn();
        showToast(`已交棒給【玩家 ${oppKey} · ${oppSlot.factionNameZh}】！進入其指揮階段`, 'success');
      } else {
        advancePhase();
      }
      scrollToTopInstant();
      return;
    }
    if (battle.phase === 'fight') {
      if (fightSubStep < 2) {
        setFightSubStep((s) => (s + 1) as 0 | 1 | 2);
        scrollToTopInstant();
        return;
      }
      setInScoringStep(true);
      scrollToTopInstant();
      return;
    }
    advancePhase();
    scrollToTopInstant();
  };

  const handleBack = () => {
    if (inDeployStep) return;
    if (inScoringStep) {
      setInScoringStep(false);
      setFightSubStep(2);
      scrollToTopInstant();
      return;
    }
    if (battle.phase === 'fight' && fightSubStep > 0) {
      setFightSubStep((s) => (s - 1) as 0 | 1 | 2);
      scrollToTopInstant();
      return;
    }
    const idx = PHASE_ORDER.indexOf(battle.phase);
    if (idx === 0) {
      if (battle.round === 1) {
        setInDeployStep(true);
        scrollToTopInstant();
      }
      return;
    }
    setPhaseDirect(PHASE_ORDER[idx - 1]);
    scrollToTopInstant();
  };

  const renderPhaseContent = () => {
    if (activeStep === 'deploy') {
      return (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
            <p className="text-base font-bold leading-relaxed">
              與對手輪流把模型放進己方部署區，準備開打！
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">怎麼做</div>
            <ol className="space-y-2.5">
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">1</span>
                <span>把步兵藏在地形後面以取得 <RuleText text="掩體 (Cover)" />，開局不容易被直接打爆。</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">2</span>
                <span>有 <RuleText text="深打 (Deep Strike)" /> 標籤的單位可先放預備隊，第 2 回合起離敵 &gt; 8&quot; 空降。</span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">3</span>
                <span>全部放好後，擲骰決定誰先攻（First Turn），就可以開始第 1 回合。</span>
              </li>
            </ol>
          </div>
        </>
      );
    }

    if (activeStep === 'command') {
      return (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
            <p className="text-base font-bold leading-relaxed">
              領取本回合指揮點（CP），並檢查半血單位有沒有陷入 <RuleText text="戰鬥震懾 (Battle-shock)" />。
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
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
                  ? '領取指揮點（我方 +2 CP · 對手 +1）'
                  : '領取指揮點（雙方各 +1 核心 CP）'}
            </button>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              {includeWarlordBonusNow && warlordLive && warlordCpAbility
                ? `來源：核心 +1 ＋ 戰帥「${warlordLive.nameZh} · ${warlordCpAbility.nameZh}」+1（每戰輪限 1 次）`
                : bonusCpEligible && cpClaimedThisRound && warlordLive && warlordCpAbility
                  ? `來源：核心 +1（戰帥「${warlordLive.nameZh} · ${warlordCpAbility.nameZh}」本戰輪 +1 CP 已領 ✓）`
                  : isWarlordDestroyed && warlordCpAbility
                    ? `戰帥已陣亡，不獲得 ${warlordCpAbility.nameZh} +1 CP（v1.7）`
                    : warlordLive && !warlordCpAbility
                      ? `戰帥（${warlordLive.nameZh}）不具戰略指揮官能力，無額外 +1 CP`
                      : 'v1.7 規則：只有戰帥具備「戰略指揮官／對應能力」且未陣亡時，戰輪開始才會額外獲得 +1 CP。'}
            </p>

            {belowHalfUnits.length > 0 ? (
              <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 space-y-1.5 text-sm">
                <div className="font-bold text-red-500">以下單位低於半數，須測 Battle-shock：</div>
                {belowHalfUnits.map((u) => (
                  <div key={u.instanceId} className="text-[var(--text-main)]">
                    • {u.nameZh}（11 版不會自動解除，失敗 OC 歸 0）
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-sm text-[var(--text-muted)]">
                目前沒有低於半數的單位，不用做震懾測試！
              </div>
            )}
          </div>
        </>
      );
    }

    if (activeStep === 'movement') {
      return (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
            <p className="text-base font-bold leading-relaxed">
              把單位往前推向目標據點，或躲進地形取得 <RuleText text="掩體 (Cover)" />。
            </p>
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-main)] text-sm">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">點選標記已移動的單位</div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
              {boardUnits.map((u) => {
                const ds = unitMap.get(u.unitId);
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
                    <span className="truncate font-semibold">{u.nameZh}</span>
                    <span className="text-xs font-mono-hud shrink-0 inline-flex items-center gap-1.5">
                      <span className="text-[var(--text-muted)]">M {ds?.stats.m ?? '6"'}</span>
                      {u.hasMoved && <Check className="w-4 h-4 text-emerald-500" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              提示：第 2 回合起可降落 <RuleText text="深打 (Deep Strike)" /> 單位（距離所有敵人 &gt; 8&quot;）。
            </p>
          </div>
        </>
      );
    }

    if (activeStep === 'shooting') {
      return (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
            <p className="text-base font-bold leading-relaxed">
              挑選看得見敵人的單位開火；不確定要擲幾點時，直接點下方逐步擲骰卡。
            </p>
          </div>
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            <button
              type="button"
              data-testid="open-ranged-dice-coach"
              onClick={() => {
                setDiceCoachMode('ranged');
                setDiceCoachOpen(true);
              }}
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)] text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Crosshair className="w-4 h-4 text-[var(--faction-text)]" />
              <span>開啟射擊逐步擲骰卡（命中→造傷→豁免→傷害）</span>
            </button>
            <div className="rounded-xl bg-[var(--bg-inset)] p-3 text-sm leading-relaxed">
              • 11 版 <RuleText text="掩體 (Cover)" />：攻擊方遠程 <strong>BS -1</strong>（不是幫對手加護甲）。<br />
              • 武器有 <RuleText text="危險 (Hazardous)" /> 時，射完記得擲 1D6（<strong>1–2</strong> 過熱）。
            </div>
          </div>
        </>
      );
    }

    if (activeStep === 'charge') {
      return (
        <>
          <div className="space-y-1.5">
            <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
            <p className="text-base font-bold leading-relaxed">
              想衝進去近戰的單位，在 11 版是「<strong>先擲 2D6，再選目標</strong>」。
            </p>
          </div>
          <div className="space-y-2 pt-2 border-t border-[var(--border-main)] text-sm leading-relaxed">
            <ol className="space-y-2">
              <li className="flex gap-2">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">1</span>
                <span>先選 1 支單位擲 <strong>2D6</strong> 決定可衝鋒距離。</span>
              </li>
              <li className="flex gap-2">
                <span className="w-6 h-6 rounded-full bg-[var(--bg-inset)] text-[var(--faction-text)] text-xs font-black flex items-center justify-center shrink-0">2</span>
                <span>距離夠進入敵軍接戰範圍（1&quot; 內）才宣告成功衝鋒，並標記「先攻」。</span>
              </li>
            </ol>
            <p className="text-xs text-[var(--text-muted)]">
              沒有近戰需求？直接按下方「完成，下一步」進入近戰階段即可。
            </p>
          </div>
        </>
      );
    }

    if (activeStep === 'fight') {
      const subSteps = [
        {
          title: '第 1 小步：全體聚攏 (Pile In)',
          body: '先讓所有合資格近戰的單位，依序向最近敵軍移動最多 3"，把後排隊員靠上去。',
        },
        {
          title: '第 2 小步：交替戰鬥 (Fight)',
          body: '有「先攻 (Fights First)」的單位先打，之後雙方一人選一隊輪流揮刀。',
        },
        {
          title: '第 3 小步：全體整隊 (Consolidate)',
          body: '全部打完後，存活單位可再向最近敵人或據點移動最多 3"，搶穩據點。',
        },
      ];
      return (
        <>
          <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="11版近戰三步驟">
            {(['1.聚攏', '2.交替戰鬥', '3.整隊'] as const).map((label, i) => (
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
          {fightSubStep === 1 && (
            <button
              type="button"
              data-testid="open-melee-dice-coach"
              onClick={() => {
                setDiceCoachMode('melee');
                setDiceCoachOpen(true);
              }}
              className="w-full min-h-[48px] px-4 rounded-xl border-2 border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)] text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Swords className="w-4 h-4 text-[var(--faction-text)]" />
              <span>開啟近戰逐步擲骰卡</span>
            </button>
          )}
        </>
      );
    }

    // Scoring step
    const primaryLockedR1 = battle.round === 1;
    return (
      <>
        <div className="space-y-1.5">
          <div className="text-xs font-black tracking-wide text-[var(--text-muted)]">這一步做什麼</div>
          <p className="text-base font-bold leading-relaxed flex items-center gap-1.5">
            <Trophy className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
            <span>記錄第 {battle.round} 回合拿到的分數（VP）</span>
          </p>
        </div>
        <div className="space-y-2.5 pt-2 border-t border-[var(--border-main)]">
          <div className={`rounded-xl bg-[var(--bg-inset)] p-3 flex items-center justify-between gap-2 ${primaryLockedR1 ? 'opacity-60' : ''}`}>
            <div>
              <div className="text-sm font-bold">主要任務 (Primary)</div>
              <div className="text-xs text-[var(--text-muted)]">
                {primaryLockedR1 ? '11 版規則：第 1 回合尚不可計主要分' : '單回合上限 15 VP（第 2 回合起）'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={primaryLockedR1}
                aria-label="主要任務減 5 分"
                onClick={() =>
                  updateRoundScore(battle.round, 'myPrimary', Math.max(0, roundScore.myPrimary - 5))
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                -5
              </button>
              <span className="w-8 text-center text-base font-black font-mono-hud tabular-nums">
                {roundScore.myPrimary}
              </span>
              <button
                type="button"
                disabled={primaryLockedR1}
                data-testid="guided-score-primary-plus5"
                aria-label="主要任務加 5 分"
                onClick={() =>
                  updateRoundScore(battle.round, 'myPrimary', Math.min(15, roundScore.myPrimary + 5))
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />5
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--bg-inset)] p-3 flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">次要任務 (Secondary)</div>
              <div className="text-xs text-[var(--text-muted)]">單回合上限 15 VP</div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="次要任務減 5 分"
                onClick={() =>
                  updateRoundScore(
                    battle.round,
                    'mySecondary',
                    Math.max(0, roundScore.mySecondary - 5)
                  )
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-black cursor-pointer"
              >
                -5
              </button>
              <span className="w-8 text-center text-base font-black font-mono-hud tabular-nums">
                {roundScore.mySecondary}
              </span>
              <button
                type="button"
                data-testid="guided-score-secondary-plus5"
                aria-label="次要任務加 5 分"
                onClick={() =>
                  updateRoundScore(
                    battle.round,
                    'mySecondary',
                    Math.min(15, roundScore.mySecondary + 5)
                  )
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)] text-sm font-black cursor-pointer inline-flex items-center justify-center"
              >
                <Plus className="w-4 h-4" />5
              </button>
            </div>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="space-y-3.5 pb-44 max-w-2xl mx-auto" data-testid="guided-battle-view">
      {/* Temporary Practice Banner (non-destructive) */}
      {battle.isPracticePresetBattle && (
        <div
          data-testid="practice-battle-banner"
          className="rounded-xl border border-[var(--faction-primary)]/50 bg-[var(--faction-soft)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
        >
          <span className="font-bold text-[var(--text-main)]">
            練習對戰中（1,000 分範本・不覆蓋已存自訂軍表）
          </span>
          <button
            type="button"
            data-testid="exit-practice-battle"
            onClick={exitPracticeBattle}
            className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>結束練習</span>
          </button>
        </div>
      )}

      {/* Compact Top HUD Bar */}
      <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-3 space-y-2.5">
        {battle.players && (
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
                      switchViewingPlayer(slotId);
                      setInScoringStep(false);
                      setFightSubStep(0);
                      scrollToTopInstant();
                      showToast(`已切換視角：玩家 ${slotId}（${slot.factionNameZh}）`, 'info');
                    }
                  }}
                  className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                    isViewing
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--faction-text)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    玩家 {slotId}・{slot.factionNameZh}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 text-sm font-black font-mono-hud tabular-nums">
            <span className="px-2 py-0.5 rounded-md bg-[var(--faction-soft)] text-[var(--faction-text)]">
              R{battle.round}/5
            </span>
            <span>CP {battle.myCp}</span>
            <span>
              VP {totals.myTotal}:{totals.oppTotal}
            </span>
          </div>
          <button
            type="button"
            data-testid="switch-hud-classic"
            onClick={onSwitchToClassic}
            className="min-h-[44px] px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-xs font-bold text-[var(--text-main)] hover:border-[var(--faction-primary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>熟手清單</span>
          </button>
        </div>

        {/* Step Progress Bars */}
        <div className="flex items-center gap-1">
          {STEP_LABELS.map((s, idx) => (
            <span
              key={s.id}
              className="h-1.5 flex-1 rounded-full transition-colors"
              style={{
                backgroundColor:
                  idx <= activeStepIndex ? 'var(--faction-primary)' : 'var(--bg-inset)',
              }}
            />
          ))}
        </div>
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            第 {activeStepIndex + 1} 步 / 共 {STEP_LABELS.length} 步 ·{' '}
            {battle.activeTurn === 'mine' ? '我方回合' : '對手回合'}
          </span>
          <span className="font-bold text-[var(--text-main)]">
            {STEP_LABELS[activeStepIndex]?.shortZh}
          </span>
        </div>
      </section>

      {/* Main Single-Step Focus Card */}
      <section
        className="rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-4 space-y-4"
        style={{ borderLeftWidth: 4, borderLeftColor: 'var(--faction-primary)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black font-mono-hud px-2 py-0.5 rounded bg-[var(--faction-soft)] text-[var(--faction-text)]">
            {STEP_LABELS[activeStepIndex]?.en}
          </span>
          <span className="text-xs font-semibold text-[var(--text-muted)]">
            {factionConfig.nameZh}
          </span>
        </div>
        <h2 className="text-2xl font-black text-[var(--text-main)]">
          {STEP_LABELS[activeStepIndex]?.shortZh}階段
        </h2>

        {renderPhaseContent()}
      </section>

      {/* User Refinement #2: Keep Faction Signature Mechanic Interactive in Matching Phases */}
      {activeStep !== 'deploy' && activeStep !== 'scoring' && (
        <section aria-label="本陣營專屬機制" className="space-y-1.5">
          <ArmyRuleWidgetSlot
            factionId={battle.factionId}
            phase={battle.phase}
            activeTurn={battle.activeTurn}
          />
        </section>
      )}

      {/* Fixed Bottom Action Bar: Back + ONE Primary CTA */}
      <div className="fixed bottom-[76px] lg:bottom-0 left-0 right-0 z-30 border-t border-[var(--border-main)] bg-[var(--bg-surface)] shadow-[0_-6px_20px_rgba(0,0,0,0.22)] px-4 py-2.5">
        <div className="max-w-2xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            disabled={activeStep === 'deploy'}
            onClick={handleBack}
            className="min-h-[52px] px-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-sm font-bold text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>上一步</span>
          </button>
          <button
            type="button"
            data-testid="guided-primary-next"
            onClick={handleNext}
            className="flex-1 min-h-[52px] rounded-2xl px-4 bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 shadow-lg hover:brightness-105 cursor-pointer transition"
          >
            <span>
              {activeStep === 'fight' && fightSubStep < 2
                ? fightSubStep === 0
                  ? '聚攏完成 → 交替戰鬥'
                  : '戰鬥完成 → 全體整隊'
                : activeStep === 'scoring'
                  ? battle.players && battle.activeTurn === 'mine' && oppSlot
                    ? `完成計分 · 交棒給玩家 ${oppKey}（${oppSlot.factionNameZh}）`
                    : '完成計分，換下一回合'
                  : '完成，下一步'}
            </span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 4-Step Dice Coach Sheet */}
      <DiceStepCoachSheet
        isOpen={diceCoachOpen}
        mode={diceCoachMode}
        battle={battle}
        roster={activeRoster}
        faction={factionConfig.baseline}
        onClose={() => setDiceCoachOpen(false)}
        onApplyDamageToOpponent={(oppId, damagePerAttack) => {
          const target = oppSlot?.liveUnits.find((u) => u.instanceId === oppId);
          if (!target) return;
          const { woundsLost, modelsLost } = applyAttackDamage(target, damagePerAttack);
          applyAttacksToOpponent(oppId, damagePerAttack);
          showToast(
            `「${target.nameZh}」扣 ${woundsLost} 血${modelsLost > 0 ? `，陣亡 ${modelsLost} 模` : ''}`,
            'success'
          );
        }}
      />
    </div>
  );
};
