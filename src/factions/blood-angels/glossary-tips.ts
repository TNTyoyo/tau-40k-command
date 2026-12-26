/**
 * Blood Angels-specific contextual tips displayed inside the Glossary modal & tooltips.
 * Automatically merged on top of Space Marines parent glossaryTips via `extends: 'space-marines'`.
 */
import { SM_CHAPTER_HIDDEN_TIPS } from '../space-marines/chapter-shared.ts';

export const BLOOD_ANGELS_GLOSSARY_TIPS: Record<string, string> = {
  ...SM_CHAPTER_HIDDEN_TIPS,
  'combat-doctrines':
    '聖血天使自動繼承星際戰士戰術準則；戰團長「但丁」所屬單位更常駐同時享有突擊＋戰術準則！',
  'deep-strike':
    '聖血衛隊、跳躍背包死亡連與聖吉諾化身皆自帶深打；搭配「天使繼承者」的「飛向燃燒蒼穹」更可重複回預備隊再空降。',
  'black-rage':
    '死亡連若離開友軍聖血天使角色 6" 或牧師 12" 以外，將無法撤退且 OC 變 0，務必配勒馬特斯／阿斯托拉斯或牧師隨行。',
  'sanguinary-guard':
    '11 版聖血衛隊全面升級為 3 血、2+/4++ 與 WS2+ 緋紅聖刃／聖矛，建議由但丁或跳躍背包連長附掛領軍。',
  'angelic-inheritors':
    '聖血天使 3 DP 核心分遣隊：讓全軍角色單位（含附掛小隊）攻擊重骰命中 1 與致傷 1，最適合多英雄陣容。',
};
