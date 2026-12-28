import type { UnitDatasheet } from '../types/schema.ts';

/** Shown wherever a unit's weapons or abilities were never checked against the 11th edition source. */
export const UNVERIFIED_UNIT_NOTE_ZH = '武器數值與技能尚未核對 11 版官方資料，請以官方 40K App 為準。';

/** 強化給的武器：數值寫在付費規則書裡，公開文件查不到。 */
export const PENDING_WEAPON_NOTE_ZH = '這把武器的數值還沒查到官方公開文件，請對一下你的規則書或官方 App。';

const MARKER = /(?:\/\/\s*)?TODO:?\s*(?:待勘誤核對\s*\(11E\)|11E)(?:\s*待查證)?/g;
const ENGLISH_KEYS = new Set(['ruleText', 'ruleName', 'sourceNote']);

/** Turns the data files' `TODO: 待勘誤核對 (11E)` marker into words a player understands. */
export function plainPendingText(text: string, english = false): string {
  if (!text.includes('TODO')) return text;
  if (english) return text.replace(MARKER, 'pending official check');
  return text
    .replace(MARKER, '待官方確認')
    .replace(/待官方確認\s*(完整[^（）()。；]*)/g, '$1待官方確認');
}

/**
 * Applies plainPendingText to every string of a data tree. Unchanged branches keep their identity,
 * and only plain objects and arrays are walked, so components and functions pass through untouched.
 */
export function withPlainPendingText<T>(root: T): T {
  const seen = new Map<object, unknown>();
  const walk = (value: unknown, key: string): unknown => {
    if (typeof value === 'string') {
      return plainPendingText(value, key.endsWith('En') || ENGLISH_KEYS.has(key));
    }
    if (value === null || typeof value !== 'object') return value;
    const proto = Object.getPrototypeOf(value);
    if (!Array.isArray(value) && proto !== Object.prototype) return value;
    if (seen.has(value)) return seen.get(value);
    seen.set(value, value);
    let next: unknown = value;
    if (Array.isArray(value)) {
      const items = value.map((item) => walk(item, key));
      if (items.some((item, i) => item !== value[i])) next = items;
    } else {
      const entries = Object.entries(value).map(([k, v]) => [k, walk(v, k), v] as const);
      if (entries.some(([, after, before]) => after !== before)) {
        next = Object.fromEntries(entries.map(([k, after]) => [k, after]));
      }
    }
    seen.set(value, next);
    return next;
  };
  return walk(root, '') as T;
}

/** True when the unit's weapon numbers and ability wording are still waiting for an official check. */
export function hasUnverifiedStats(unit: Pick<UnitDatasheet, 'pointsPendingNoteZh'>): boolean {
  return /武器/.test(unit.pointsPendingNoteZh ?? '');
}
