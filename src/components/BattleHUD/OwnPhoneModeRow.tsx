import React from 'react';
import { Smartphone } from 'lucide-react';

/** Two-phone games: this phone always shows its owner's army; offer single-phone mode as an opt-in. */
export const OwnPhoneModeRow: React.FC<{
  factionNameZh: string;
  onSwitchToSinglePhone: () => void;
}> = ({ factionNameZh, onSwitchToSinglePhone }) => (
  <div
    data-testid="own-phone-mode-row"
    className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-main)] text-xs"
  >
    <span className="min-w-0 inline-flex items-center gap-1.5 font-bold">
      <Smartphone className="w-3.5 h-3.5 shrink-0 text-[var(--faction-text)]" />
      <span className="truncate">各自手機・我是{factionNameZh}</span>
    </span>
    <button
      type="button"
      data-testid="switch-to-single-phone"
      onClick={onSwitchToSinglePhone}
      className="min-h-[44px] shrink-0 px-2 text-[var(--text-muted)] underline underline-offset-4 cursor-pointer"
    >
      改成共用一支手機
    </button>
  </div>
);
