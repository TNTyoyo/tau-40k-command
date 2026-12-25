import React from 'react';
import { AlertCircle, Calendar, FileCheck2 } from 'lucide-react';

interface ProvenanceBadgeProps {
  source: string;
  updatedAt: string;
  rulesetVersion?: string;
  pendingNote?: string;
  compact?: boolean;
}

/**
 * Reusable provenance badge displaying rule/data source, last updated date,
 * ruleset version, and an optional "待確認" warning indicator.
 */
export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({
  source,
  updatedAt,
  rulesetVersion,
  pendingNote,
  compact = false,
}) => {
  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${
        compact ? 'text-[11px]' : 'text-xs'
      } text-[var(--text-muted)]`}
    >
      {rulesetVersion && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent-cyan-bg)] border border-[var(--accent-cyan)]/40 text-[var(--accent-cyan)] font-mono-hud font-bold">
          {rulesetVersion}
        </span>
      )}
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-main)]">
        <FileCheck2 className="w-3 h-3 text-[var(--accent-gold)] shrink-0" />
        <span>來源：{source}</span>
      </span>
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--bg-inset)] border border-[var(--border-main)] font-mono-hud">
        <Calendar className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
        <span>更新：{updatedAt}</span>
      </span>
      {pendingNote && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/50 text-amber-300 font-semibold">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>備註：{pendingNote}</span>
        </span>
      )}
    </div>
  );
};
