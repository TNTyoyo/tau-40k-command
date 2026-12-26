import React from 'react';
import { enhancementLineZh, type EnhancementView } from '../../core/enhancement-view.ts';
import { RuleText } from '../../core/glossary-parser.tsx';

/** The Enhancement a character carries, with what it does, on every unit card in battle. */
export const EnhancementNote: React.FC<{ view: EnhancementView | null }> = ({ view }) =>
  view === null ? null : view.chosen ? (
    <div
      data-testid="unit-enhancement"
      className="rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] px-3 py-2 text-sm leading-relaxed"
    >
      <b className="text-[var(--accent-gold)]">{enhancementLineZh(view)}</b>
      <span className="text-xs text-[var(--text-muted)]">
        {view.nameEn !== view.nameZh ? ` ${view.nameEn}` : ''}（+{view.points} 分）
      </span>
      <div className="text-xs">
        <RuleText text={view.textZh} />
      </div>
    </div>
  ) : (
    <p data-testid="unit-enhancement" className="text-xs text-[var(--text-muted)]">
      {enhancementLineZh(view)}
    </p>
  );
