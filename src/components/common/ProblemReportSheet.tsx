import React, { useState } from 'react';
import { Check, Copy, Send } from 'lucide-react';
import { buildProblemReport, PROBLEM_KINDS, type ProblemKind } from '../../core/problem-report.ts';
import { LookupSheet } from './UnitInfoSheet.tsx';

const GITHUB_ISSUE_BASE = 'https://github.com/TNTyoyo/tau-40k-command/issues/new';

/** 不用 GitHub 帳號也能回報：選類型、寫一句話，其他資訊自動附上。 */
export const ProblemReportSheet: React.FC<{ context: string[]; onClose: () => void }> = ({ context, onClose }) => {
  const [kind, setKind] = useState<ProblemKind | null>(null);
  const [detail, setDetail] = useState('');
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const picked = PROBLEM_KINDS.find((k) => k.id === kind);
  const ready = Boolean(kind && detail.trim());
  const text = kind ? buildProblemReport(kind, detail, context) : '';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch (e) {
      // 玩家自己關掉分享選單不算失敗
      if ((e as Error).name !== 'AbortError') await copy();
    }
  };
  const issueUrl = `${GITHUB_ISSUE_BASE}?title=${encodeURIComponent(`[回報] ${picked?.label ?? ''}`)}&body=${encodeURIComponent(text)}`;
  const mainBtn =
    'w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';

  return (
    <LookupSheet title="回報問題" subtitle="不用註冊，兩步就好" testId="problem-report" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="text-sm font-black">1. 遇到什麼問題？</div>
          <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-2">
            {PROBLEM_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                data-testid={`problem-${k.id}`}
                aria-pressed={kind === k.id}
                onClick={() => {
                  setKind(k.id);
                  setResult(null);
                }}
                className={`min-h-[48px] px-3 rounded-xl border-2 text-sm font-bold text-left cursor-pointer ${
                  kind === k.id
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-inset)]'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-2">
          <span className="text-sm font-black">2. 用一兩句話說明</span>
          <textarea
            data-testid="problem-detail"
            value={detail}
            rows={3}
            maxLength={500}
            onChange={(e) => {
              setDetail(e.target.value);
              setResult(null);
            }}
            placeholder={picked?.hint ?? '發生了什麼事？'}
            className="tac-input w-full px-3 py-2 text-base"
          />
        </label>

        <details className="text-xs text-[var(--text-muted)]">
          <summary className="min-h-[44px] py-3 font-bold cursor-pointer">會自動附上這些資訊</summary>
          <ul className="space-y-0.5">
            {context.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </details>

        <div className="space-y-2">
          {canShare && (
            <button type="button" data-testid="problem-share" disabled={!ready} onClick={share} className={mainBtn}>
              <Send className="w-4 h-4" />
              {!kind ? '先選問題類型' : !detail.trim() ? '先寫一句說明' : '用 LINE 等 App 傳送'}
            </button>
          )}
          <button
            type="button"
            data-testid="problem-copy"
            disabled={!ready}
            onClick={copy}
            className={
              canShare
                ? 'w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'
                : mainBtn
            }
          >
            {result === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {result === 'copied' ? '已複製，貼到聊天視窗就好' : '複製回報內容'}
          </button>
          {result === 'failed' && (
            <p role="alert" className="text-sm font-bold text-[var(--status-warn-text)]">
              複製失敗，請截圖這個畫面傳給開發者。
            </p>
          )}
          {ready && (
            <a
              href={issueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] flex items-center justify-center text-xs text-[var(--text-muted)] underline underline-offset-4"
            >
              我有 GitHub 帳號，直接在那裡回報
            </a>
          )}
        </div>
      </div>
    </LookupSheet>
  );
};
