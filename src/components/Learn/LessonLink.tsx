import React, { useEffect, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { createPortal } from 'react-dom';
import { Eye, X } from 'lucide-react';
import { GLOSSARY_LESSONS, type LessonGroupId } from '../../data/newcomer-lessons.ts';
import { NewcomerLessons } from './NewcomerLessons.tsx';

/** 在規則說明裡放一顆按鈕，蓋上一層看圖練習，關掉就回到原本的地方 */
export const LessonLink: React.FC<{ group: LessonGroupId; lesson?: string; labelZh: string }> = ({ group, lesson, labelZh }) => {
  const [open, setOpen] = useState(false);
  useBackStep(open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);
  return (
    <>
      <button
        type="button"
        data-testid="lesson-link"
        onClick={() => setOpen(true)}
        className="w-full min-h-[48px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)] inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[var(--faction-primary)] transition"
      >
        <Eye className="w-4 h-4 shrink-0" /> {labelZh}
      </button>
      {open && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="看圖猜規則"
          data-testid="lesson-overlay"
          data-lesson-scroll
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-[var(--bg-page)] text-[var(--text-main)]"
        >
          <div className="lesson-main mx-auto px-5 pb-6 pt-[calc(0.75rem+var(--safe-top))]">
            <div className="flex justify-end">
              <button type="button" data-testid="lesson-close" onClick={() => setOpen(false)} className="min-h-[44px] px-3 rounded-xl border border-[var(--border-main)] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <X className="w-4 h-4" /> 關掉，回到剛才
              </button>
            </div>
            <NewcomerLessons startGroup={group} startLesson={lesson} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
};

/** 這個詞條有對應的題目才會出現 */
export const GlossaryLessonLink: React.FC<{ entryId: string }> = ({ entryId }) => {
  const target = GLOSSARY_LESSONS[entryId];
  return target ? <LessonLink group={target.group} lesson={target.lesson} labelZh="看圖練習這條規則" /> : null;
};
