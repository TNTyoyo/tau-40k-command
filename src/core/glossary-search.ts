import { GLOSSARY_ALIASES, LESSON_ALIASES, PASSING_WORD_IDS } from '../data/glossary-aliases.ts';
import { LESSONS, type Lesson } from '../data/newcomer-lessons.ts';
import type { GlossaryEntry } from '../types/schema.ts';

export type GlossaryResult = { kind: 'entry'; entry: GlossaryEntry } | { kind: 'lesson'; lesson: Lesson };

/** 整句話只列最相關的幾條 */
const SENTENCE_LIMIT = 6;

const plain = (s: string) => s.trim().toLowerCase();
/** 句子裡有沒有這個詞。英文要整個字對上，不然 AP 會對到 rapid */
function mentions(sentence: string, word: string): boolean {
  if (word.length < 2) return false;
  if (!/^[\x20-\x7e]+$/.test(word)) return sentence.includes(word);
  return new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(sentence);
}

interface Candidate {
  result: GlossaryResult;
  id: string;
  terms: string[];
  aliases: string[];
  body: string;
}

/**
 * 先用整段字找；一條都沒有，才拿句子裡的規則詞找（「突進後能開槍嗎」→「突進」）。
 * 真的沒寫過就回空的，不硬湊。
 */
export function searchGlossary(
  entries: GlossaryEntry[],
  query: string,
  tipOf: (entry: GlossaryEntry) => string = () => ''
): { results: GlossaryResult[]; fromSentence: boolean } {
  const q = plain(query).replace(/[?？!！。，、～~]+/g, ' ').trim();
  if (!q) return { results: [], fromSentence: false };
  const candidates: Candidate[] = [
    ...entries.map((entry) => ({
      result: { kind: 'entry', entry } as const,
      id: entry.id,
      terms: entry.terms.map(plain),
      aliases: GLOSSARY_ALIASES[entry.id] ?? [],
      body: plain([entry.plainZh, entry.coreRule || entry.exactRule || '', tipOf(entry)].join('\n')),
    })),
    ...LESSONS.map((lesson) => ({
      result: { kind: 'lesson', lesson } as const,
      id: lesson.id,
      terms: [],
      aliases: LESSON_ALIASES[lesson.id] ?? [],
      body: plain(`${lesson.titleZh}\n${lesson.rememberZh}`),
    })),
  ];

  const direct = candidates.flatMap((c) => {
    // 少見的 FAQ 不能把基本規則擠下去
    const score = Math.max(
      ...c.terms.map((t) => (t === q ? 4 : t.includes(q) ? (/faq/.test(t) ? -1 : 2) : -2)),
      ...c.aliases.map((a) => (a === q ? 3 : a.includes(q) ? 1 : -2)),
      // 題目只有內文提到時排在詞條後面
      c.body.includes(q) ? (c.result.kind === 'lesson' ? -0.5 : 0) : -2
    );
    return score > -2 ? [{ result: c.result, score }] : [];
  });
  if (direct.length > 0) {
    return { results: direct.sort((a, b) => b.score - a.score).map((x) => x.result), fromSentence: false };
  }

  const found = candidates.flatMap((c) => {
    const words = [...new Set([...c.terms, ...c.aliases])].filter((w) => !/faq/.test(w) && mentions(q, w));
    // 「隊形」和「拉多開」都提到，比只提到一個更像在問這條；被長詞包住的短詞不重複算
    const own = words.filter((w) => !words.some((x) => x !== w && x.includes(w)));
    const score = own.reduce((n, w) => n + w.length + 2, 0) * (PASSING_WORD_IDS.has(c.id) ? 0.1 : 1);
    return score > 0 ? [{ result: c.result, score }] : [];
  });
  return {
    results: found.sort((a, b) => b.score - a.score).slice(0, SENTENCE_LIMIT).map((x) => x.result),
    fromSentence: found.length > 0,
  };
}
