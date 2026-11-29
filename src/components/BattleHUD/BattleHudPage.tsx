import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  Flame,
  GraduationCap,
  Lock,
  Minus,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Unlock,
} from 'lucide-react';
import {
  getRelevantStratagems,
  isBelowHalfStrength,
  isDamagedVehicle,
  PHASE_ORDER,
} from '../../core/battle-engine.ts';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { getFactionById, getFactionShootingWidget } from '../../core/faction-registry.ts';
import { KeywordPill, RuleText } from '../../core/glossary-parser.tsx';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { SetupWizardPage } from '../SetupWizard/SetupWizardPage.tsx';

function improveSkillDisplay(skill: string): string {
  const m = skill.match(/^(\d)\+$/);
  if (!m) return skill;
  const n = Math.max(2, parseInt(m[1], 10) - 1);
  return `${n}+`;
}

export const BattleHudPage: React.FC = () => {
  const {
    battle,
    roster,
    noviceMode,
    setNoviceMode,
    battleUndoStack,
    touchLocked,
    setTouchLocked,
    undoBattleStep,
    advancePhase,
    setPhaseDirect,
    adjustCp,
    castStratagem,
    adjustUnitWounds,
    updateLiveUnit,
    toggleOncePerBattle,
    toggleGuidedUnit,
    archiveCurrentBattle,
    openCalculatorWithWeapon,
    startNewBattleWizard,
    startQuickBattle,
  } = useAppStore();

  const [selectedStratTargetId, setSelectedStratTargetId] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [noviceShowUnits, setNoviceShowUnits] = useState(false);
  const [noviceShowStrats, setNoviceShowStrats] = useState(false);
  const [noviceShowLogs, setNoviceShowLogs] = useState(false);
  const [expandedMoreWeapons, setExpandedMoreWeapons] = useState<Record<string, boolean>>({});

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const faction = useMemo(
    () => getFactionById(battle?.factionId ?? roster.factionId),
    [battle?.factionId, roster.factionId]
  );

  if (!battle) {
    return (
      <div className="tac-card tac-card-accent p-8 text-center space-y-4">
        <div className="text-lg font-black text-[var(--accent-gold)]">尚未啟動實戰對戰</div>
        <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
          從目前軍表「{roster.name}」啟動引導式開局部署精靈，或選擇快速模式直接進入五階段實戰儀表板。
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startNewBattleWizard}
            className="touch-btn px-5 py-2.5 rounded bg-[var(--accent-gold)] text-black font-black text-sm cursor-pointer"
          >
            開啟開局部署精靈
          </button>
          <button
            type="button"
            onClick={startQuickBattle}
            className="touch-btn px-5 py-2.5 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-sm cursor-pointer"
          >
            快速直接開打
          </button>
        </div>
      </div>
    );
  }

  if (!battle.setupCompleted) {
    return <SetupWizardPage />;
  }

  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const rosterUnitMap = new Map(roster.units.map((ru) => [ru.instanceId, ru]));
  const phaseDef = CORE_RULES.phases.find((p) => p.id === battle.phase) ?? CORE_RULES.phases[0];
  const relevantStrats = getRelevantStratagems(battle, faction);

  const unitsInReserves = battle.liveUnits.filter(
    (u) => u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
  );
  const belowHalfUnits = battle.liveUnits.filter((u) => isBelowHalfStrength(u));
  const hiddenUnitsOnBoard = battle.liveUnits.filter(
    (u) =>
      u.deploymentStatus === 'board' &&
      (u.unitId === 'tau-stealth' ||
        u.unitId === 'tau-pathfinders' ||
        u.unitId === 'tau-ghostkeel' ||
        u.unitId === 'tau-shadowsun' ||
        u.unitId === 'tau-firesight')
  );
  const hasAdvAcq = battle.selectedDetachmentIds.includes('tau-advanced-acquisition');

  // Merge attached Leaders onto Bodyguard live cards
  const attachedByBodyguard = new Map<string, typeof battle.liveUnits>();
  for (const lu of battle.liveUnits) {
    if (lu.attachedToInstanceId) {
      const arr = attachedByBodyguard.get(lu.attachedToInstanceId) ?? [];
      arr.push(lu);
      attachedByBodyguard.set(lu.attachedToInstanceId, arr);
    }
  }
  const topLevelUnits = battle.liveUnits.filter((u) => !u.attachedToInstanceId);

  const observerIds = new Set(battle.ftgg.spottedTargets.map((s) => s.observerInstanceId));
  const anyMarkerlightSpot = battle.ftgg.spottedTargets.some((s) => s.hasMarkerlight);
  const montkaOn = battle.selectedDetachmentIds.includes('tau-montka') && battle.round <= 3;
  const kauyonOn = battle.selectedDetachmentIds.includes('tau-kauyon') && battle.round >= 3;

  const guardTouch = (fn: () => void) => {
    if (touchLocked) {
      notify('已開啟防誤觸鎖定，請先點擊上方解鎖按鈕');
      return;
    }
    fn();
  };

  // Single focused Coach instruction per phase & turn (for Novice Mode)
  const getCoachSingleAction = (): {
    stepTitle: string;
    detailZh: string;
    bigButtonLabel: string;
    onPrimaryClick: () => void;
  } => {
    if (battle.activeTurn === 'opponent') {
      if (battle.phase === 'command') {
        return {
          stepTitle: '對手指揮階段：先幫雙方各領 +1 核心 CP',
          detailZh: '第 11 版規則在雙方指揮階段都能各拿 1 點核心 CP。點下方按鈕幫我方 +1 CP 並前進至對手移動階段！',
          bigButtonLabel: '領取我方 +1 CP → 進入對手移動階段',
          onPrimaryClick: () => {
            adjustCp('mine', 1, '對手指揮階段 +1 核心 CP');
            adjustCp('opponent', 1, '對手 +1 CP');
            advancePhase();
          },
        };
      }
      if (battle.phase === 'movement') {
        return {
          stepTitle: '對手移動階段：留意「火力警戒」與「快速介入」',
          detailZh: '敵人走進 24" 內時可開 1 CP 火力警戒（噴火器自動命中！）；對手移動結束時可對預備隊用 1 CP 快速介入。',
          bigButtonLabel: '對手移動完成 → 進入對手射擊階段',
          onPrimaryClick: () => advancePhase(),
        };
      }
      if (battle.phase === 'shooting') {
        return {
          stepTitle: '對手射擊階段：記得 11 版掩體 (-1 BS) 與 15" 隱藏！',
          detailZh: '敵人打我方掩體內單位 BS 惡化 1；未開火步兵在地形內敵人要進到 15" 內才看得到！被打扣血可點開下方部隊活卡。',
          bigButtonLabel: '對手射擊完成 → 進入對手衝鋒階段',
          onPrimaryClick: () => advancePhase(),
        };
      }
      if (battle.phase === 'charge') {
        return {
          stepTitle: '對手衝鋒階段：先看對手擲 2D6 距離，再決定是否反制',
          detailZh: '11 版先擲 2D6 再選目標！若敵方衝進 24" 可開火力警戒，或用考雍「光子手雷」讓敵衝鋒 -2。',
          bigButtonLabel: '對手衝鋒完成 → 進入近戰階段',
          onPrimaryClick: () => advancePhase(),
        };
      }
      return {
        stepTitle: '對手近戰階段：全部聚攏 (Pile In) → 交替搏鬥 → 重整',
        detailZh: '近戰結算完畢後，按下按鈕即切換回我方回合！',
        bigButtonLabel: '結束對手回合 → 切換回我方回合',
        onPrimaryClick: () => advancePhase(),
      };
    }

    // My Turn
    if (battle.phase === 'command') {
      return {
        stepTitle: '指揮階段：現在先領 +1 CP，並檢查低於半數單位',
        detailZh:
          belowHalfUnits.length > 0
            ? `注意！目前有 ${belowHalfUnits.length} 支單位低於半數（${belowHalfUnits.map((u) => u.nameZh).join('、')}），記得擲 2D6 檢定戰鬥震懾（11 版震懾不會自動解除）。`
            : '目前沒有低於半數單位需要測震懾！直接點下方大按鈕領取 +1 核心 CP 並進入移動階段。',
        bigButtonLabel: '領取 +1 核心 CP → 進入移動階段',
        onPrimaryClick: () => {
          adjustCp('mine', 1, '我方指揮階段 +1 核心 CP');
          adjustCp('opponent', 1, '對手 +1 核心 CP');
          advancePhase();
        },
      };
    }
    if (battle.phase === 'movement') {
      return {
        stepTitle:
          battle.round >= 2 && unitsInReserves.length > 0
            ? `移動階段：記得讓預備隊 (${unitsInReserves.length} 隊) 增援降落！`
            : '移動階段：移動部隊、搶佔掩體與下車突擊',
        detailZh:
          '記得魔鬼魚突進後攻堅小隊依然可以下車！若想保住探路者／隱形戰鬥服的 15" 隱藏（Hidden），移動時留在地形內並先別開火。',
        bigButtonLabel: '全部移動完成 → 進入射擊階段 (開啟 FTGG)',
        onPrimaryClick: () => advancePhase(),
      };
    }
    if (battle.phase === 'shooting') {
      return {
        stepTitle: '射擊階段：先用下方 FTGG 標記敵人，再輪流引導開火！',
        detailZh:
          battle.ftgg.spottedTargets.length === 0
            ? '第一步：在下方青色 FTGG 面板選 1 支帶 MARKERLIGHT 的觀測單位標記敵人，就能讓其他單位 BS 改善 1 並無視掩體！'
            : `已標記 ${battle.ftgg.spottedTargets.length} 個目標！展開下方部隊活卡點「對標記目標開火 (Guided)」即可看到改善後的 BS。`,
        bigButtonLabel: '全部射擊結束 → 進入衝鋒階段',
        onPrimaryClick: () => advancePhase(),
      };
    }
    if (battle.phase === 'charge') {
      return {
        stepTitle: '衝鋒階段：鈦帝國通常跳過（克魯特／遠見除外）',
        detailZh: '若要衝鋒，11 版是先擲 2D6 距離再選定可達 2" 接戰範圍的目標。若不衝鋒直接按大按鈕進近戰！',
        bigButtonLabel: '衝鋒階段完成 → 進入近戰階段',
        onPrimaryClick: () => advancePhase(),
      };
    }
    return {
      stepTitle: '近戰階段與回合結束：結算搏鬥並記錄次要任務分數',
      detailZh: '全部合格單位先聚攏 (Pile In) → 交替搏鬥 → 重整 3"。完成後按下方按鈕交棒給對手！',
      bigButtonLabel: '結束我方回合 → 切換至對手回合',
      onPrimaryClick: () => advancePhase(),
    };
  };

  const coachAction = getCoachSingleAction();

  return (
    <div className="space-y-4">
      {toast && (
        <div className="fixed bottom-20 sm:bottom-6 right-4 z-50 tac-card tac-card-accent px-4 py-2.5 text-sm font-bold text-[var(--accent-gold)]">
          {toast}
        </div>
      )}

      {/* Top Sticky Round / Turn / Mode / 5-Phase Control Bar */}
      <section className="tac-card tac-card-accent p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-[var(--accent-gold)] text-black font-mono-hud font-black text-xs">
              第 {battle.round} / 5 回合
            </span>
            <span
              className={`px-2.5 py-1 rounded border font-black text-xs ${
                battle.activeTurn === 'mine'
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                  : 'border-red-500 bg-red-500/15 text-red-400'
              }`}
            >
              {battle.activeTurn === 'mine' ? '▶ 我方回合' : '⚠ 對手回合（反制模式）'}
            </span>
            <span className="font-mono-hud text-sm font-black text-[var(--accent-gold)]">
              我方 CP：{battle.myCp}
            </span>
            <span className="font-mono-hud text-xs text-[var(--text-muted)]">
              對手 CP：{battle.oppCp}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Novice Coach Mode Toggle */}
            <button
              type="button"
              onClick={() => setNoviceMode(!noviceMode)}
              className={`touch-btn px-3 py-1.5 rounded border text-xs font-black inline-flex items-center gap-1.5 cursor-pointer ${
                noviceMode
                  ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-black'
                  : 'border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              {noviceMode ? '新手教練模式：開' : '切換新手模式'}
            </button>

            <button
              type="button"
              onClick={() => setTouchLocked(!touchLocked)}
              aria-label={touchLocked ? '解除防誤觸鎖定' : '開啟防誤觸鎖定'}
              className={`touch-btn px-3 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                touchLocked
                  ? 'border-red-500 bg-red-500/15 text-red-400'
                  : 'border-[var(--border-main)] text-[var(--text-muted)]'
              }`}
            >
              {touchLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              {touchLocked ? '已鎖定' : '防誤觸'}
            </button>

            <button
              type="button"
              disabled={battleUndoStack.length === 0}
              onClick={() => {
                undoBattleStep();
                notify('已復原上一步操作');
              }}
              aria-label="復原上一步操作"
              className="touch-btn px-3 py-1.5 rounded border border-[var(--border-main)] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-35 hover:border-[var(--accent-cyan)] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> 復原 ({battleUndoStack.length})
            </button>

            {!noviceMode && (
              <button
                type="button"
                onClick={() => guardTouch(() => advancePhase())}
                className="touch-btn px-3.5 py-1.5 rounded bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center gap-1 hover:brightness-110 cursor-pointer"
              >
                <Play className="w-4 h-4" /> 下一階段
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                archiveCurrentBattle();
                notify('已封存戰報並切換至戰報頁面！');
              }}
              className="touch-btn px-3 py-1.5 rounded border border-emerald-500/60 bg-emerald-500/15 text-emerald-400 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Trophy className="w-4 h-4" /> 結算戰報
            </button>
          </div>
        </div>

        {/* 5-Phase Ribbon (>= 44px touch height) */}
        <div className="grid grid-cols-5 gap-1.5">
          {PHASE_ORDER.map((pid) => {
            const p = CORE_RULES.phases.find((x) => x.id === pid)!;
            const active = battle.phase === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => guardTouch(() => setPhaseDirect(pid))}
                className={`min-h-[44px] py-2 px-1 rounded border text-center transition cursor-pointer ${
                  active
                    ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] font-black'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)]'
                }`}
              >
                <div className="text-xs leading-tight">{p.nameZh}</div>
              </button>
            );
          })}
        </div>

        {/* NOVICE COACH MODE: "Do this 1 thing right now" Hero Card */}
        {noviceMode ? (
          <div className="rounded-lg border-2 border-[var(--accent-gold)] bg-[var(--bg-inset)] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-hud text-[var(--accent-cyan)]">
              <GraduationCap className="w-4 h-4" />
              <span>新手教練引導 // 現在只要做這 1 件事</span>
            </div>
            <div className="text-lg font-black text-[var(--accent-gold)] leading-snug">
              {coachAction.stepTitle}
            </div>
            <p className="text-sm leading-relaxed">{coachAction.detailZh}</p>

            {/* Movement Round 2/3 Reserves Quick Landing inside Novice Card */}
            {battle.phase === 'movement' &&
              battle.activeTurn === 'mine' &&
              battle.round >= 2 &&
              unitsInReserves.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {unitsInReserves.map((ru) => (
                    <button
                      key={ru.instanceId}
                      type="button"
                      onClick={() =>
                        guardTouch(() =>
                          updateLiveUnit(ru.instanceId, { deploymentStatus: 'board' })
                        )
                      }
                      className="touch-btn px-3.5 py-2 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-black cursor-pointer"
                    >
                      🚀 讓「{ru.nameZh}」降落進場
                    </button>
                  ))}
                </div>
              )}

            <button
              type="button"
              onClick={() => guardTouch(coachAction.onPrimaryClick)}
              className="w-full min-h-[52px] px-5 py-3 rounded-lg bg-[var(--accent-gold)] text-black font-black text-base inline-flex items-center justify-center gap-2 hover:brightness-110 transition cursor-pointer"
            >
              <Play className="w-5 h-5" />
              {coachAction.bigButtonLabel}
            </button>
          </div>
        ) : (
          /* VETERAN MODE: Full Anti-Miss Checklist */
          <div className="tac-inset p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--accent-cyan)]">
                {phaseDef.nameZh}防漏檢查清單
              </span>
              {battle.phase === 'command' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => guardTouch(() => adjustCp('mine', 1, '指揮階段 +1 核心 CP'))}
                    className="touch-btn px-3.5 py-1.5 rounded bg-[var(--accent-cyan)] text-black font-black text-xs cursor-pointer"
                  >
                    我方 +1 CP
                  </button>
                  <button
                    type="button"
                    onClick={() => guardTouch(() => adjustCp('opponent', 1, '對手 +1 CP'))}
                    className="touch-btn px-3 py-1.5 rounded border border-[var(--border-strong)] text-xs font-bold cursor-pointer"
                  >
                    對手 +1 CP
                  </button>
                </div>
              )}
            </div>

            <ul className="space-y-1 text-xs">
              {(battle.activeTurn === 'mine' ? phaseDef.myChecklist : phaseDef.oppChecklist).map(
                (line) => (
                  <li key={line} className="flex items-start gap-1.5">
                    <span className="text-[var(--accent-gold)]">▸</span>
                    <RuleText text={line} />
                  </li>
                )
              )}
            </ul>

            {battle.phase === 'movement' &&
              battle.activeTurn === 'mine' &&
              battle.round >= 2 &&
              unitsInReserves.length > 0 && (
                <div
                  className={`rounded border p-2.5 space-y-2 ${
                    battle.round >= 3
                      ? 'border-red-500 bg-red-500/15 text-red-300'
                      : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-black">
                    <Rocket className="w-4 h-4" />
                    {battle.round >= 3
                      ? `⚠ 第 3 回合最後期限！尚有 ${unitsInReserves.length} 支預備隊未進場，本回合未降落將直接全滅！`
                      : `增援降落提醒：第 ${battle.round} 回合有 ${unitsInReserves.length} 支單位位於預備隊 / 深打`}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {unitsInReserves.map((ru) => (
                      <button
                        key={ru.instanceId}
                        type="button"
                        onClick={() =>
                          guardTouch(() =>
                            updateLiveUnit(ru.instanceId, { deploymentStatus: 'board' })
                          )
                        }
                        className="touch-btn px-3 py-1.5 rounded bg-black/35 border border-current text-xs font-bold cursor-pointer"
                      >
                        降落進場：{ru.nameZh}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}
      </section>

      {/* 11th Edition Hidden / Detection Range Reminder in Shooting Phase */}
      {battle.phase === 'shooting' && hiddenUnitsOnBoard.length > 0 && (
        <section className="rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] p-3.5 text-xs sm:text-sm space-y-1">
          <div className="font-black text-[var(--accent-cyan)] flex items-center gap-1.5">
            <Eye className="w-4 h-4" /> 第 11 版「隱藏 (Hidden)／偵測距離」提醒
          </div>
          <p className="leading-relaxed">
            場上潛行相關單位（<b>{hiddenUnitsOnBoard.map((u) => u.nameZh).join('、')}</b>）：留在輕型／密集地形且未開火可維持 <b>15&quot; 偵測距離</b>（隔密集地形臥倒 <b>12&quot;</b>）。
            {hasAdvAcq ? (
              <span className="text-[var(--accent-gold)] font-bold">
                {' '}★ 已啟用先進偵察核心隊 (Advanced Acquisition Cadre)：探路者與隱形戰鬥服射擊不破隱！
              </span>
            ) : (
              <span> 若這階段選擇開火，記得會暫時解除隱藏狀態！</span>
            )}
          </p>
        </section>
      )}

      {/* Auto-Expanding Faction Exclusive Shooting Phase Plugin Widget (e.g. T'au FTGG Wizard) */}
      {battle.phase === 'shooting' &&
        battle.activeTurn === 'mine' &&
        (() => {
          const ShootingPluginWidget = getFactionShootingWidget(battle.factionId);
          return ShootingPluginWidget ? <ShootingPluginWidget /> : null;
        })()}

      {/* Novice Mode Collapsible Toggles for Secondary Info */}
      {noviceMode && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setNoviceShowUnits((v) => !v)}
            className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
          >
            <span>部隊活卡與扣血 ({topLevelUnits.length})</span>
            {noviceShowUnits ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setNoviceShowStrats((v) => !v)}
            className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
          >
            <span>本階段可用計謀 ({relevantStrats.length})</span>
            {noviceShowStrats ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setNoviceShowLogs((v) => !v)}
            className="touch-btn tac-card px-4 py-2.5 flex items-center justify-between text-xs font-black cursor-pointer"
          >
            <span>實戰事件流 ({battle.logs.length})</span>
            {noviceShowLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Main 2-Column Battle Workspace (or collapsed sections in Novice Mode) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: Live Unit Cards (Merged Leader + Bodyguard) */}
        {(!noviceMode || noviceShowUnits) && (
          <div className={noviceMode && !noviceShowStrats && !noviceShowLogs ? 'lg:col-span-12 space-y-3' : 'lg:col-span-7 space-y-3'}>
            {topLevelUnits.map((lu) => {
              const ds = unitMap.get(lu.unitId);
              const ru = rosterUnitMap.get(lu.instanceId);
              const synth = ds && ru ? resolveUnitLoadout(ds, ru) : null;
              const attachedLeaders = attachedByBodyguard.get(lu.instanceId) ?? [];
              const belowHalf = isBelowHalfStrength(lu);
              const damaged = isDamagedVehicle(lu, ds?.stats.damagedThreshold);
              const destroyed = lu.deploymentStatus === 'destroyed';
              const isObserver = observerIds.has(lu.instanceId);
              const isGuided = battle.ftgg.guidedUnitIds.includes(lu.instanceId);
              const canToggleGuided =
                battle.phase === 'shooting' &&
                battle.activeTurn === 'mine' &&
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

              return (
                <div
                  key={lu.instanceId}
                  className={`tac-card p-3.5 space-y-3 transition ${
                    destroyed
                      ? 'opacity-45 grayscale'
                      : belowHalf || damaged
                        ? 'border-red-500 ring-1 ring-red-500/60'
                        : isGuided
                          ? 'border-[var(--accent-cyan)] ring-1 ring-[var(--accent-cyan)]/50'
                          : ''
                  }`}
                >
                  {/* Merged Leader Buff Banner */}
                  {attachedLeaders.map((ldr) => {
                    const ldrDs = unitMap.get(ldr.unitId);
                    return (
                      <div
                        key={ldr.instanceId}
                        className="rounded border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] px-2.5 py-2 text-xs space-y-1"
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
                        {ldrDs?.abilities[0] && (
                          <div className="text-xs">
                            <RuleText text={ldrDs.abilities[0].textZh ?? ldrDs.abilities[0].textEn} />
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
                        {belowHalf && (
                          <span className="px-2 py-0.5 rounded bg-red-600 text-white font-black">
                            低於半數（需震懾檢定）
                          </span>
                        )}
                        {damaged && (
                          <span className="px-2 py-0.5 rounded bg-red-600 text-white font-black">
                            受損降檔：{ds?.stats.damagedText}
                          </span>
                        )}
                        {lu.stratagemLockedThisPhase && (
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400 text-amber-300 font-bold">
                            🔒 本階段已受計謀影響
                          </span>
                        )}
                        {isObserver && (
                          <span className="px-2 py-0.5 rounded bg-[var(--accent-cyan)] text-black font-black">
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
                        <div key={b} className="text-xs font-bold text-emerald-400 mt-0.5">
                          🛡 {b}
                        </div>
                      ))}
                    </div>

                    {/* Single-hand >= 44px Wound / Model Steppers */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => guardTouch(() => adjustUnitWounds(lu.instanceId, -1))}
                        className="touch-btn rounded border border-red-500/60 bg-red-500/15 text-red-400 hover:bg-red-500 hover:text-white flex items-center justify-center font-black cursor-pointer"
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
                        className="touch-btn rounded border border-emerald-500/60 bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500 hover:text-black flex items-center justify-center font-black cursor-pointer"
                        aria-label={`回復 ${lu.nameZh} 1 血`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Action & Status Switches (ALL >= 44px touch targets!) */}
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        guardTouch(() =>
                          updateLiveUnit(lu.instanceId, { isBattleShocked: !lu.isBattleShocked })
                        )
                      }
                      className={`min-h-[44px] px-3 py-2 rounded border font-bold cursor-pointer ${
                        lu.isBattleShocked
                          ? 'border-red-500 bg-red-600 text-white'
                          : 'border-[var(--border-main)] text-[var(--text-muted)]'
                      }`}
                    >
                      <ShieldAlert className="w-4 h-4 inline mr-1" />
                      {lu.isBattleShocked ? '震懾中 (OC 0 · 手動解除)' : '戰鬥震懾'}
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
                        className={`min-h-[44px] px-3 py-2 rounded border font-bold cursor-pointer ${
                          lu[field]
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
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
                        className={`ml-auto min-h-[44px] px-3.5 py-2 rounded border font-black cursor-pointer inline-flex items-center gap-1.5 ${
                          isGuided
                            ? 'border-[var(--accent-cyan)] bg-[var(--accent-cyan)] text-black'
                            : 'border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)]'
                        }`}
                      >
                        <Crosshair className="w-4 h-4" />
                        {isGuided ? '引導開火中 (BS改善1)' : '對標記目標開火 (Guided)'}
                      </button>
                    )}
                  </div>

                  {/* Once-Per-Battle Abilities Strikethrough Switches */}
                  {onceAbilities.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-main)]">
                      <span className="text-xs text-[var(--text-muted)]">每場限一次：</span>
                      {onceAbilities.map((ab) => {
                        const spent = lu.usedOncePerBattle.includes(ab);
                        return (
                          <button
                            key={ab}
                            type="button"
                            onClick={() => guardTouch(() => toggleOncePerBattle(lu.instanceId, ab))}
                            className={`min-h-[44px] px-3 py-1.5 rounded border text-xs font-bold cursor-pointer ${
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

                  {/* Shooting Phase Live Weapon Strip: EQUIPPED ONLY + Collapsible "More" */}
                  {battle.phase === 'shooting' && synth && !destroyed && (
                    <div className="tac-inset p-3 space-y-2">
                      {isGuided && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[var(--accent-cyan)]">
                          <Sparkles className="w-4 h-4" />
                          <span>FTGG 引導生效：BS 改善 1</span>
                          {anyMarkerlightSpot && <KeywordPill label="IGNORES COVER" highlight="cyan" />}
                          {extraDetKeywords.map((kw) => (
                            <KeywordPill key={kw} label={kw} highlight="gold" />
                          ))}
                        </div>
                      )}
                      <div className="text-xs font-bold text-[var(--text-muted)]">實際配備遠程武器：</div>
                      <div className="space-y-1.5">
                        {synth.rangedWeapons.map(({ weapon: w, equippedCount }) => {
                          const displayBs = isGuided ? improveSkillDisplay(w.skill) : w.skill;
                          return (
                            <div
                              key={w.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 border-b border-[var(--border-main)]/60 last:border-b-0"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-sm">
                                  {w.nameZh ?? w.nameEn}{' '}
                                  <span className="font-mono-hud text-[var(--accent-cyan)]">
                                    ×{equippedCount}
                                  </span>
                                </span>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {w.keywords.map((kw) => (
                                    <KeywordPill key={kw} label={kw} />
                                  ))}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 font-mono-hud shrink-0">
                                <span>{w.range}</span>
                                <span className="text-[var(--accent-gold)] font-bold">A{w.attacks}</span>
                                <span
                                  className={
                                    isGuided && displayBs !== w.skill
                                      ? 'text-[var(--accent-cyan)] font-black'
                                      : ''
                                  }
                                >
                                  {isGuided && displayBs !== w.skill
                                    ? `${w.skill}→${displayBs}`
                                    : displayBs}
                                </span>
                                <span>S{w.strength}</span>
                                <span>AP{w.ap}</span>
                                <span className="font-bold">D{w.damage}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCalculatorWithWeapon({
                                      weapon: w,
                                      weaponCount: equippedCount,
                                      unitNameZh: lu.nameZh,
                                      isGuided,
                                      observerHasMarkerlight: anyMarkerlightSpot,
                                    })
                                  }
                                  aria-label={`試算 ${w.nameZh ?? w.nameEn}`}
                                  className="touch-btn px-2.5 rounded border border-[var(--border-main)] hover:border-[var(--accent-gold)] text-[var(--accent-gold)] inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Calculator className="w-4 h-4" />
                                  <span>試算</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Collapsible "More" for unequipped optional weapons */}
                      {synth.unequippedRangedWeapons.length > 0 && (
                        <div className="pt-1 border-t border-[var(--border-main)]/60">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedMoreWeapons((prev) => ({
                                ...prev,
                                [lu.instanceId]: !prev[lu.instanceId],
                              }))
                            }
                            className="min-h-[40px] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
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
                                    {uw.range} A{uw.attacks} {uw.skill} S{uw.strength} AP{uw.ap} D{uw.damage}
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
            })}
          </div>
        )}

        {/* RIGHT COLUMN: Phase-Aware Stratagems + Battle Log */}
        {(!noviceMode || noviceShowStrats || noviceShowLogs) && (
          <div className={noviceMode && !noviceShowUnits ? 'lg:col-span-12 space-y-4' : 'lg:col-span-5 space-y-4'}>
            {(!noviceMode || noviceShowStrats) && (
              <div className="tac-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-hud font-black uppercase tracking-wider text-[var(--accent-gold)]">
                    <Flame className="w-4 h-4" />
                    {battle.activeTurn === 'opponent'
                      ? `反制模式：${phaseDef.nameZh}可用計謀 (${relevantStrats.length})`
                      : `${phaseDef.nameZh}合法計謀 (${relevantStrats.length})`}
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
                  {relevantStrats.map((st) => (
                    <div
                      key={st.id}
                      className={`tac-inset p-3 space-y-2 text-xs ${
                        st.isCounterPlay && battle.activeTurn === 'opponent'
                          ? 'border-red-500/50'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-sm text-[var(--accent-gold)]">
                            {st.nameZh ?? st.nameEn}
                          </span>
                          <span className="ml-1.5 text-xs font-mono-hud text-[var(--text-muted)]">
                            {st.nameEn}
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[var(--accent-gold)] text-black font-mono-hud font-black shrink-0">
                          {st.cp} CP
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">
                        時機：{st.whenZh ?? st.whenEn}
                      </div>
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
                        className="w-full min-h-[44px] py-2 rounded border border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-black font-black text-xs transition cursor-pointer"
                      >
                        發動計謀（-{st.cp} CP 並鎖定目標單位）
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(!noviceMode || noviceShowLogs) && (
              <div className="tac-card p-3.5 space-y-2">
                <div className="text-xs font-hud font-bold uppercase text-[var(--accent-cyan)] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> 實戰事件流 ({battle.logs.length})
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
                  {battle.logs.map((l) => (
                    <div key={l.id} className="tac-inset px-2.5 py-2">
                      <div className="text-xs font-mono-hud text-[var(--text-muted)] flex justify-between">
                        <span>
                          R{l.round} · {l.turn === 'mine' ? '我方' : '對手'} · {l.phase}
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
    </div>
  );
};
