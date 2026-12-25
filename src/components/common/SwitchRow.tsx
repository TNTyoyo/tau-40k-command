import React from 'react';

/** Full-width on/off row with a 44px touch target. */
export const SwitchRow: React.FC<{
  label: string;
  hint?: string;
  checked: boolean;
  testId: string;
  onChange: (on: boolean) => void;
}> = ({ label, hint, checked, testId, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    data-testid={testId}
    onClick={() => onChange(!checked)}
    className="w-full min-h-[44px] rounded-xl bg-[var(--bg-inset)] px-3 py-2 flex items-center justify-between gap-3 text-left cursor-pointer"
  >
    <span className="min-w-0">
      <span className="block text-sm font-bold leading-snug">{label}</span>
      {hint && <span className="block text-xs text-[var(--text-muted)] leading-relaxed">{hint}</span>}
    </span>
    <span
      aria-hidden="true"
      className={`relative w-11 h-6 shrink-0 rounded-full border transition ${
        checked
          ? 'bg-[var(--faction-primary)] border-transparent'
          : 'bg-[var(--bg-surface)] border-[var(--border-strong)]'
      }`}
    >
      <span
        className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full transition-all ${
          checked ? 'left-6 bg-[var(--faction-on-primary)]' : 'left-1 bg-[var(--text-muted)]'
        }`}
      />
    </span>
  </button>
);
