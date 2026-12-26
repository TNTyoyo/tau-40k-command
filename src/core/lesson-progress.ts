/** 規則練習做到哪、猜對哪幾題。只影響練習頁，和軍表、對戰的存檔分開放。 */
export interface GroupProgress {
  /** 下一題是第幾題（從 0 開始）；等於題數代表做完了 */
  at: number;
  right: string[];
}
export type LessonProgress = Record<string, GroupProgress>;

const KEY = 'lesson-progress';

/** 內容不對的部分當作沒做過 */
export function decodeLessonProgress(text: string | null): LessonProgress {
  const out: LessonProgress = {};
  try {
    const v: unknown = JSON.parse(text ?? '{}');
    if (!v || typeof v !== 'object') return out;
    for (const [id, g] of Object.entries(v as Record<string, Partial<GroupProgress> | null>)) {
      if (!g || !Number.isInteger(g.at) || (g.at as number) < 0) continue;
      out[id] = { at: g.at as number, right: Array.isArray(g.right) ? g.right.filter((x) => typeof x === 'string') : [] };
    }
  } catch {
    // 讀不懂就從頭開始
  }
  return out;
}

/** 答完一題：記住猜對沒有。照順序做才往前移，從查規則跳進來做的那題不會讓前面的被略過。 */
export function answerLesson(p: LessonProgress, group: string, index: number, lessonId: string, right: boolean): LessonProgress {
  const old = p[group] ?? { at: 0, right: [] };
  const others = old.right.filter((id) => id !== lessonId);
  return { ...p, [group]: { at: index === old.at ? index + 1 : old.at, right: right ? [...others, lessonId] : others } };
}

export function loadLessonProgress(): LessonProgress {
  try {
    return decodeLessonProgress(localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function saveLessonProgress(p: LessonProgress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // 存不了只是下次從頭做，不影響練習
  }
}
