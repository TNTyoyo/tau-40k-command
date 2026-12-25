import React, { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { FACTION_CATALOG } from '../../core/faction-catalog.ts';
import { LookupSheet } from './UnitInfoSheet.tsx';

/** One tap opens all 29 factions, one more tap picks the 1,000-point army to practise against. */
export const PracticeOpponentPicker: React.FC<{
  opponentId: string;
  onPick: (factionId: string) => void;
  className?: string;
}> = ({ opponentId, onPick, className = '' }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-testid="practice-change-opponent"
        onClick={() => setOpen(true)}
        className={`min-h-[44px] px-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${className}`}
      >
        <ArrowLeftRight className="w-3.5 h-3.5" />
        <span>換對手陣營</span>
      </button>
      {open && (
        <LookupSheet
          title="對手是哪個陣營？"
          subtitle="選朋友桌上的軍隊，會載入 1,000 分範本"
          testId="practice-opponent-sheet"
          onClose={() => setOpen(false)}
        >
          <div className="grid grid-cols-2 gap-1.5">
            {FACTION_CATALOG.filter((f) => f.status === 'ready').map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`practice-opponent-${f.id}`}
                aria-pressed={f.id === opponentId}
                onClick={() => {
                  setOpen(false);
                  if (f.id !== opponentId) onPick(f.id);
                }}
                style={{ borderLeftColor: f.accentColor, borderLeftWidth: 4 }}
                className={`min-h-[48px] rounded-xl border px-3 text-left text-sm font-bold cursor-pointer ${
                  f.id === opponentId
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                {f.nameZh}
              </button>
            ))}
          </div>
        </LookupSheet>
      )}
    </>
  );
};
