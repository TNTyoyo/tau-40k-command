/**
 * header：疊在固定頂列上（開戰設定、引導對戰、共用手機的熟手清單，下方內容全部要按得到）
 * below-header：頂列正下方（經典檢視，整頁下方都是傷害與 CP 按鈕）
 * above-bars：手機在底部列上方，桌機在頂列下方（其他頁面）
 */
export type ToastPlacement = 'header' | 'below-header' | 'above-bars';

export function getToastPlacement(state: {
  activeTab: string;
  hudViewMode: string;
  battle: { setupCompleted?: boolean; dualViewMode?: string } | null;
}): ToastPlacement {
  if (state.activeTab !== 'battle') return 'above-bars';
  // 開戰設定從上到下都是要選的按鈕，提示放哪一段都會蓋住
  if (!state.battle?.setupCompleted) return 'header';
  // 共用一支手機時，熟手清單最上面是切換玩家的按鈕，提示不能蓋住它
  if (state.hudViewMode === 'guided' || state.battle.dualViewMode === 'single-phone') return 'header';
  return state.hudViewMode === 'classic' ? 'below-header' : 'above-bars';
}
