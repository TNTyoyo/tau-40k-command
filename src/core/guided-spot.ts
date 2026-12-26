import type { ActiveBattleState } from '../types/schema.ts';

/** 引導模式在近戰階段裡走到哪一小步。只影響畫面，所以不放進對戰存檔和復原紀錄。 */
export interface GuidedSpot {
  scoring: boolean;
  fight: 0 | 1 | 2;
}

const KEY = 'guided-battle-spot';
const turnOf = (b: ActiveBattleState) => `${b.id}|${b.round}|${b.activeTurn}|${b.viewingPlayer ?? 'A'}|${b.phase}`;

export function encodeGuidedSpot(b: ActiveBattleState, spot: GuidedSpot): string {
  return JSON.stringify({ at: turnOf(b), ...spot });
}

/** 只有同一場、同一個回合的紀錄才有效；內容不對就當作沒有。 */
export function decodeGuidedSpot(b: ActiveBattleState, text: string | null): GuidedSpot | null {
  if (!text || b.phase !== 'fight') return null;
  try {
    const v = JSON.parse(text) as { at?: unknown; scoring?: unknown; fight?: unknown };
    if (v.at !== turnOf(b)) return null;
    return { scoring: v.scoring === true, fight: v.fight === 1 || v.fight === 2 ? v.fight : 0 };
  } catch {
    return null;
  }
}

export function loadGuidedSpot(b: ActiveBattleState): GuidedSpot | null {
  try {
    return decodeGuidedSpot(b, localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveGuidedSpot(b: ActiveBattleState, spot: GuidedSpot): void {
  try {
    localStorage.setItem(KEY, encodeGuidedSpot(b, spot));
  } catch {
    // 存不了只是重開後要多按幾下，不影響對戰
  }
}

export function clearGuidedSpot(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 同上
  }
}
