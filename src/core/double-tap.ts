/** 換到下一個畫面後，這段時間內再按同一顆按鈕，算是手快多按的 */
export const DOUBLE_TAP_MS = 500;

export const isDoubleTap = (lastAt: number, now: number): boolean => now - lastAt < DOUBLE_TAP_MS;
