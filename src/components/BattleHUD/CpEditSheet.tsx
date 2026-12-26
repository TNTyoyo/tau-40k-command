import React from 'react';
import { TermLink } from '../../core/glossary-parser.tsx';
import { getSideLabels } from '../../core/side-labels.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState } from '../../types/schema.ts';
import { LookupSheet } from '../common/UnitInfoSheet.tsx';

/** Both players' CP: the only way to keep two phones in step when the opponent uses a stratagem. */
export const CpEditSheet: React.FC<{ battle: ActiveBattleState; onClose: () => void }> = ({ battle, onClose }) => {
  const adjustCp = useAppStore((s) => s.adjustCp);
  const side = getSideLabels(battle);
  const btn =
    'w-12 min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-lg font-black cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed';
  return (
    <LookupSheet title="修改指揮點 (CP)" subtitle="對手用了計謀，就在這裡幫他扣" testId="cp-edit-sheet" onClose={onClose}>
      <div className="space-y-2">
        {([
          ['mine', side.mine, battle.myCp],
          ['opponent', side.opponent, battle.oppCp],
        ] as const).map(([who, label, value]) => (
          <div key={who} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-inset)] p-3">
            <span className="min-w-0 text-sm font-bold">{label}</span>
            <span className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={`${label} CP 減 1`}
                disabled={value <= 0}
                onClick={() => adjustCp(who, -1, `手動調整${label} CP`)}
                className={btn}
              >
                −
              </button>
              <span className="w-9 text-center text-xl font-black tabular-nums">{value}</span>
              <button
                type="button"
                aria-label={`${label} CP 加 1`}
                onClick={() => adjustCp(who, 1, `手動調整${label} CP`)}
                className={btn}
              >
                +
              </button>
            </span>
          </div>
        ))}
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          <TermLink id="basic-cp">CP（指揮點）</TermLink>用來發動計謀，雙方每個指揮階段各拿 1 點。
        </p>
      </div>
    </LookupSheet>
  );
};
