import {
  FACTION_QUIZ_PROFILES,
  QUIZ_QUESTIONS,
  STYLE_MOODS,
  STYLE_NAMES,
  type QuizQuestionId,
} from '../data/faction-quiz.ts';
import { FACTION_CATALOG, type FactionCatalogEntry } from './faction-catalog.ts';

export type QuizAnswers = Partial<Record<QuizQuestionId, string>>;

export interface QuizMatch {
  faction: FactionCatalogEntry;
  introZh: string;
  /** 最多 3 個，從最合的排起，接在「因為你」後面 */
  reasonsZh: string[];
}

export const isQuizDone = (answers: QuizAnswers): boolean => QUIZ_QUESTIONS.every((q) => answers[q.id]);

/** 依答案排出最合的 3 個陣營。星際戰士各戰團很像，只留最合的一個，另外兩個位置讓給不同的選擇。 */
export function rankFactions(answers: QuizAnswers, count = 3): QuizMatch[] {
  const ranked = FACTION_CATALOG.filter((f) => f.status === 'ready' && FACTION_QUIZ_PROFILES[f.id])
    .map((faction, order) => {
      const { fit, introZh } = FACTION_QUIZ_PROFILES[faction.id];
      const points = QUIZ_QUESTIONS.map((q) => {
        const picked = q.options.find((o) => o.id === answers[q.id]);
        const level = picked ? (fit[q.id][picked.id] ?? 0) : 0;
        return { score: level * q.weight, level, reasonZh: picked?.reasonZh ?? '' };
      });
      return {
        order,
        score: points.reduce((n, p) => n + p.score, 0),
        match: {
          faction,
          introZh,
          reasonsZh: points
            .filter((p) => p.level >= 2)
            .sort((a, b) => b.score - a.score)
            .slice(0, 3)
            .map((p) => p.reasonZh),
        },
      };
    })
    .sort((a, b) => b.score - a.score || a.order - b.order);

  const out: QuizMatch[] = [];
  for (const { match } of ranked) {
    if (match.faction.group === 'space-marines' && out.some((m) => m.faction.group === 'space-marines')) continue;
    out.push(match);
    if (out.length === count) break;
  }
  return out;
}

/** 「樂天的衝鋒型」 */
export function describeStyle(answers: QuizAnswers): { titleZh: string; noteZh: string } {
  const style = STYLE_NAMES[answers.fight ?? ''];
  return { titleZh: `${STYLE_MOODS[answers.setback ?? ''] ?? ''}${style?.nameZh ?? ''}`, noteZh: style?.noteZh ?? '' };
}

/** 傳給朋友的文字：稱號、三個陣營，不含任何個人資料 */
export function buildQuizShareText(answers: QuizAnswers): string {
  const [best, ...others] = rankFactions(answers);
  return [
    `我是「${describeStyle(answers).titleZh}」，最適合我的戰鎚 40K 陣營是「${best.faction.nameZh}」！`,
    `另外兩個：${others.map((m) => m.faction.nameZh).join('、')}。`,
    '6 題測出你適合哪個陣營：',
  ].join('\n');
}
