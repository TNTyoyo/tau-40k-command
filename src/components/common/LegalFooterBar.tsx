import React, { useState } from 'react';
import { Bug, Check, Copy, ExternalLink, ShieldAlert } from 'lucide-react';
import { OFFICIAL_RULES_URL_ZH } from '../../data/ruleset-meta.ts';
import type { AppNavTab } from '../../store/useAppStore.ts';

interface LegalFooterBarProps {
  activeTab: AppNavTab;
  siteVersion: string;
  rulesetVersion: string;
  dataUpdatedAt: string;
}

const GITHUB_ISSUE_BASE = 'https://github.com/TNTyoyo/tau-40k-command/issues/new';

export const LegalFooterBar: React.FC<LegalFooterBarProps> = ({
  activeTab,
  siteVersion,
  rulesetVersion,
  dataUpdatedAt,
}) => {
  const [copied, setCopied] = useState(false);

  const issueTitle = encodeURIComponent(`[資料/規則回報] ${activeTab} 頁面回報 (${rulesetVersion})`);
  const issueBody = encodeURIComponent(
    [
      '### 回報項目',
      '- 所在分頁：' + activeTab,
      '- 網站版本：' + siteVersion,
      '- 規則版本：' + rulesetVersion,
      '- 資料更新日期：' + dataUpdatedAt,
      '- 項目類型：（點數差異 / 規則勘誤 / 翻譯建議 / 功能異常）',
      '',
      '### 具體說明（請附上官方 App 或官方文件截圖／頁碼）',
      '- 頁面目前顯示：',
      '- 應修正為：',
    ].join('\n')
  );
  const issueUrl = `${GITHUB_ISSUE_BASE}?title=${issueTitle}&body=${issueBody}`;

  const handleCopyFallback = async () => {
    const text = `40K對戰助手 11E 錯誤回報\n分頁: ${activeTab}\n網站版本: ${siteVersion}\n規則版本: ${rulesetVersion}\n資料日期: ${dataUpdatedAt}\n問題描述: `;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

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

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-btn px-3 py-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] text-[var(--text-main)] hover:border-[var(--accent-gold)] font-bold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Bug className="w-3.5 h-3.5 text-[var(--accent-danger)]" />
              回報錯誤
              <ExternalLink className="w-3 h-3 text-[var(--text-muted)]" />
            </a>
            <button
              type="button"
              onClick={handleCopyFallback}
              className="touch-btn px-2.5 py-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              title="離線複製回報範本"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[var(--accent-emerald)]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已複製' : '範本'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-[var(--border-main)] text-[11px] font-mono-hud text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span data-testid="site-version">網站版本：{siteVersion}</span>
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
