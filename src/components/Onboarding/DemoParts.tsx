import React, { useRef } from 'react';
import { FACTION_CATALOG } from '../../core/faction-catalog.ts';
import type { DemoRoll } from '../../core/one-minute-demo.ts';

/** 「1 分鐘體驗」和「小遭遇戰」共用的零件 */
export const accentOf = (factionId: string) =>
  FACTION_CATALOG.find((f) => f.id === factionId)?.accentColor ?? 'var(--faction-primary)';

/** 一格是一個人，格子裡剩多少顏色就是他剩多少血 */
export const HealthBar: React.FC<{ testId: string; compact?: boolean; label: string; color: string; models: number; each: number; left: number; alive: number }> = ({ testId, compact, label, color, models, each, left, alive }) => (
  <div className="demo-hp" data-testid={testId} data-left={left}>
    <div className="flex items-baseline justify-between gap-2">
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0">剩 {alive} 個</span>
    </div>
    <div role="img" aria-label={`${label}：剩 ${alive} 個，血量 ${left}／${models * each}`} className="demo-hp-bar">
      {Array.from({ length: models }, (_, i) => (
        <i key={i}>
          <b style={{ width: `${(Math.max(0, Math.min(each, left - i * each)) / each) * 100}%`, background: color }} />
        </i>
      ))}
    </div>
    {!compact && <span className="block text-xs font-semibold text-[var(--text-muted)]">血量 {left}／{models * each}</span>}
  </div>
);

const PIPS: Record<number, [number, number][]> = {
  1: [[12, 12]],
  2: [[7, 7], [17, 17]],
  3: [[6.5, 6.5], [12, 12], [17.5, 17.5]],
  4: [[7, 7], [17, 7], [7, 17], [17, 17]],
  5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
  6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]],
};

export const DiceRow: React.FC<{ roll: DemoRoll }> = ({ roll }) => (
  <div>
    <div className="flex items-baseline justify-between gap-2 text-sm">
      <span className="font-bold">
        {roll.labelZh}
        <span className="ml-1.5 text-xs font-semibold text-[var(--text-muted)]">{roll.need} 以上算過</span>
      </span>
      <span className="font-black text-[var(--faction-text)] shrink-0">過 {roll.successes} 顆</span>
    </div>
    <div aria-hidden="true" className="mt-1.5 flex flex-wrap gap-1">
      {roll.values.map((v, i) => (
        <svg key={i} viewBox="0 0 24 24" className="demo-die" data-miss={v < roll.need || undefined} data-rerolled={roll.rerolled === i || undefined} style={{ animationDelay: `${(i % 7) * 25}ms` }}>
          <rect x="1" y="1" width="22" height="22" rx="4" />
          {PIPS[v].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="2.1" />)}
        </svg>
      ))}
    </div>
  </div>
);

export const primaryClass =
  'w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer';
export const secondaryClass =
  'min-h-[48px] w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--faction-primary)] transition';

/** 連點兩下時，第二下不會跳過剛擲出來的結果 */
const TAP_GAP_MS = 450;
export function useTapGuard() {
  const last = useRef(0);
  return (fn: () => void) => {
    const now = Date.now();
    if (now - last.current < TAP_GAP_MS) return;
    last.current = now;
    fn();
  };
}
