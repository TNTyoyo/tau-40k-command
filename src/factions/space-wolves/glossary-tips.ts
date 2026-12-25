/**
 * Space Wolves-specific contextual tips displayed inside the Glossary modal & tooltips.
 * Automatically merged on top of Space Marines parent glossaryTips via `extends: 'space-marines'`.
 */
import { SM_CHAPTER_HIDDEN_TIPS } from '../space-marines/chapter-shared.ts';

export const SPACE_WOLVES_GLOSSARY_TIPS: Record<string, string> = {
  ...SM_CHAPTER_HIDDEN_TIPS,
  // 太空野狼不能編入藥劑師。
  'lethal-hits': '副官 (Lieutenant) 是 11 版支援角色，可直接替帶領小隊提供 [致命命中]！',
  'combat-doctrines':
    '太空野狼選用「巨狼傳奇 (Saga of the Great Wolf)」時，三種戰術準則皆會附加野狼專屬效果：突擊 +1 突進衝鋒、毀滅遠程重骰 1、戰術 9" 內獲 [持續命中 1]！',
  'deep-strike':
    '大狼「羅根格里姆納爾」每戰輪可讓 1 支預備隊太空野狼單位把當前回合視為 +1，實現第 1 回合深打降落！',
  'wulfen':
    '狼化戰士 (WULFEN) 搭乘蘭德爾襲擊車／斥力裝甲時每模佔 2 格，且不可搭乘脈衝星／犀牛／空降倉。',
  'saga-of-the-great-wolf':
    '太空野狼 2 DP 招牌分遣隊，可與 1 DP 屠獸者傳奇或芬里斯冠軍自由混搭！',
  'wolf-guard-headtakers':
    '開局指定 1 個敵軍獵物獲得 [毀滅創傷]＋[精準]，擊殺後立刻再指定新獵物！',
};
