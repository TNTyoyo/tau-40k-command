/**
 * header：疊在固定頂列上（引導對戰，下方內容全部要看得到）
 * below-header：頂列正下方（經典檢視，整頁下方都是傷害與 CP 按鈕）
 * above-bars：手機在底部列上方，桌機在頂列下方（其他頁面）
 */
export type ToastPlacement = 'header' | 'below-header' | 'above-bars';

export function getToastPlacement(state: {
  activeTab: string;
  hudViewMode: string;
  battle: { setupCompleted?: boolean } | null;
}): ToastPlacement {
  if (state.activeTab !== 'battle' || !state.battle?.setupCompleted) return 'above-bars';
  if (state.hudViewMode === 'guided') return 'header';
  return state.hudViewMode === 'classic' ? 'below-header' : 'above-bars';
}
