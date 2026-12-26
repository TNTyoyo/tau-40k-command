import React from 'react';
import { Bug, ExternalLink, ShieldAlert } from 'lucide-react';
import { OFFICIAL_RULES_URL_ZH } from '../../data/ruleset-meta.ts';

interface LegalFooterBarProps {
  onReport: () => void;
  onChangelog: () => void;
  siteVersion: string;
  rulesetVersion: string;
  dataUpdatedAt: string;
}

export const LegalFooterBar: React.FC<LegalFooterBarProps> = ({
  onReport,
  onChangelog,
  siteVersion,
  rulesetVersion,
  dataUpdatedAt,
}) => {
  return (
    <footer className="max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-2 pb-4 no-print">
      <div className="tac-card p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0 basis-60 flex-1">
            <ShieldAlert className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-[var(--text-muted)]">
              <strong className="text-[var(--text-main)]">非官方聲明：</strong>
              本工具與 Games Workshop 無關；所有單位點數與規則以官方 Warhammer 40,000 App 為準。
            </div>
          </div>

          <button
            type="button"
            data-testid="open-problem-report"
            onClick={onReport}
            className="touch-btn min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[var(--text-main)] hover:border-[var(--accent-gold)] font-bold text-xs inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
          >
            <Bug className="w-3.5 h-3.5 text-[var(--accent-danger)]" />
            回報問題
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[var(--border-main)] text-[11px] font-mono-hud text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span data-testid="site-version">網站版本：{siteVersion}</span>
            <button
              type="button"
              data-testid="open-changelog"
              onClick={onChangelog}
              className="min-h-[44px] text-[var(--accent-cyan)] underline underline-offset-4 cursor-pointer"
            >
              更新紀錄
            </button>
            <span>資料版本：{rulesetVersion}</span>
            <a
              href={OFFICIAL_RULES_URL_ZH}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent-cyan)] hover:underline inline-flex items-center gap-1"
            >
              官方 11E 繁中規則參照
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <span>最後更新：{dataUpdatedAt}</span>
        </div>
      </div>
    </footer>
  );
};
