import React from 'react';
import { Coins, Plus, RefreshCw, Shuffle, Trash2, Trophy } from 'lucide-react';
import { calculateScoreTotals } from '../../core/battle-engine.ts';
import { CORE_RULES } from '../../core/builder-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';

export const ScoreboardPage: React.FC = () => {
  const {
    battle,
    updateRoundScore,
    updateBattleWithUndo,
    drawRandomSecondary,
    discardSecondaryForCp,
    adjustCp,
    archiveCurrentBattle,
    startQuickBattle,
  } = useAppStore();

  if (!battle) {
    return (
      <div className="tac-card p-8 text-center space-y-3">
        <div className="text-base font-bold">目前無進行中的對戰</div>
        <button
          type="button"
          onClick={startQuickBattle}
          className="touch-btn px-4 py-2 rounded bg-[var(--accent-gold)] text-black font-black text-sm cursor-pointer"
        >
          快速啟動記分板
        </button>
      </div>
    );
  }

  const totals = calculateScoreTotals(battle);

  return (
    <div className="space-y-4">
      {/* 100-Point Summary Banner */}
      <section className="tac-card tac-card-accent p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="text-center md:text-left">
          <div className="text-xs font-mono-hud text-[var(--accent-cyan)]">我方 T&apos;AU EMPIRE</div>
          <div className="text-4xl font-black font-mono-hud text-[var(--accent-gold)]">
            {totals.myTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            主要 {totals.myPrimary}/50 · 次要 {totals.mySecondary}/40 · 塗裝 {battle.myPaintedBonus ? 10 : 0}
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <div className="text-xs font-mono-hud text-[var(--text-muted)]">{battle.missionPack}</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => adjustCp('mine', 1, '手動調整 +1 CP')}
              className="px-3 py-1.5 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] text-xs font-bold cursor-pointer"
            >
              我方 CP: {battle.myCp} (+1)
            </button>
            <button
              type="button"
              onClick={() => archiveCurrentBattle()}
              className="px-3 py-1.5 rounded bg-[var(--accent-gold)] text-black font-black text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" /> 結束並產戰報
            </button>
          </div>
        </div>

        <div className="text-center md:text-right">
          <div className="text-xs font-mono-hud text-red-400">對手 {battle.opponentFaction}</div>
          <div className="text-4xl font-black font-mono-hud text-[var(--text-main)]">
            {totals.oppTotal} <span className="text-sm text-[var(--text-muted)]">/ 100 VP</span>
          </div>
          <div className="text-xs text-[var(--text-muted)]">
            主要 {totals.oppPrimary}/50 · 次要 {totals.oppSecondary}/40 · 塗裝 {battle.oppPaintedBonus ? 10 : 0}
          </div>
        </div>
      </section>

      {/* Secondary Objectives Draw / Discard for +1 CP */}
      <section className="tac-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-sm font-black text-[var(--accent-gold)]">
              次要任務牌組（單回合上限 15 VP · 可棄牌換 +1 CP）
            </div>
          </div>
          <button
            type="button"
            onClick={() => drawRandomSecondary(CORE_RULES.secondaryDeck)}
            className="touch-btn px-3.5 py-1.5 rounded border border-[var(--accent-cyan)] bg-[var(--accent-cyan-bg)] text-[var(--accent-cyan)] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-4 h-4" /> 隨機抽取次要任務牌
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {battle.activeSecondaries.length === 0 ? (
            <div className="sm:col-span-2 tac-inset p-3 text-xs text-[var(--text-muted)] text-center">
              尚未抽取手牌，點擊右上方按鈕隨機抽 1–2 張次要任務。
            </div>
          ) : (
            battle.activeSecondaries.map((sec) => (
              <div key={sec} className="tac-inset p-3 flex items-center justify-between gap-2">
                <span className="font-bold text-xs">{sec}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => discardSecondaryForCp(sec)}
                    className="min-h-[44px] px-3 py-1.5 rounded bg-[var(--accent-gold-bg)] border border-[var(--accent-gold)] text-[var(--accent-gold)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> 棄牌換 +1 CP
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateBattleWithUndo((b) => ({
                        ...b,
                        activeSecondaries: b.activeSecondaries.filter((x) => x !== sec),
                      }))
                    }
                    aria-label={`移除次要任務 ${sec}`}
                    className="touch-btn flex items-center justify-center rounded text-[var(--text-muted)] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Round-by-Round 100-Point Matrix */}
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
          說明：新開局預設為 <b>0 / 0 VP</b>（不勾選塗裝分）；若本場採正式賽事「整軍戰備塗裝 +10 分」規則，雙方確認後再勾選即可。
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
                {(['myPrimary', 'mySecondary', 'oppPrimary', 'oppSecondary'] as const).map((field) => (
                  <td key={field} className="p-2 text-center">
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={15}
                        value={rs[field]}
                        onChange={(e) => updateRoundScore(rs.round, field, Number(e.target.value) || 0)}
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
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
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
    </div>
  );
};
