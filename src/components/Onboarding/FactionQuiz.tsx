import React, { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw, Share2 } from 'lucide-react';
import { copyText } from '../../core/clipboard.ts';
import { isDoubleTap } from '../../core/double-tap.ts';
import { buildQuizShareText, describeStyle, isQuizDone, rankFactions, type QuizAnswers } from '../../core/faction-quiz.ts';
import { QUIZ_QUESTIONS } from '../../data/faction-quiz.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import { FactionEmblem } from '../common/FactionPickerModal.tsx';

export interface QuizState {
  step: number;
  answers: QuizAnswers;
}
export const QUIZ_START: QuizState = { step: 0, answers: {} };

/** 6 題選出適合的陣營。狀態放在首頁，試玩前退回來還看得到結果。 */
export const FactionQuiz: React.FC<{
  state: QuizState;
  onChange: (next: QuizState) => void;
  onTry: (factionId: string) => void;
  onBuild: (factionId: string) => void;
}> = ({ state, onChange, onTry, onBuild }) => {
  const { step, answers } = state;
  const done = step >= QUIZ_QUESTIONS.length && isQuizDone(answers);
  const question = QUIZ_QUESTIONS[Math.min(step, QUIZ_QUESTIONS.length - 1)];

  const lastPickAt = useRef(-Infinity);
  /** 最後一題手快連點時，第二下會落在結果頁的按鈕上，不能就這樣開打 */
  const go = (run: () => void) => {
    if (!isDoubleTap(lastPickAt.current, performance.now())) run();
  };
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.closest('[data-lesson-scroll]')?.scrollTo({ top: 0 });
  }, [step]);

  const showToast = useAppStore((s) => s.showToast);
  const share = async () => {
    const text = buildQuizShareText(answers);
    const url = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
        return;
      } catch (e) {
        // 自己按取消就不用再做什麼；其他失敗改成複製
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    if (await copyText(`${text}\n${url}`)) showToast('已複製，貼給朋友就好', 'success');
  };

  if (done) {
    const style = describeStyle(answers);
    const [best, ...others] = rankFactions(answers);
    return (
      <div className="space-y-4" data-testid="faction-quiz-result">
        <div>
          <p className="text-sm text-[var(--text-muted)]">你是</p>
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-black outline-none" data-testid="faction-quiz-style">
            {style.titleZh}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">{style.noteZh}</p>
        </div>

        <section
          data-testid="faction-quiz-best"
          data-faction={best.faction.id}
          style={{ borderColor: best.faction.accentColor }}
          className="gd-plate rounded-2xl border-2 bg-[var(--bg-surface)] p-4 space-y-3"
        >
          <div className="flex items-center gap-3">
            <FactionEmblem entry={best.faction} size={48} />
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-muted)]">最適合你的陣營</div>
              <div className="text-xl font-black leading-tight">{best.faction.nameZh}</div>
              <div className="text-xs text-[var(--text-muted)]">{best.faction.nameEn}</div>
            </div>
          </div>
          <p className="text-sm leading-relaxed">{best.introZh}</p>
          {best.reasonsZh.length > 0 && (
            <p className="text-sm leading-relaxed text-[var(--text-muted)]">因為你{best.reasonsZh.join('、')}。</p>
          )}
          <button
            type="button"
            data-testid="faction-quiz-try"
            onClick={() => go(() => onTry(best.faction.id))}
            className="w-full min-h-[52px] rounded-2xl gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            用{best.faction.nameZh}試玩一局 <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
          <button
            type="button"
            data-testid="faction-quiz-build"
            onClick={() => go(() => onBuild(best.faction.id))}
            className="w-full min-h-[48px] rounded-2xl border border-[var(--border-strong)] text-sm font-bold cursor-pointer"
          >
            我有模型，直接組軍
          </button>
        </section>

        <button
          type="button"
          data-testid="faction-quiz-share"
          onClick={() => go(() => void share())}
          className="w-full min-h-[48px] rounded-2xl border border-[var(--faction-primary)] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Share2 className="w-4 h-4 shrink-0" /> 傳給朋友，看他是哪一型
        </button>

        <section className="space-y-2">
          <h2 className="text-sm font-black">這兩個也很適合你</h2>
          {others.map((m) => (
            <button
              key={m.faction.id}
              type="button"
              data-testid={`faction-quiz-other-${m.faction.id}`}
              onClick={() => go(() => onTry(m.faction.id))}
              style={{ borderLeftColor: m.faction.accentColor, borderLeftWidth: 4 }}
              className="w-full min-h-[60px] rounded-xl border border-[var(--border-main)] bg-[var(--bg-surface)] px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer"
            >
              <FactionEmblem entry={m.faction} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-black">
                  {m.faction.nameZh} <span className="text-xs font-normal text-[var(--text-muted)]">{m.faction.nameEn}</span>
                </span>
                <span className="block text-xs leading-relaxed">{m.introZh}</span>
                {m.reasonsZh.length > 0 && (
                  <span data-testid="faction-quiz-other-why" className="block text-xs leading-relaxed text-[var(--text-muted)]">
                    因為你{m.reasonsZh.join('、')}。
                  </span>
                )}
              </span>
              <span className="shrink-0 text-xs font-bold text-[var(--faction-text)] inline-flex items-center gap-0.5">
                試玩 <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          ))}
        </section>

        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          結果只是參考。模型要自己組、自己上色，看了最喜歡的那一隊，就是最適合你的。
        </p>
        <button
          type="button"
          data-testid="faction-quiz-again"
          onClick={() => onChange(QUIZ_START)}
          className="w-full min-h-[44px] text-sm font-bold underline underline-offset-4 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> 重新測一次
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="faction-quiz">
      <div className="space-y-2">
        <div className="text-sm font-bold text-[var(--text-muted)]">
          第 {step + 1} 題，共 {QUIZ_QUESTIONS.length} 題
        </div>
        <div aria-hidden="true" className="flex gap-1">
          {QUIZ_QUESTIONS.map((q, i) => (
            <span
              key={q.id}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-[var(--faction-primary)]' : 'bg-[var(--border-main)]'}`}
            />
          ))}
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="pt-2 text-xl font-black leading-snug outline-none">
          {question.titleZh}
        </h1>
        {step === 0 && <p className="text-sm text-[var(--text-muted)]">不用懂規則，選第一個想到的就好。</p>}
      </div>

      <div className="space-y-2.5">
        {question.options.map((o) => {
          const picked = answers[question.id] === o.id;
          return (
            <button
              key={o.id}
              type="button"
              data-testid={`faction-quiz-option-${o.id}`}
              aria-pressed={picked}
              onClick={() => {
                const now = performance.now();
                if (isDoubleTap(lastPickAt.current, now)) return;
                lastPickAt.current = now;
                onChange({ step: step + 1, answers: { ...answers, [question.id]: o.id } });
              }}
              className={`w-full min-h-[64px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-left text-base font-bold cursor-pointer transition ${
                picked
                  ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--faction-primary)]'
              }`}
            >
              {o.labelZh}
              {o.swatches && (
                <span aria-hidden="true" className="flex shrink-0">
                  {o.swatches.map((c, i) => (
                    <span
                      key={c}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-full border-2 border-[var(--border-strong)] ${i > 0 ? '-ml-2' : ''}`}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {step > 0 && (
        <button
          type="button"
          data-testid="faction-quiz-prev"
          onClick={() => onChange({ ...state, step: step - 1 })}
          className="min-h-[44px] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> 上一題
        </button>
      )}
    </div>
  );
};
