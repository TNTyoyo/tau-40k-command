import type { ActiveBattleState } from '../types/schema.ts';

/** 引導模式在近戰階段裡走到哪一小步。只影響畫面，所以不放進對戰存檔和復原紀錄。 */
export interface GuidedSpot {
  scoring: boolean;
  fight: 0 | 1 | 2;
}

/** 畫面上的位置：部署、近戰小步驟和計分頁都不在對戰存檔裡 */
export interface ViewSpot extends GuidedSpot {
  deploy: boolean;
}

/** 一次只換畫面的移動。top 是當時最新的那筆復原紀錄，用來判斷它發生在哪個對戰改動之後。 */
export interface ViewStep {
  battleId: string;
  top: ActiveBattleState | undefined;
  from: ViewSpot;
}

/** 按「復原」時，最後做的是換畫面就只退畫面（回傳 to）；否則 to 是 null，由呼叫的人復原對戰改動。 */
export function planGuidedUndo(
  battle: ActiveBattleState,
  undoStack: ActiveBattleState[],
  steps: ViewStep[],
  now: ViewSpot
): { to: ViewSpot | null; steps: ViewStep[] } {
  const top = undoStack[0];
  // 對戰改動已經從別的地方（提示上的按鈕、退回上一回合）復原掉的，跟著作廢
  const live = steps.filter((s) => s.battleId === battle.id && (s.top === undefined || undoStack.includes(s.top)));
  const last = live[live.length - 1];
  if (last && last.top === top) return { to: last.from, steps: live.slice(0, -1) };
  // 重新整理後沒有畫面紀錄：最後的改動是走進近戰，就代表之後只換過畫面
  if (battle.phase === 'fight' && !now.deploy && top?.phase !== 'fight' && !last) {
    if (now.scoring) return { to: { deploy: false, scoring: false, fight: 2 }, steps: live };
    if (now.fight > 0) return { to: { ...now, fight: (now.fight - 1) as 0 | 1 }, steps: live };
  }
  return { to: null, steps: live };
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

const DEPLOYED_KEY = 'guided-deployed';
const deployedIds = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(DEPLOYED_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

/** 部署只是引導畫面多出來的一步，對戰存檔裡沒有；記住做完了，切陣營或重開才不會退回部署。 */
export const isDeployDone = (battleId: string): boolean => deployedIds().includes(battleId);

export function markDeployDone(battleId: string, done: boolean): void {
  const others = deployedIds().filter((id) => id !== battleId);
  try {
    localStorage.setItem(DEPLOYED_KEY, JSON.stringify(done ? [battleId, ...others].slice(0, 12) : others));
  } catch {
    // 存不了只是要多按一下
  }
}

export function clearGuidedSpot(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 同上
  }
}
