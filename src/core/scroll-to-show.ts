/** 要往下捲多少，才能讓整塊內容露在頁首和底部按鈕之間。
 *  只捲剛好夠的距離；內容比畫面高時，優先保留開頭，不會捲過頭。 */
export function scrollDeltaToShow(box: { top: number; bottom: number; viewTop: number; viewBottom: number }, gap = 8): number {
  const needed = box.bottom + gap - box.viewBottom;
  const room = box.top - gap - box.viewTop;
  return Math.max(0, Math.round(Math.min(needed, room)));
}
