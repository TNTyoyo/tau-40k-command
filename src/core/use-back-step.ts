import { useEffect, useRef } from 'react';

const MARK = 'gateBackStep';
const isMarked = () => Boolean((window.history.state as Record<string, unknown> | null)?.[MARK]);

/**
 * 手機的返回鍵和網站的「←」做同一件事。
 * 不在首頁時多放一筆瀏覽紀錄，返回鍵只會用掉它；回到首頁就收走，讓返回鍵照常離開網站。
 */
export function useBackStep(canGoBack: boolean, onBack: () => void): void {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (!canGoBack) {
      if (isMarked()) window.history.back();
      return;
    }
    const arm = () => {
      if (!isMarked()) window.history.pushState({ ...window.history.state, [MARK]: true }, '');
    };
    arm();
    const onPop = () => {
      if (isMarked()) return;
      // 先補一筆；如果這一步就回到首頁，上面的分支會把它收走
      arm();
      latest.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [canGoBack]);
}
