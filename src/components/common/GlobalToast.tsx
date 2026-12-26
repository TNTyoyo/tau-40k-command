import React from 'react';
import { AlertTriangle, CheckCircle2, Info, RotateCcw, Unlock, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';
import { getToastPlacement } from './toast-placement.ts';

/**
 * Site-wide fixed floating Toast mounted at App root (outside document flow / space-y containers)
 * to eliminate layout shift and avoid covering bottom action CTAs, wizard hints, or report cards.
 * Guided battle: on top of the sticky header (h-14) so no teaching text or wound list is hidden. The card
 * covers header buttons while it shows, so it must swallow taps (never pass them to buttons nobody can see);
 * tapping it closes it early. Installed on an iPhone the page runs under the status bar, so it starts below
 * the safe area.
 * While the opponent card drawer ([data-toast-below]) is open it moves to the bottom, off the drawer's close button.
 * Desktop and the full battle view: right below the sticky header. Elsewhere on phones: above the bottom bars.
 */
export const GlobalToast: React.FC = () => {
  const toast = useAppStore((s) => s.toast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const undoLastAction = useAppStore((s) => s.undoLastAction);
  const restoreRemovedUnit = useAppStore((s) => s.restoreRemovedUnit);
  const setTouchLocked = useAppStore((s) => s.setTouchLocked);

  // The full battle view has wound and CP buttons all the way down, so its toast stays out of thumb reach
  const placement = useAppStore(getToastPlacement);
  const inHeader = placement === 'header';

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
      className={`fixed ${
        inHeader
          ? 'top-[var(--safe-top)] min-h-14 items-center'
          : placement === 'below-header'
            ? 'top-[calc(4rem+var(--safe-top))]'
            : 'bottom-[156px] lg:bottom-auto lg:top-16'
      }${
        inHeader
          ? ' [body:has([data-toast-below])_&]:top-auto [body:has([data-toast-below])_&]:bottom-[max(0.5rem,env(safe-area-inset-bottom))]'
          : ''
      } left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-1.5rem)] max-w-md pointer-events-none no-print flex justify-center`}
      role="status"
      aria-live="polite"
    >
      <div
        onClick={
          inHeader
            ? (e) => {
                if (!(e.target as HTMLElement).closest('button')) dismissToast();
              }
            : undefined
        }
        className={`pointer-events-auto ${inHeader ? 'py-1 cursor-pointer' : 'py-2.5'} shadow-2xl rounded-2xl border bg-[var(--bg-surface)]/95 backdrop-blur-xl px-4 text-xs sm:text-sm font-bold flex items-center justify-between gap-2.5 w-full sm:w-auto sm:min-w-[260px] ${styleByKind}`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Icon className="w-4 h-4 shrink-0" />
          <span className={`${inHeader ? 'leading-tight' : 'leading-snug'} break-words`}>{toast.message}</span>
        </span>
        {toast.action ? (
          <button
            type="button"
            data-testid={`toast-${toast.action}`}
            onClick={toast.action === 'undo' ? undoLastAction : toast.action === 'unlock' ? () => setTouchLocked(false) : restoreRemovedUnit}
            className="min-h-[44px] px-3 -my-1 rounded-xl border border-current text-sm font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {toast.action === 'unlock' ? <Unlock className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
            {toast.action === 'unlock' ? '立即解鎖' : '復原'}
          </button>
        ) : null}
        {/* The card covers the settings and close buttons of the page, so its right end only ever closes it */}
        <button
          type="button"
          onClick={dismissToast}
          className="min-h-[44px] min-w-[44px] -my-2 -mr-3 inline-flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          aria-label="關閉提示"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
