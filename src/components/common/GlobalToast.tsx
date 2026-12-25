import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';

/**
 * Site-wide fixed floating Toast mounted at App root (outside document flow / space-y containers)
 * to eliminate layout shift and avoid covering bottom action CTAs, wizard hints, or report cards.
 * Positioned in the top safe zone right below the sticky navigation header.
 */
export const GlobalToast: React.FC = () => {
  const toast = useAppStore((s) => s.toast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  if (!toast) return null;

  const styleByKind =
    toast.kind === 'warn'
      ? 'border-[var(--status-warn-border)] text-[var(--status-warn-text)] ring-1 ring-[var(--status-warn-border)]'
      : toast.kind === 'error'
        ? 'border-red-500/70 text-red-400 ring-1 ring-red-500/40'
        : toast.kind === 'success'
          ? 'border-[var(--status-ok-border)] text-[var(--status-ok-text)] ring-1 ring-[var(--status-ok-border)]'
          : 'border-[var(--accent-gold)]/60 text-[var(--accent-gold)] ring-1 ring-[var(--accent-gold)]/25';

  const Icon =
    toast.kind === 'warn' || toast.kind === 'error'
      ? AlertTriangle
      : toast.kind === 'success'
        ? CheckCircle2
        : Info;

  return (
    <div
      data-testid="global-toast"
      className="fixed bottom-[156px] lg:bottom-auto lg:top-16 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md pointer-events-none no-print flex justify-center"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto shadow-2xl rounded-2xl border bg-[var(--bg-surface)]/95 backdrop-blur-xl px-4 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 w-full sm:w-auto sm:min-w-[260px] ${styleByKind}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-4 h-4 shrink-0" />
          <span className="leading-snug break-words">{toast.message}</span>
        </span>
        <button
          type="button"
          onClick={dismissToast}
          className="p-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          aria-label="關閉提示"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
