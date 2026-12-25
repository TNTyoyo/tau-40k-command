import type { MatchReportRecord } from '../types/schema.ts';

export const MATCH_TREND_KEY = 'tau40k_match_history_v1';
export const MATCH_TREND_MAX = 10;
const ADVANCED_HINT_KEY = 'tau40k_advanced_hint_dismissed_v1';
/** Settled battles before the report page offers the full mode to a novice */
export const ADVANCED_HINT_AFTER = 3;

export interface MatchTrendEntry {
  id: string;
  playedAt: string;
  myFactionId: string;
  myFactionZh: string;
  oppName: string;
  myPrimary: number;
  mySecondary: number;
  myTotal: number;
  oppTotal: number;
  result: 'win' | 'loss' | 'draw';
}

export interface MatchTrendSummary {
  games: number;
  wins: number;
  winRatePct: number;
  avgPrimary: number;
  avgSecondary: number;
}

function isEntry(x: unknown): x is MatchTrendEntry {
  if (!x || typeof x !== 'object') return false;
  const e = x as Record<string, unknown>;
  return (
    ['id', 'playedAt', 'myFactionId', 'myFactionZh', 'oppName'].every((k) => typeof e[k] === 'string') &&
    ['myPrimary', 'mySecondary', 'myTotal', 'oppTotal'].every((k) => Number.isFinite(e[k])) &&
    (e.result === 'win' || e.result === 'loss' || e.result === 'draw')
  );
}

/** Newest first. Broken or blocked storage reads as "no games yet". */
export function readMatchTrend(): MatchTrendEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(MATCH_TREND_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isEntry).slice(0, MATCH_TREND_MAX) : [];
  } catch {
    return [];
  }
}

/** Settling the same battle again updates its entry; the oldest game drops out past the limit. */
export function recordMatchTrend(entry: MatchTrendEntry): void {
  try {
    const next = [entry, ...readMatchTrend().filter((e) => e.id !== entry.id)].slice(0, MATCH_TREND_MAX);
    localStorage.setItem(MATCH_TREND_KEY, JSON.stringify(next));
  } catch {
    // A full or blocked storage must never stop the report from being saved
  }
}

export function clearMatchTrend(): void {
  try {
    localStorage.removeItem(MATCH_TREND_KEY);
  } catch {
    // Nothing to clear when storage is blocked
  }
}

export function summarizeMatchTrend(entries: MatchTrendEntry[]): MatchTrendSummary {
  const games = entries.length;
  const wins = entries.filter((e) => e.result === 'win').length;
  const avg = (key: 'myPrimary' | 'mySecondary') =>
    games === 0 ? 0 : Math.round((entries.reduce((n, e) => n + e[key], 0) / games) * 10) / 10;
  return {
    games,
    wins,
    winRatePct: games === 0 ? 0 : Math.round((wins / games) * 100),
    avgPrimary: avg('myPrimary'),
    avgSecondary: avg('mySecondary'),
  };
}

/** Real settlements only: the built-in demo report does not count. */
export function countSettledBattles(history: MatchReportRecord[]): number {
  return Math.max(
    history.filter((r) => !r.isSample && !r.id.startsWith('sample-')).length,
    readMatchTrend().length
  );
}

export function isAdvancedHintDismissed(): boolean {
  try {
    return localStorage.getItem(ADVANCED_HINT_KEY) === '1';
  } catch {
    return true;
  }
}

export function dismissAdvancedHint(): void {
  try {
    localStorage.setItem(ADVANCED_HINT_KEY, '1');
  } catch {
    // Without storage the card stays hidden anyway
  }
}
