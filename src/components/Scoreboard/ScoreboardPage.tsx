import React, { useEffect, useMemo, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import {
  AlertTriangle,
  Check,
  Coins,
  Lock,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { calculateScoreTotals, isRound1PrimaryLocked } from '../../core/battle-engine.ts';
import { canRedrawFree } from '../../core/secondary-deck.ts';
import { roundVpCap } from '../../core/round-score.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import {
  canDiscardForCp,
  getAllSecondaryVp,
  getSecondaryVpSummaryZh,
  hasDrawnSecondariesThisTurn,
} from '../../core/secondary-deck.ts';
import {
  ALL_OPPONENT_OPTIONS,
  CUSTOM_OPPONENT_VALUE,
  FIXED_SECONDARY_CATALOG,
  getSecondaryObjectiveMeta,
  OPPONENT_FACTION_GROUPS,
} from '../../data/battle-presets.ts';
import { useAppStore } from '../../store/useAppStore.ts';

interface ScoreboardPageProps {
  embedded?: boolean;
}

export const ScoreboardPage: React.FC<ScoreboardPageProps> = ({ embedded = false }) => {
  const {
    activeFactionId,
    noviceMode,
    switchUiMode,
    battle: storeBattle,
    roster,
    updateRoundScore,
    updateBattleWithUndo,
    setSecondaryMode,
    toggleFixedSecondary,
    drawTurnSecondaries,
    replaceSecondary,
    discardSecondaryForCp,
    discardOppSecondaryForCp,
    scoreSecondaryCard,
    adjustCp,
    archiveCurrentBattle,
    startQuickBattle,
    resetCurrentBattle,
    showToast,
  } = useAppStore();

  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [editingOpponent, setEditingOpponent] = useState(false);
  const [customOppDraft, setCustomOppDraft] = useState('');

  useBackStep(confirmResetOpen, () => setConfirmResetOpen(false));
  useBackStep(confirmEndOpen, () => setConfirmEndOpen(false));
  useEffect(() => {
    if (!confirmEndOpen && !confirmResetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmEndOpen(false);
        setConfirmResetOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmEndOpen, confirmResetOpen]);

  // Strictly isolate Scoreboard to the active host faction (while supporting single-device A↔B perspective switching)
  const battle =
    storeBattle && (storeBattle.hostFactionId ?? storeBattle.factionId) === activeFactionId
      ? storeBattle
      : null;

  const factionConfig = useMemo(
    () => getFactionConfig(battle?.factionId ?? activeFactionId),
    [battle?.factionId, activeFactionId]
  );

  const showNotice = (text: string, kind: 'info' | 'warn' = 'info') => {
    showToast(text, kind === 'warn' ? 'warn' : 'success', 3600);
  };

  if (!battle) {
    if (embedded) return null;
    return (
      <div className="tac-card tac-card-accent p-8 text-center space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-bg)] text-xs font-mono-hud font-bold text-[var(--accent-gold)]">
          {factionConfig.nameZh} · {factionConfig.nameEn}
        </div>
        <div className="text-base font-black text-[var(--accent-gold)]">
          目前無進行中的【{factionConfig.nameZh}】計分對戰
        </div>
        <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
          將依據目前【{factionConfig.nameZh}】軍表「{roster.name}」建立獨立計分板與 CP 流水紀錄，不會影響其他陣營的進行中對戰。
        </p>
        <button
          type="button"
          onClick={startQuickBattle}
          className="touch-btn px-5 py-2.5 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-sm cursor-pointer"
        >
          快速啟動【{factionConfig.nameZh}】計分板
        </button>
      </div>
    );
  }

  const totals = calculateScoreTotals(battle);
  const secondaryMode = battle.secondaryMode ?? 'tactical';
  const drawnThisTurn = hasDrawnSecondariesThisTurn(battle);
  const extraCpUsedThisRound = !canDiscardForCp(battle);
  const oppExtraCpUsedThisRound = battle.oppCpDiscardRound === battle.round;
  const isKnownOpponent = ALL_OPPONENT_OPTIONS.some((o) => o.value === battle.opponentFaction);
  const opponentSelectValue = isKnownOpponent ? battle.opponentFaction : CUSTOM_OPPONENT_VALUE;

  const opponentEditorNode = !editingOpponent ? (
    <button
      type="button"
      onClick={() => {
        setCustomOppDraft(isKnownOpponent ? '' : battle.opponentFaction);
        setEditingOpponent(true);
      }}
      title="點擊直接更換對手陣營（無須退回開局精靈）"
      className="inline-flex items-center gap-1.5 text-xs font-mono-hud text-red-400 hover:text-red-300 px-2 py-0.5 rounded-lg border border-transparent hover:border-red-400/40 hover:bg-red-500/10 transition cursor-pointer"
    >
      <span>對手：{battle.opponentFaction || '未指定對手'}</span>
      <Pencil className="w-3 h-3 shrink-0" />
    </button>
  ) : (
    <div className="space-y-1.5 text-left md:text-right">
      <div className="inline-flex items-center gap-1 w-full md:justify-end">
        <select
          aria-label="更換對手陣營"
          value={opponentSelectValue}
          onChange={(e) => {
            const val = e.target.value;
            if (val === CUSTOM_OPPONENT_VALUE) {
              setCustomOppDraft(isKnownOpponent ? '' : battle.opponentFaction);
            } else {
              updateBattleWithUndo((b) => ({ ...b, opponentFaction: val }));
              setEditingOpponent(false);
              showNotice(`已更換對手陣營為「${val}」`, 'info');
            }
          }}
          className="tac-input px-2 py-1 text-xs font-bold max-w-[220px]"
        >
          {OPPONENT_FACTION_GROUPS.map((grp) => (
            <optgroup key={grp.groupId} label={grp.labelZh}>
              {grp.options.map((opt) => (
                <option key={opt.id} value={opt.value}>
                  {opt.labelZh} ({opt.labelEn})
                </option>
              ))}
            </optgroup>
          ))}
          <option value={CUSTOM_OPPONENT_VALUE}>其他（自訂輸入）</option>
        </select>
        <button
          type="button"
          onClick={() => setEditingOpponent(false)}
          aria-label="關閉更換對手陣營"
          className="p-1 rounded-lg border border-[var(--border-main)] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {opponentSelectValue === CUSTOM_OPPONENT_VALUE && (
        <div className="flex items-center gap-1 md:justify-end">
          <input
            type="text"
            value={customOppDraft}
            onChange={(e) => setCustomOppDraft(e.target.value)}
            placeholder="輸入自訂對手陣營..."
            className="tac-input px-2 py-1 text-xs w-40"
          />
          <button
            type="button"
            onClick={() => {
              const clean = customOppDraft.trim();
              if (!clean) return;
              updateBattleWithUndo((b) => ({ ...b, opponentFaction: clean }));
              setEditingOpponent(false);
              showNotice(`已更新對手陣營為「${clean}」`, 'info');
            }}
            className="px-2 py-1 rounded-lg bg-[var(--accent-gold)] text-[var(--bg-page)] text-xs font-black cursor-pointer"
          >
            套用
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Standalone-only Sample Banner & 100-Point Header (omitted when embedded inside Battle HUD to avoid duplicate controls) */}
      {!embedded && battle.isSample && (
        <div className="rounded-xl border border-amber-400/60 bg-amber-500/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-300">
            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black text-[11px] font-black">
              [範例]
            </span>
            <span>目前計分板為示範對戰進度，非正式對局紀錄。</span>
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

      {embedded ? (
        /* Embedded Compact Breakdown + Opponent Switcher Strip */
        <div className="tac-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="font-mono-hud">
              <span className="font-black text-[var(--accent-gold)]">
                我方 {totals.myTotal}/100 VP
              </span>
              <span className="text-[var(--text-muted)] ml-2">
                主要 {totals.myPrimary}/{totals.primaryCap} · 次要 {totals.mySecondary}/{totals.secondaryCap} · 塗裝{' '}
                {battle.myPaintedBonus ? 10 : 0}
              </span>
            </div>
            <div className="font-mono-hud">
              <span className="font-black text-[var(--text-main)]">
                對手 {totals.oppTotal}/100 VP
              </span>
              <span className="text-[var(--text-muted)] ml-2">
                主要 {totals.oppPrimary}/{totals.primaryCap} · 次要 {totals.oppSecondary}/{totals.secondaryCap} · 塗裝{' '}
                {battle.oppPaintedBonus ? 10 : 0}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {opponentEditorNode}
            {!noviceMode && (
              <button
                type="button"
                onClick={() => {
                  const res = discardOppSecondaryForCp();
                  showNotice(res.message, res.cpGranted ? 'info' : 'warn');
                }}
                className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                  oppExtraCpUsedThisRound
                    ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                    : 'border-red-400/50 bg-red-500/10 text-red-400 hover:bg-red-500/20'
                }`}
                title="記錄對手在自己回合結束棄牌換 1 CP（每回合 1 次）"
              >
                <RefreshCw className="w-3 h-3" />
                {oppExtraCpUsedThisRound ? '對手棄牌 CP 已換過' : '對手棄牌換 +1 CP'}
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Standalone 100-Point Summary Banner + Bidirectional CP Controls for Both Sides */
        <section className="tac-card tac-card-accent p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <div className="text-center md:text-left space-y-1">
            <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">
              我方 {factionConfig.nameZh} ({factionConfig.nameEn.toUpperCase()})
            </div>
            <div className="text-4xl font-black font-mono-hud text-[var(--accent-gold)]">
              {totals.myTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              主要 {totals.myPrimary}/{totals.primaryCap} · 次要 {totals.mySecondary}/{totals.secondaryCap} · 塗裝 {battle.myPaintedBonus ? 10 : 0}
            </div>
            {(totals.myPrimaryOverflow || totals.mySecondaryOverflow) && (
              <div className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                {totals.myPrimaryOverflow && `主要原 ${totals.myPrimaryRaw}（已達上限，溢位不計）`}
                {totals.myPrimaryOverflow && totals.mySecondaryOverflow && ' · '}
                {totals.mySecondaryOverflow && `次要原 ${totals.mySecondaryRaw}（已達上限，溢位不計）`}
              </div>
            )}
          </div>

          {/* Center: Battle Round Badge + Bidirectional CP Controls + Actions */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {battle.isSample && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[11px] font-black">
                  [範例]
                </span>
              )}
              <span className="px-3 py-1 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-xs font-mono-hud font-bold text-[var(--text-main)]">
                第 {battle.round} / 5 戰輪 · {battle.activeTurn === 'mine' ? '我方回合' : '對手回合'}
              </span>
            </div>

            <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2 w-full max-w-xs">
              <div className="tac-inset px-2 py-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  aria-label="我方 CP 減 1"
                  disabled={battle.myCp <= 0}
                  onClick={() => adjustCp('mine', -1, '計分板手動調整 -1 CP')}
                  className="w-11 h-11 rounded-lg border border-[var(--border-main)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="text-center leading-tight">
                  <div className="text-[11px] text-[var(--accent-cyan)] font-bold">我方 CP</div>
                  <div className="font-mono-hud text-sm font-black">{battle.myCp}</div>
                </div>
                <button
                  type="button"
                  aria-label="我方 CP 加 1"
                  onClick={() => adjustCp('mine', 1, '計分板手動調整 +1 CP')}
                  className="w-11 h-11 rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="tac-inset px-2 py-1.5 flex items-center justify-between gap-1">
                <button
                  type="button"
                  aria-label="對手 CP 減 1"
                  disabled={battle.oppCp <= 0}
                  onClick={() => adjustCp('opponent', -1, '對手 CP -1')}
                  className="w-11 h-11 rounded-lg border border-[var(--border-main)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="text-center leading-tight">
                  <div className="text-[11px] text-red-400 font-bold">對手 CP</div>
                  <div className="font-mono-hud text-sm font-black">{battle.oppCp}</div>
                </div>
                <button
                  type="button"
                  aria-label="對手 CP 加 1"
                  onClick={() => adjustCp('opponent', 1, '對手 CP +1')}
                  className="w-11 h-11 rounded-lg border border-red-400/50 bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {!noviceMode && (
                <button
                  type="button"
                  onClick={() => {
                    const res = discardOppSecondaryForCp();
                    showNotice(res.message, res.cpGranted ? 'info' : 'warn');
                  }}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                    oppExtraCpUsedThisRound
                      ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                      : 'border-red-400/50 bg-red-500/10 text-red-400 hover:bg-red-500/20'
                  }`}
                  title="記錄對手在自己回合結束棄牌換 1 CP（每回合 1 次）"
                >
                  <RefreshCw className="w-3 h-3" />
                  {oppExtraCpUsedThisRound ? '對手棄牌 CP 已換過' : '對手棄牌換 +1 CP'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="min-h-[34px] px-2.5 py-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-red-400 hover:border-red-500/50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition"
              >
                <RotateCcw className="w-3 h-3" /> {battle.isSample ? '清空範例' : '重開對戰'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmEndOpen(true)}
                className="min-h-[34px] px-3.5 py-1 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" /> 結束並產戰報
              </button>
            </div>
          </div>

          {/* Right: Clickable Opponent Faction + Score */}
          <div className="text-center md:text-right space-y-1">
            {opponentEditorNode}

            <div className="text-4xl font-black font-mono-hud text-[var(--text-main)]">
              {totals.oppTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              主要 {totals.oppPrimary}/{totals.primaryCap} · 次要 {totals.oppSecondary}/{totals.secondaryCap} · 塗裝 {battle.oppPaintedBonus ? 10 : 0}
            </div>
            {(totals.oppPrimaryOverflow || totals.oppSecondaryOverflow) && (
              <div className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                {totals.oppPrimaryOverflow && `主要原 ${totals.oppPrimaryRaw}（已達上限，溢位不計）`}
                {totals.oppPrimaryOverflow && totals.oppSecondaryOverflow && ' · '}
                {totals.oppSecondaryOverflow && `次要原 ${totals.oppSecondaryRaw}（已達上限，溢位不計）`}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Secondary Objectives: Tactical / Fixed Switcher + Conditions + Quick Score + Guardrails */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-[var(--accent-gold)]">
              次要任務（單回合上限 15 VP · 總上限 {totals.secondaryCap} VP）
            </div>
            <div className="mt-1.5 flex items-center gap-2 max-w-xs">
              <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-inset)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((totals.mySecondary / Math.max(1, totals.secondaryCap)) * 100))}%`,
                    backgroundColor: 'var(--faction-primary)',
                  }}
                />
              </div>
              <span className="text-xs font-mono-hud font-bold text-[var(--text-main)] shrink-0 tabular-nums">
                {totals.mySecondary} / {totals.secondaryCap} VP
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-1">
              {noviceMode
                ? '每回合抽 2 張，沒完成的可以留著；完成條件後點擊下方按鈕直接計入當前回合分數。'
                : `每回合抽 2 張，沒完成的可保留；我方回合結束可棄牌換 1 CP（本回合${extraCpUsedThisRound ? '已換過' : '還沒換'}）`}
            </div>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-main)] text-xs">
            <button
              type="button"
              onClick={() => setSecondaryMode('tactical')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                secondaryMode === 'tactical'
                  ? 'bg-[var(--bg-surface-2)] text-[var(--accent-cyan)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              戰術模式（隨機抽牌）
            </button>
            <button
              type="button"
              onClick={() => setSecondaryMode('fixed')}
              className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                secondaryMode === 'fixed'
                  ? 'bg-[var(--bg-surface-2)] text-[var(--accent-gold)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              固定模式（自選 2 張）
            </button>
          </div>
        </div>

        {/* Tactical Mode Controls */}
        {secondaryMode === 'tactical' ? (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={drawnThisTurn}
                onClick={drawTurnSecondaries}
                className={`touch-btn px-3.5 py-2 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 transition ${
                  drawnThisTurn
                    ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                    : 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] cursor-pointer'
                }`}
              >
                <Shuffle className="w-4 h-4" /> {drawnThisTurn ? '本回合已抽 2 張' : '抽 2 張次要任務牌'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {battle.activeSecondaries.length === 0 ? (
                <div className="md:col-span-2 tac-inset p-4 text-xs text-[var(--text-muted)] text-center">
                  手上沒有次要任務，指揮階段按「抽 2 張次要任務牌」。
                </div>
              ) : (
                battle.activeSecondaries.map((sec) => {
                  const meta = getSecondaryObjectiveMeta(sec);
                  if (!meta) return null;
                  return (
                    <div key={sec} className="tac-inset p-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-sm text-[var(--text-main)]">{sec}</div>
                          <div className="text-[11px] text-[var(--status-info-text)] font-bold mt-0.5">
                            得分：{getSecondaryVpSummaryZh(battle, meta)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateBattleWithUndo((b) => ({
                              ...b,
                              activeSecondaries: b.activeSecondaries.filter((x) => x !== sec),
                            }))
                          }
                          aria-label={`移除次要任務 ${sec}`}
                          className="min-h-[44px] min-w-[44px] -m-2 inline-flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {meta.conditionZh}
                      </p>
                      {meta.actionZh && (
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">動作：{meta.actionZh}</p>
                      )}

                      {canRedrawFree(battle, sec) && (
                        <button
                          type="button"
                          data-testid="classic-free-redraw"
                          onClick={() => replaceSecondary(sec, 'free')}
                          className="w-full min-h-[44px] px-3 rounded-xl border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-black cursor-pointer"
                        >
                          {meta.freeRedraw?.labelZh}
                        </button>
                      )}

                      {/* 1-Tap Score into Current Round + Discard for CP */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[var(--border-main)]">
                        <div className="flex flex-wrap items-center gap-1">
                          {getAllSecondaryVp(battle, meta).map((vp) => (
                            <button
                              key={vp}
                              type="button"
                              onClick={() => {
                                scoreSecondaryCard(sec, vp, true);
                                showNotice(`已計入 R${battle.round} 次要 +${vp} VP 並完成「${sec}」`, 'info');
                              }}
                              className="min-h-[44px] px-3 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-xs font-black cursor-pointer"
                            >
                              計 +{vp} VP
                            </button>
                          ))}
                        </div>
                        {!noviceMode && (
                          <button
                            type="button"
                            onClick={() => {
                              const res = discardSecondaryForCp(sec);
                              showNotice(res.message, res.cpGranted ? 'info' : 'warn');
                            }}
                            className={`min-h-[44px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                              extraCpUsedThisRound
                                ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                                : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {extraCpUsedThisRound ? '棄牌（CP 已換過）' : '棄牌換 +1 CP'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          /* Fixed Mode: Pick 2 Fixed Secondaries + Quick Score into Current Round */
          <div className="space-y-3">
            {battle.activeSecondaries.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {battle.activeSecondaries.map((sec) => {
                  const meta = getSecondaryObjectiveMeta(sec);
                  if (!meta) return null;
                  return (
                    <div
                      key={sec}
                      className="rounded-xl border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]/40 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-sm">{sec}</div>
                          <div className="text-[11px] font-bold text-[var(--status-info-text)]">
                            {getSecondaryVpSummaryZh(battle, meta)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFixedSecondary(sec)}
                          className="text-xs font-bold text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                        >
                          取消選取
                        </button>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">{meta.conditionZh}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {getAllSecondaryVp(battle, meta).map((vp) => (
                          <button
                            key={vp}
                            type="button"
                            onClick={() => {
                              scoreSecondaryCard(sec, vp, false);
                              showNotice(`已將「${sec}」+${vp} VP 記入第 ${battle.round} 回合次要分數`, 'info');
                            }}
                            className="min-h-[44px] px-3 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-xs font-black cursor-pointer"
                          >
                            R{battle.round} 計 +{vp} VP
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[var(--text-muted)]">
                從下方選擇 2 張固定次要任務，每張整場最多 20 分（已選 {battle.activeSecondaries.length} / 2）：
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FIXED_SECONDARY_CATALOG.map((item) => {
                  const picked = battle.activeSecondaries.includes(item.name);
                  const blocked = !picked && battle.activeSecondaries.length >= 2;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      disabled={blocked}
                      onClick={() => {
                        const res = toggleFixedSecondary(item.name);
                        if (!res.ok && res.error) showNotice(res.error, 'warn');
                      }}
                      className={`p-2.5 rounded-xl border text-left space-y-1 transition ${
                        picked
                          ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] cursor-pointer'
                          : blocked
                            ? 'border-[var(--border-main)] bg-[var(--bg-inset)] opacity-45 cursor-not-allowed'
                            : 'border-[var(--border-main)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-black">
                        <span>{item.name}</span>
                        {picked && <Check className="w-4 h-4 text-[var(--accent-gold)] shrink-0" />}
                      </div>
                      <div className="text-[11px] text-[var(--status-info-text)] font-semibold">
                        {item.fixed?.vpSummaryZh}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                        {item.conditionZh}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Round-by-Round 100-Point Matrix (with R1 Primary Lock & Overflow Warnings) */}
      <section className="tac-card p-4 overflow-x-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-[var(--accent-cyan)]">五回合 100 分制計分矩陣</h3>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={battle.myPaintedBonus}
                onChange={(e) =>
                  updateBattleWithUndo((b) => ({ ...b, myPaintedBonus: e.target.checked }))
                }
              />
              我方戰備塗裝 (+10)
            </label>
            <label className="inline-flex items-center gap-2 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={battle.oppPaintedBonus}
                onChange={(e) =>
                  updateBattleWithUndo((b) => ({ ...b, oppPaintedBonus: e.target.checked }))
                }
              />
              對手戰備塗裝 (+10)
            </label>
          </div>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          規則提醒：
          {battle.missionSetup?.missionDeck === 'chapter-approved-2026-27' ? (
            <>
              <b>11E Chapter Approved 2026-27</b>：部分任務於第 1 回合結束即可計分；主要總上限{' '}
              <b>{totals.primaryCap} VP</b>、次要總上限 <b>{totals.secondaryCap} VP</b>（單回合上限各 15 VP）、戰備塗裝 +10 VP。
            </>
          ) : (
            <>
              <b>第 1 回合不計主要任務分</b>（已自動鎖定為 0）；主要總上限 {totals.primaryCap} VP、次要總上限{' '}
              {totals.secondaryCap} VP、戰備塗裝 +10 VP。
            </>
          )}
        </p>

        <table className="w-full text-[11px] sm:text-xs table-fixed">
          <thead className="bg-[var(--bg-inset)] font-mono-hud text-[var(--text-muted)]">
            <tr>
              <th className="py-1.5 px-1 sm:p-2 text-left w-[38px] sm:w-auto">輪</th>
              <th className="py-1.5 px-0.5 sm:p-2">
                <span className="sm:hidden">我主</span>
                <span className="hidden sm:inline">我方主要 (≤15)</span>
              </th>
              <th className="py-1.5 px-0.5 sm:p-2">
                <span className="sm:hidden">我次</span>
                <span className="hidden sm:inline">我方次要 (≤15)</span>
              </th>
              <th className="py-1.5 px-0.5 sm:p-2">
                <span className="sm:hidden">敵主</span>
                <span className="hidden sm:inline">對手主要 (≤15)</span>
              </th>
              <th className="py-1.5 px-0.5 sm:p-2">
                <span className="sm:hidden">敵次</span>
                <span className="hidden sm:inline">對手次要 (≤15)</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-main)]">
            {battle.roundScores.map((rs) => (
              <tr key={rs.round} className={rs.round === battle.round ? 'bg-[var(--accent-gold-bg)]/40' : ''}>
                <td className="py-1.5 px-1 sm:p-2 font-mono-hud font-black whitespace-nowrap">
                  R{rs.round}
                  {rs.round === battle.round && (
                    <span className="text-[var(--faction-text)] ml-0.5" aria-hidden="true">◀</span>
                  )}
                </td>
                {(['myPrimary', 'mySecondary', 'oppPrimary', 'oppSecondary'] as const).map((field) => {
                  const lockedR1Primary =
                    isRound1PrimaryLocked(battle) &&
                    rs.round === 1 &&
                    (field === 'myPrimary' || field === 'oppPrimary');
                  return (
                    <td key={field} className="py-1.5 px-0.5 sm:p-2 text-center align-top">
                      {lockedR1Primary ? (
                        <div
                          className="inline-flex flex-col items-center gap-0.5 opacity-60"
                          title="第 1 回合不計主要任務分"
                        >
                          <div className="inline-flex items-center justify-center gap-0.5 sm:gap-1">
                            <input
                              type="number"
                              value={0}
                              disabled
                              aria-label={`第 1 回合${field === 'myPrimary' ? '我方' : '對手'}主要任務鎖定為 0`}
                              className="tac-input w-9 sm:w-14 text-center py-1 px-0.5 font-mono-hud font-bold cursor-not-allowed text-[11px] sm:text-xs"
                            />
                            <button
                              type="button"
                              disabled
                              className="min-h-[32px] sm:min-h-[38px] px-1 sm:px-2 py-1 rounded border border-[var(--border-main)] text-[11px] sm:text-xs font-mono-hud cursor-not-allowed inline-flex items-center gap-0.5"
                            >
                              <Lock className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-[11px] sm:text-[11px] text-[var(--text-muted)] leading-tight">R1鎖0</span>
                        </div>
                      ) : (
                        <div className="inline-flex flex-col items-center gap-1">
                          <div className="inline-flex items-center justify-center gap-0.5 sm:gap-1">
                            <input
                              type="number"
                              min={0}
                              max={roundVpCap(rs.round, field)}
                              value={rs[field]}
                              onChange={(e) =>
                                updateRoundScore(rs.round, field, Number(e.target.value) || 0)
                              }
                              className="tac-input w-9 sm:w-14 text-center py-1 px-0.5 font-mono-hud font-bold text-[11px] sm:text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => updateRoundScore(rs.round, field, rs[field] + 5)}
                              aria-label={`第 ${rs.round} 回合加 5 分`}
                              className="min-h-[32px] sm:min-h-[38px] px-1 sm:px-2 py-1 rounded border border-[var(--border-main)] text-[11px] sm:text-xs font-mono-hud hover:border-[var(--accent-gold)] cursor-pointer font-bold"
                            >
                              +5
                            </button>
                          </div>
                          {(field === 'oppPrimary' || field === 'oppSecondary') && (
                            <div className="inline-flex items-center gap-0.5 sm:gap-1">
                              <button
                                type="button"
                                onClick={() => updateRoundScore(rs.round, field, rs[field] + 2)}
                                aria-label={`對手第 ${rs.round} 回合加 2 分`}
                                className="min-h-[26px] sm:min-h-[30px] px-1 sm:px-2 py-0.5 rounded border border-red-400/35 bg-red-500/8 text-[11px] sm:text-[11px] font-mono-hud font-bold text-red-300 hover:border-red-400 cursor-pointer"
                              >
                                +2
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRoundScore(rs.round, field, rs[field] + 3)}
                                aria-label={`對手第 ${rs.round} 回合加 3 分`}
                                className="min-h-[26px] sm:min-h-[30px] px-1 sm:px-2 py-0.5 rounded border border-red-400/35 bg-red-500/8 text-[11px] sm:text-[11px] font-mono-hud font-bold text-red-300 hover:border-red-400 cursor-pointer"
                              >
                                +3
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-[var(--bg-inset)] font-mono-hud font-bold border-t border-[var(--border-strong)]">
            <tr>
              <td className="py-1.5 px-1 sm:p-2 text-left text-[var(--text-muted)] whitespace-nowrap">合計</td>
              <td className="py-1.5 px-0.5 sm:p-2 text-center tabular-nums">
                <span className={totals.myPrimaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.myPrimary}/{totals.primaryCap}
                </span>
                {totals.myPrimaryOverflow && (
                  <div className="text-[11px] sm:text-[11px] text-[var(--status-warn-text)] leading-tight">溢位</div>
                )}
              </td>
              <td className="py-1.5 px-0.5 sm:p-2 text-center tabular-nums">
                <span className={totals.mySecondaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.mySecondary}/{totals.secondaryCap}
                </span>
                {totals.mySecondaryOverflow && (
                  <div className="text-[11px] sm:text-[11px] text-[var(--status-warn-text)] leading-tight">溢位</div>
                )}
              </td>
              <td className="py-1.5 px-0.5 sm:p-2 text-center tabular-nums">
                <span className={totals.oppPrimaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.oppPrimary}/{totals.primaryCap}
                </span>
                {totals.oppPrimaryOverflow && (
                  <div className="text-[11px] sm:text-[11px] text-[var(--status-warn-text)] leading-tight">溢位</div>
                )}
              </td>
              <td className="py-1.5 px-0.5 sm:p-2 text-center tabular-nums">
                <span className={totals.oppSecondaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.oppSecondary}/{totals.secondaryCap}
                </span>
                {totals.oppSecondaryOverflow && (
                  <div className="text-[11px] sm:text-[11px] text-[var(--status-warn-text)] leading-tight">溢位</div>
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      {/* Complete CP Ledger */}
      <section className="tac-card p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-black text-[var(--accent-gold)]">
          <Coins className="w-4 h-4" /> CP 收支流水紀錄 ({battle.cpLedger.length})
        </div>
        {battle.cpLedger.length === 0 ? (
          <div className="text-xs text-[var(--text-muted)]">尚無 CP 收支紀錄。</div>
        ) : (
          <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1 text-xs">
            {battle.cpLedger.map((entry) => (
              <div key={entry.id} className="tac-inset px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono-hud text-[var(--text-muted)] mr-2">
                    [R{entry.round} {entry.phase}]
                  </span>
                  <span>{entry.reason}</span>
                </div>
                <div className="font-mono-hud font-black shrink-0">
                  <span className={entry.delta >= 0 ? 'text-emerald-400' : 'text-red-400'}>
                    {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} CP
                  </span>
                  <span className="text-[var(--text-muted)] ml-2">餘 {entry.balanceAfter}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {noviceMode && (
        <button
          type="button"
          data-testid="scoring-switch-advanced"
          onClick={() => switchUiMode(false)}
          className="w-full min-h-[44px] text-center text-xs text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
        >
          想算 100 分完整主／次要矩陣？切換完整進階 →
        </button>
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
              此操作將清空【{factionConfig.nameZh}】目前的計分板、CP 流水與單位血量進度（不會影響其他陣營的進行中對戰）。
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
                  showNotice('已清空舊進度，進入開局設定精靈', 'info');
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
                  showNotice('已建立全新 0:0 正式計分對戰！', 'info');
                }}
                className="touch-btn py-2.5 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] text-xs font-black cursor-pointer"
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
          <div className="tac-card w-full max-w-md p-5 space-y-4 border-[var(--accent-gold)]">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[var(--accent-gold)] shrink-0" />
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

            <div className="tac-inset p-3.5 space-y-1.5 text-center">
              <div className="text-xs font-mono-hud text-[var(--text-muted)]">
                目前進度：第 {battle.round} / 5 戰輪
              </div>
              <div className="text-2xl font-black font-mono-hud">
                <span className="text-[var(--accent-gold)]">我方 {totals.myTotal}</span>
                <span className="mx-2 text-sm text-[var(--text-muted)]">VS</span>
                <span>對手 {totals.oppTotal}</span>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                將自動封存本場紀錄、產生戰後復盤建議並跳轉至戰報頁。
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
                }}
                className="touch-btn py-2.5 rounded-xl bg-[var(--accent-gold)] text-[var(--bg-page)] text-xs font-black cursor-pointer"
              >
                確認結算並產戰報
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
