import { useEffect, useRef } from 'react';

const MARK = 'gateBackStep';

/** 只用到這幾樣，測試可以換成假的 */
export interface BackHistory {
  readonly state: unknown;
  pushState(state: unknown, title: string): void;
  back(): void;
}

/**
 * 手機的返回鍵：有視窗開著時，關掉最上面那一個；都沒有了才離開網站。
 * 整個網站共用「一筆」多放的瀏覽紀錄，返回鍵只會用掉它；視窗用 ✕ 關掉時也會收走，不會越積越多。
 */
export function createBackStack(history: BackHistory, later: (fn: () => void) => void) {
  const steps: { run: () => void }[] = [];
  let retracting = false;
  const isMarked = () => Boolean((history.state as Record<string, unknown> | null)?.[MARK]);
  const sync = () => {
    if (retracting) return;
    if (steps.length > 0 && !isMarked()) {
      history.pushState({ ...(history.state as object | null), [MARK]: true }, '');
    } else if (steps.length === 0 && isMarked()) {
      retracting = true;
      history.back();
    }
  };
  return {
    sync,
    /** base 是墊底的一步：不管什麼時候加，都最後才輪到它 */
    add(run: () => void, base = false): () => void {
      const step = { run };
      if (base) steps.unshift(step);
      else steps.push(step);
      sync();
      return () => {
        steps.splice(steps.indexOf(step), 1);
        // 關一個、開下一個常常是同一下，等全部換好再決定要不要收走那筆紀錄
        later(sync);
      };
    },
    onPop() {
      if (retracting) {
        // 這是我們自己收走的，不是玩家按返回；等待期間可能又開了新的視窗
        retracting = false;
        sync();
        return;
      }
      if (isMarked()) return;
      steps[steps.length - 1]?.run();
      later(sync);
    },
  };
}

let shared: ReturnType<typeof createBackStack> | undefined;
function getBackStack() {
  if (!shared) {
    shared = createBackStack(window.history, (fn) => window.setTimeout(fn, 0));
    window.addEventListener('popstate', shared.onPop);
  }
  return shared;
}

/** active 時，手機的返回鍵改成執行 onBack（關視窗、回上一步）。後開的先關。 */
export function useBackStep(active: boolean, onBack: () => void, base = false): void {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    const stack = getBackStack();
    if (!active) {
      stack.sync();
      return;
    }
    return stack.add(() => latest.current(), base);
  }, [active]);
}
