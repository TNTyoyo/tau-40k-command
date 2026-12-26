import React from 'react';
import { OFFICIAL_RULES_URL_ZH } from '../../data/ruleset-meta.ts';

interface LegalFooterBarProps {
  onReport: () => void;
  onChangelog: () => void;
  siteVersion: string;
  rulesetVersion: string;
  dataUpdatedAt: string;
}

/** Two short lines: it sits under every page, so it must not add a third of a screen to each of them. */
export const LegalFooterBar: React.FC<LegalFooterBarProps> = ({
  onReport,
  onChangelog,
  siteVersion,
  rulesetVersion,
  dataUpdatedAt,
}) => {
  const link = 'min-h-[44px] inline-flex items-center underline underline-offset-4 cursor-pointer hover:text-[var(--text-main)]';
  return (
    <footer className="max-w-7xl w-full mx-auto px-3.5 sm:px-6 pb-2 no-print text-xs leading-relaxed text-[var(--text-muted)]">
      <div className="border-t border-[var(--border-main)] pt-2">
        <p>
          非官方工具，與 Games Workshop 無關；點數與規則以官方 Warhammer 40,000 App 為準。資料：{rulesetVersion}，{dataUpdatedAt} 更新。
        </p>
        <div className="flex flex-wrap items-center gap-x-4">
          <span data-testid="site-version">網站版本：{siteVersion}</span>
          <button type="button" data-testid="open-changelog" onClick={onChangelog} className={link}>
            更新紀錄
          </button>
          <button type="button" data-testid="open-problem-report" onClick={onReport} className={link}>
            回報問題
          </button>
          <a href={OFFICIAL_RULES_URL_ZH} target="_blank" rel="noopener noreferrer" className={link}>
            官方規則
          </a>
        </div>
      </div>
    </footer>
  );
};
