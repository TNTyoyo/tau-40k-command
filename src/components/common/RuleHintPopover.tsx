import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, HelpCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore.ts';

interface RuleHintPopoverProps {
  title: string;
  summaryZh: string;
  glossaryQuery: string;
  align?: 'left' | 'right';
}

/**
 * Lightweight inline `?` tooltip/popover for 11th Edition builder terms (DP, Repetition Tax, Enhancement Cap).
 * Works cleanly on both desktop click/focus and mobile tap, with a direct jump link to the Glossary entry.
 */
export const RuleHintPopover: React.FC<RuleHintPopoverProps> = ({
  title,
  summaryZh,
  glossaryQuery,
  align = 'left',
}) => {
  const openGlossaryTerm = useAppStore((s) => s.openGlossaryTerm);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);

  // Keep the bubble inside the screen on phones, wherever the `?` sits in the line
  useLayoutEffect(() => {
    const tip = tipRef.current;
    if (!open || !tip) return;
    const { left, right } = tip.getBoundingClientRect();
    const max = document.documentElement.clientWidth - 8;
    const shift = left < 8 ? 8 - left : right > max ? max - right : 0;
    if (shift) tip.style.transform = `translateX(${shift}px)`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center align-middle">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={`查看「${title}」規則說明`}
        aria-expanded={open}
        title={`${title}：${summaryZh}`}
        className="inline-flex items-center justify-center w-4 h-4 ml-1 rounded-full text-[var(--text-muted)] hover:text-[var(--accent-cyan)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-cyan)] cursor-pointer transition"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {open && (
        <span
          ref={tipRef}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`absolute top-full mt-1.5 z-50 w-64 sm:w-72 rounded-xl border border-[var(--accent-cyan)]/60 bg-[var(--bg-surface)] shadow-xl p-3 text-left font-sans font-normal text-xs text-[var(--text-main)] space-y-2 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <span className="block font-black text-[var(--accent-gold)]">{title}</span>
          <span className="block leading-relaxed text-[var(--text-muted)]">{summaryZh}</span>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openGlossaryTerm(glossaryQuery);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--accent-cyan)] hover:underline cursor-pointer"
          >
            <BookOpen className="w-3 h-3 shrink-0" />
            <span>前往規則詞典查看完整條文 →</span>
          </button>
        </span>
      )}
    </span>
  );
};
