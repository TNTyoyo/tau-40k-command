import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Coins,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Shuffle,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { calculateScoreTotals } from '../../core/battle-engine.ts';
import { CORE_RULES } from '../../core/builder-engine.ts';
import {
  getSecondaryObjectiveMeta,
  SECONDARY_OBJECTIVE_CATALOG,
} from '../../data/battle-presets.ts';
import { useAppStore } from '../../store/useAppStore.ts';

export const ScoreboardPage: React.FC = () => {
  const {
    battle,
    updateRoundScore,
    updateBattleWithUndo,
    setSecondaryMode,
    toggleFixedSecondary,
    drawRandomSecondary,
    discardSecondaryForCp,
    scoreSecondaryCard,
    adjustCp,
    archiveCurrentBattle,
    startQuickBattle,
  } = useAppStore();

  const [notice, setNotice] = useState<{ kind: 'info' | 'warn'; text: string } | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const showNotice = (text: string, kind: 'info' | 'warn' = 'info') => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 4000);
  };

  if (!battle) {
    return (
      <div className="tac-card p-8 text-center space-y-3">
        <div className="text-base font-bold">目前無進行中的對戰</div>
        <button
          type="button"
          onClick={startQuickBattle}
          className="touch-btn px-4 py-2 rounded-xl bg-[var(--accent-gold)] text-black font-black text-sm cursor-pointer"
        >
          快速啟動計分板
        </button>
      </div>
    );
  }

  const totals = calculateScoreTotals(battle);
  const secondaryMode = battle.secondaryMode ?? 'tactical';
  const handFull = battle.activeSecondaries.length >= 2;
  const extraCpUsedThisRound = (battle.extraCpEarnedRounds ?? []).includes(battle.round);

  return (
    <div className="space-y-4">
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 right-4 z-50 max-w-sm shadow-2xl rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 backdrop-blur-md ${
            notice.kind === 'warn'
              ? 'border-[var(--status-warn-border)] bg-[var(--bg-surface)] text-[var(--status-warn-text)] ring-1 ring-[var(--status-warn-border)]'
              : 'border-[var(--status-info-border)] bg-[var(--bg-surface)] text-[var(--status-info-text)] ring-1 ring-[var(--status-info-border)]'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {notice.kind === 'warn' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            ) : (
              <Check className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="opacity-70 hover:opacity-100 cursor-pointer"
            aria-label="關閉提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 100-Point Summary Banner + Bidirectional CP Controls for Both Sides */}
      <section className="tac-card tac-card-accent p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="text-center md:text-left space-y-1">
          <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">我方 T&apos;AU EMPIRE</div>
          <div className="text-4xl font-black font-mono-hud text-[var(--accent-gold)]">
            {totals.myTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            主要 {totals.myPrimary}/50 · 次要 {totals.mySecondary}/40 · 塗裝 {battle.myPaintedBonus ? 10 : 0}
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

        {/* Center: Battle Round Badge + Bidirectional CP Controls + End Battle Button */}
        <div className="flex flex-col items-center gap-2.5">
          <span className="px-3 py-1 rounded-full bg-[var(--bg-inset)] border border-[var(--border-main)] text-xs font-mono-hud font-bold text-[var(--text-main)]">
            第 {battle.round} / 5 戰輪 · {battle.activeTurn === 'mine' ? '我方回合' : '對手回合'}
          </span>

          <div className="grid grid-cols-2 gap-2 w-full max-w-xs">
            {/* My CP -1 / +1 */}
            <div className="tac-inset px-2 py-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="我方 CP 減 1"
                disabled={battle.myCp <= 0}
                onClick={() => adjustCp('mine', -1, '計分板手動調整 -1 CP')}
                className="w-7 h-7 rounded-lg border border-[var(--border-main)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <div className="text-center leading-tight">
                <div className="text-[10px] text-[var(--accent-cyan)] font-bold">我方 CP</div>
                <div className="font-mono-hud text-sm font-black">{battle.myCp}</div>
              </div>
              <button
                type="button"
                aria-label="我方 CP 加 1"
                onClick={() => adjustCp('mine', 1, '計分板手動調整 +1 CP')}
                className="w-7 h-7 rounded-lg border border-[var(--accent-cyan)]/60 bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Opponent CP -1 / +1 */}
            <div className="tac-inset px-2 py-1.5 flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="對手 CP 減 1"
                disabled={battle.oppCp <= 0}
                onClick={() => adjustCp('opponent', -1, '對手 CP -1')}
                className="w-7 h-7 rounded-lg border border-[var(--border-main)] flex items-center justify-center disabled:opacity-30 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <div className="text-center leading-tight">
                <div className="text-[10px] text-red-400 font-bold">對手 CP</div>
                <div className="font-mono-hud text-sm font-black">{battle.oppCp}</div>
              </div>
              <button
                type="button"
                aria-label="對手 CP 加 1"
                onClick={() => adjustCp('opponent', 1, '對手 CP +1')}
                className="w-7 h-7 rounded-lg border border-red-400/50 bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setConfirmEndOpen(true)}
            className="touch-btn px-4 py-1.5 rounded-xl bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" /> 結束並產戰報
          </button>
        </div>

        <div className="text-center md:text-right space-y-1">
          <div className="text-xs font-mono-hud text-red-400">
            對手 {battle.opponentFaction || '未指定對手'}
          </div>
          <div className="text-4xl font-black font-mono-hud text-[var(--text-main)]">
            {totals.oppTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            主要 {totals.oppPrimary}/50 · 次要 {totals.oppSecondary}/40 · 塗裝 {battle.oppPaintedBonus ? 10 : 0}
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

      {/* Secondary Objectives: Tactical / Fixed Switcher + Conditions + Quick Score + Guardrails */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-[var(--accent-gold)]">
              次要任務（單回合上限 15 VP · 總上限 40 VP）
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              手牌上限 2 張；每戰輪透過棄牌獲得額外 CP 上限 +1（本戰輪：{extraCpUsedThisRound ? '1/1 已達上限' : '0/1 可領取'}）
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
                disabled={handFull}
                onClick={() => {
                  const res = drawRandomSecondary(CORE_RULES.secondaryDeck);
                  if (!res.ok && res.error) showNotice(res.error, 'warn');
                }}
                className={`touch-btn px-3.5 py-2 rounded-xl border font-bold text-xs inline-flex items-center gap-1.5 transition ${
                  handFull
                    ? 'border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] opacity-60 cursor-not-allowed'
                    : 'border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] cursor-pointer'
                }`}
              >
                <Shuffle className="w-4 h-4" /> 隨機抽取次要任務牌 ({battle.activeSecondaries.length}/2)
              </button>
              {handFull && (
                <span className="text-xs font-bold text-[var(--status-warn-text)] inline-flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  手牌已滿（上限 2 張），請先計分或棄牌
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {battle.activeSecondaries.length === 0 ? (
                <div className="md:col-span-2 tac-inset p-4 text-xs text-[var(--text-muted)] text-center">
                  尚未抽取手牌，點擊「隨機抽取次要任務牌」抽出 1–2 張次要任務。
                </div>
              ) : (
                battle.activeSecondaries.map((sec) => {
                  const meta = getSecondaryObjectiveMeta(sec);
                  return (
                    <div key={sec} className="tac-inset p-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-sm text-[var(--text-main)]">{sec}</div>
                          <div className="text-[11px] text-[var(--status-info-text)] font-bold mt-0.5">
                            得分：{meta.vpSummaryZh}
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
                          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {meta.conditionZh}
                      </p>

                      {/* 1-Tap Score into Current Round + Discard for CP */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-[var(--border-main)]">
                        <div className="flex flex-wrap items-center gap-1">
                          {meta.vpTiers.map((vp) => (
                            <button
                              key={vp}
                              type="button"
                              onClick={() => {
                                scoreSecondaryCard(sec, vp, true);
                                showNotice(`已計入 R${battle.round} 次要 +${vp} VP 並完成「${sec}」`, 'info');
                              }}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-xs font-black cursor-pointer"
                            >
                              計 +{vp} VP
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const res = discardSecondaryForCp(sec);
                            showNotice(res.message, res.cpGranted ? 'info' : 'warn');
                          }}
                          className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                            extraCpUsedThisRound
                              ? 'border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-text)]'
                              : 'border-[var(--accent-gold)] bg-[var(--accent-gold-bg)] text-[var(--accent-gold)]'
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {extraCpUsedThisRound ? '棄牌（本輪 CP 已滿）' : '棄牌換 +1 CP'}
                        </button>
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
                  return (
                    <div
                      key={sec}
                      className="rounded-xl border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)]/40 p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-sm">{sec}</div>
                          <div className="text-[11px] font-bold text-[var(--status-info-text)]">
                            {meta.vpSummaryZh}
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
                        {meta.vpTiers.map((vp) => (
                          <button
                            key={vp}
                            type="button"
                            onClick={() => {
                              scoreSecondaryCard(sec, vp, false);
                              showNotice(`已將「${sec}」+${vp} VP 記入第 ${battle.round} 回合次要分數`, 'info');
                            }}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] text-xs font-black cursor-pointer"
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
                從下方選擇 2 張固定次要任務（已選 {battle.activeSecondaries.length} / 2）：
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {SECONDARY_OBJECTIVE_CATALOG.map((item) => {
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
                        {item.vpSummaryZh}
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
          規則提醒：<b>第 1 回合不計主要任務分</b>（已自動鎖定為 0）；主要總上限 50 VP、次要總上限 40 VP、戰備塗裝 +10 VP。
        </p>

        <table className="w-full text-xs min-w-[540px]">
          <thead className="bg-[var(--bg-inset)] font-mono-hud text-[var(--text-muted)]">
            <tr>
              <th className="p-2 text-left">戰輪</th>
              <th className="p-2">我方主要 (≤15)</th>
              <th className="p-2">我方次要 (≤15)</th>
              <th className="p-2">對手主要 (≤15)</th>
              <th className="p-2">對手次要 (≤15)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-main)]">
            {battle.roundScores.map((rs) => (
              <tr key={rs.round} className={rs.round === battle.round ? 'bg-[var(--accent-gold-bg)]/40' : ''}>
                <td className="p-2 font-mono-hud font-black">
                  R{rs.round} {rs.round === battle.round && '◀'}
                </td>
                {(['myPrimary', 'mySecondary', 'oppPrimary', 'oppSecondary'] as const).map((field) => {
                  const lockedR1Primary =
                    rs.round === 1 && (field === 'myPrimary' || field === 'oppPrimary');
                  return (
                    <td key={field} className="p-2 text-center">
                      {lockedR1Primary ? (
                        <div
                          className="inline-flex flex-col items-center gap-0.5 opacity-60"
                          title="第 1 回合不計主要任務分"
                        >
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              value={0}
                              disabled
                              aria-label={`第 1 回合${field === 'myPrimary' ? '我方' : '對手'}主要任務鎖定為 0`}
                              className="tac-input w-14 text-center py-1 font-mono-hud font-bold cursor-not-allowed"
                            />
                            <button
                              type="button"
                              disabled
                              className="min-h-[38px] px-2 py-1 rounded border border-[var(--border-main)] text-xs font-mono-hud cursor-not-allowed inline-flex items-center gap-0.5"
                            >
                              <Lock className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="text-[10px] text-[var(--text-muted)]">第 1 回合不計主線</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={15}
                            value={rs[field]}
                            onChange={(e) =>
                              updateRoundScore(rs.round, field, Number(e.target.value) || 0)
                            }
                            className="tac-input w-14 text-center py-1 font-mono-hud font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => updateRoundScore(rs.round, field, rs[field] + 5)}
                            aria-label={`第 ${rs.round} 回合加 5 分`}
                            className="min-h-[40px] px-2.5 py-1 rounded border border-[var(--border-main)] text-xs font-mono-hud hover:border-[var(--accent-gold)] cursor-pointer"
                          >
                            <Plus className="w-3 h-3 inline" />5
                          </button>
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
              <td className="p-2 text-left text-[var(--text-muted)]">合計</td>
              <td className="p-2 text-center">
                <span className={totals.myPrimaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.myPrimary}/50
                </span>
                {totals.myPrimaryOverflow && (
                  <div className="text-[10px] text-[var(--status-warn-text)]">已達上限，溢位不計</div>
                )}
              </td>
              <td className="p-2 text-center">
                <span className={totals.mySecondaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.mySecondary}/40
                </span>
                {totals.mySecondaryOverflow && (
                  <div className="text-[10px] text-[var(--status-warn-text)]">已達上限，溢位不計</div>
                )}
              </td>
              <td className="p-2 text-center">
                <span className={totals.oppPrimaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.oppPrimary}/50
                </span>
                {totals.oppPrimaryOverflow && (
                  <div className="text-[10px] text-[var(--status-warn-text)]">已達上限，溢位不計</div>
                )}
              </td>
              <td className="p-2 text-center">
                <span className={totals.oppSecondaryOverflow ? 'text-[var(--status-warn-text)]' : ''}>
                  {totals.oppSecondary}/40
                </span>
                {totals.oppSecondaryOverflow && (
                  <div className="text-[10px] text-[var(--status-warn-text)]">已達上限，溢位不計</div>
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
                className="touch-btn py-2.5 rounded-xl bg-[var(--accent-gold)] text-black text-xs font-black cursor-pointer"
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
