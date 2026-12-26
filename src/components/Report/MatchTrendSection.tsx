import React, { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import {
  ADVANCED_HINT_AFTER,
  clearMatchTrend,
  countSettledBattles,
  dismissAdvancedHint,
  isAdvancedHintDismissed,
  MATCH_TREND_MAX,
  readMatchTrend,
  summarizeMatchTrend,
} from '../../core/match-trend.ts';
import { useAppStore } from '../../store/useAppStore.ts';

const RESULT_ZH = { win: '勝', loss: '敗', draw: '平' } as const;
const pct = (vp: number) => `${Math.max(0, Math.min(100, vp))}%`;

/** Last games at a glance; stays closed, and absent until the first battle is settled. */
export const MatchTrendSection: React.FC = () => {
  // A new settlement changes matchHistory, which re-renders this and reads the list again
  useAppStore((s) => s.matchHistory);
  const showToast = useAppStore((s) => s.showToast);
  const [confirming, setConfirming] = useState(false);
  const entries = readMatchTrend();
  if (entries.length === 0) return null;
  const sum = summarizeMatchTrend(entries);

  return (
    <details data-testid="match-trend" className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] group">
      <summary className="min-h-[48px] px-4 py-2 flex items-center justify-between gap-2 cursor-pointer list-none text-sm font-black">
        <span className="gd-title text-base">最近 {MATCH_TREND_MAX} 場的勝率與平均</span>
        <span className="text-xs font-bold text-[var(--text-muted)] inline-flex items-center gap-1 shrink-0">
          {sum.games} 場
          <ChevronDown className="w-4 h-4 transition group-open:rotate-180" />
        </span>
      </summary>
      <div className="px-4 pb-4 space-y-3">
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            ['勝率', `${sum.winRatePct}%`],
            ['主要平均', String(sum.avgPrimary)],
            ['次要平均', String(sum.avgSecondary)],
          ].map(([label, value]) => (
            <div key={label} className="tac-inset p-2.5">
              <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
              <dd className="text-xl font-black font-mono-hud text-[var(--text-main)]">{value}</dd>
            </div>
          ))}
        </dl>

        <p className="text-xs text-[var(--text-muted)]">長條是我的分數，直線是對手的分數（滿分 100）。</p>
        <ul className="space-y-1.5">
          {entries.map((e) => (
            <li
              key={e.id}
              title={`${new Date(e.playedAt).toLocaleDateString('zh-TW')} ${e.myFactionZh} vs ${e.oppName}：主要 ${e.myPrimary}・次要 ${e.mySecondary}`}
              className="grid grid-cols-[1rem_minmax(0,8rem)_minmax(0,1fr)_3.25rem] sm:grid-cols-[1rem_minmax(0,18rem)_minmax(0,1fr)_3.75rem] items-center gap-2 min-h-[28px] text-xs"
            >
              <span className="font-black">{RESULT_ZH[e.result]}</span>
              <span className="min-w-0 leading-tight break-words">
                <span className="hidden sm:inline">{e.myFactionZh} </span>vs {e.oppName}
              </span>
              <span className="relative block h-2 rounded-r bg-[var(--bg-inset)]" aria-hidden="true">
                <span
                  className="absolute inset-y-0 left-0 rounded-r bg-[var(--faction-primary)]"
                  style={{ width: pct(e.myTotal) }}
                />
                <span
                  className="absolute -inset-y-1 w-[2px] -ml-px bg-[var(--text-main)] ring-2 ring-[var(--bg-surface)]"
                  style={{ left: pct(e.oppTotal) }}
                />
              </span>
              <span className="text-right font-black font-mono-hud tabular-nums">
                {e.myTotal}:{e.oppTotal}
              </span>
            </li>
          ))}
        </ul>

        {confirming ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-strong)] text-xs font-bold cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              data-testid="match-trend-clear-confirm"
              onClick={() => {
                clearMatchTrend();
                setConfirming(false);
                showToast('已清空近期對戰紀錄，戰報不受影響', 'info');
              }}
              className="flex-1 min-h-[44px] rounded-xl border border-red-500/60 bg-red-500/15 text-red-400 text-xs font-black cursor-pointer"
            >
              確定清空 {sum.games} 場
            </button>
          </div>
        ) : (
          <button
            type="button"
            data-testid="match-trend-clear"
            onClick={() => setConfirming(true)}
            className="min-h-[44px] text-xs text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
          >
            清空歷史紀錄
          </button>
        )}
      </div>
    </details>
  );
};

/** After a few settled games, tells a novice once that the full mode exists. */
export const AdvancedModeHint: React.FC = () => {
  const matchHistory = useAppStore((s) => s.matchHistory);
  const noviceMode = useAppStore((s) => s.noviceMode);
  const switchUiMode = useAppStore((s) => s.switchUiMode);
  const [dismissed, setDismissed] = useState(isAdvancedHintDismissed);
  if (dismissed || !noviceMode || countSettledBattles(matchHistory) < ADVANCED_HINT_AFTER) return null;

  const close = () => {
    dismissAdvancedHint();
    setDismissed(true);
  };
  return (
    <section
      data-testid="advanced-mode-hint"
      className="tac-card p-4 flex items-start justify-between gap-2"
    >
      <div className="space-y-1">
        <p className="text-sm font-bold">
          你已經打完 {countSettledBattles(matchHistory)} 場，可以試試完整進階模式。
        </p>
        <p className="text-xs text-[var(--text-muted)]">
          會多出棄牌換 CP、逐模型裝備和 10→11 版差異，之後在設定裡隨時能切回來。
        </p>
        <button
          type="button"
          data-testid="advanced-mode-hint-switch"
          onClick={() => {
            close();
            switchUiMode(false);
          }}
          className="min-h-[44px] text-sm font-black text-[var(--faction-text)] underline underline-offset-4 cursor-pointer"
        >
          切換完整進階 →
        </button>
      </div>
      <button
        type="button"
        data-testid="advanced-mode-hint-close"
        aria-label="不再顯示這個提示"
        onClick={close}
        className="w-[44px] h-[44px] -m-2 shrink-0 inline-flex items-center justify-center text-[var(--text-muted)] cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </section>
  );
};
