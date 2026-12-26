import React, { useState } from 'react';
import { Check, Copy, Send } from 'lucide-react';
import { buildProblemReport, buildReportFormUrl, PROBLEM_KINDS, type ProblemKind } from '../../core/problem-report.ts';
import { LookupSheet } from './UnitInfoSheet.tsx';

/** 不用註冊也能回報：選類型、寫一句話，其他資訊自動附上，再到表單按提交。 */
export const ProblemReportSheet: React.FC<{ context: string[]; onClose: () => void }> = ({ context, onClose }) => {
  const [kind, setKind] = useState<ProblemKind | null>(null);
  const [detail, setDetail] = useState('');
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  const picked = PROBLEM_KINDS.find((k) => k.id === kind);
  const ready = Boolean(kind && detail.trim());
  const text = kind ? buildProblemReport(kind, detail, context) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };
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
          {ready ? (
            <a
              data-testid="problem-send"
              href={buildReportFormUrl(text)}
              target="_blank"
              rel="noopener noreferrer"
              className={mainBtn}
            >
              <Send className="w-4 h-4" />
              送出回報
            </a>
          ) : (
            <button type="button" disabled className={mainBtn}>
              {kind ? '先寫一句說明' : '先選問題類型'}
            </button>
          )}
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            會開啟已經填好的 Google 表單，再按一次「提交」就完成。不用登入，請不要寫個人資料。
          </p>
          <button
            type="button"
            data-testid="problem-copy"
            disabled={!ready}
            onClick={copy}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {result === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {result === 'copied' ? '已複製' : '現在沒網路？先複製起來'}
          </button>
          {result === 'failed' && (
            <p role="alert" className="text-sm font-bold text-[var(--status-warn-text)]">
              複製失敗，請先截圖這個畫面。
            </p>
          )}
        </div>
      </div>
    </LookupSheet>
  );
};
