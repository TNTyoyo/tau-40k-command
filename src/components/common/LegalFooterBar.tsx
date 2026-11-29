import React, { useState } from 'react';
import { Bug, Check, Copy, ExternalLink, ShieldAlert } from 'lucide-react';
import type { AppNavTab } from '../../store/useAppStore.ts';

interface LegalFooterBarProps {
  activeTab: AppNavTab;
  rulesetVersion: string;
  dataUpdatedAt: string;
}

const GITHUB_ISSUE_BASE = 'https://github.com/TNTyoyo/tau-40k-command/issues/new';

export const LegalFooterBar: React.FC<LegalFooterBarProps> = ({
  activeTab,
  rulesetVersion,
  dataUpdatedAt,
}) => {
  const [copied, setCopied] = useState(false);

  const issueTitle = encodeURIComponent(`[資料/規則回報] ${activeTab} 頁面回報 (${rulesetVersion})`);
  const issueBody = encodeURIComponent(
    [
      '### 回報項目',
      '- 所在分頁：' + activeTab,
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
    const text = `T'au Tactical Command 錯誤回報\n分頁: ${activeTab}\n規則版本: ${rulesetVersion}\n資料日期: ${dataUpdatedAt}\n問題描述: `;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <footer className="max-w-7xl w-full mx-auto px-3 sm:px-5 pt-2 pb-6 no-print">
      <div className="rounded-lg border border-amber-500/40 bg-[var(--bg-surface)] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed text-[var(--text-main)]">
              <strong className="text-amber-300">非官方聲明：</strong>
              本工具為玩家社群製作之非官方輔助程式，<strong>與 Games Workshop 無關</strong>
              ；所有單位點數、規則條文與平衡勘誤一律以官方 Warhammer 40,000 App 與正式出版物為準。規則文字均為獨立整理，不複製第三方站點內容或圖片。
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <a
              href={issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-btn px-3 py-1.5 rounded border border-red-500/60 bg-red-500/10 text-red-300 hover:bg-red-500/20 font-bold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Bug className="w-3.5 h-3.5" />
              回報錯誤
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={handleCopyFallback}
              className="touch-btn px-2.5 py-1.5 rounded border border-[var(--border-main)] bg-[var(--bg-inset)] text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              title="離線時可複製回報範本"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? '已複製範本' : '離線範本'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-main)] text-[11px] font-mono-hud text-[var(--text-muted)]">
          <span>
            規則版本：{rulesetVersion} · 陣營資料更新：{dataUpdatedAt}
          </span>
          <span>已知待核對：探路者 10 人（85 / 90 分）· 觀測後射擊（待官方確認）</span>
        </div>
      </div>
    </footer>
  );
};
