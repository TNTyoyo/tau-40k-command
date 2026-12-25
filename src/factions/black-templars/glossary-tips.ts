/**
 * Black Templars-specific contextual tips displayed inside the Glossary modal & tooltips.
 * Automatically merged on top of Space Marines parent glossaryTips via `extends: 'space-marines'`.
 */
import { SM_CHAPTER_HIDDEN_TIPS } from '../space-marines/chapter-shared.ts';

export const BLACK_TEMPLARS_GLOSSARY_TIPS: Record<string, string> = {
  ...SM_CHAPTER_HIDDEN_TIPS,
  // 聖殿不能編入智庫，母陣營的智庫提示不適用。
  psyker: '',
  'sustained-hits': '鐵拳特遣隊讓剛下車的步兵集火運輸車標記目標時也獲 [連擊 1]。',
  'combat-doctrines':
    '11 版黑色聖殿已統一使用「戰術準則」，聖殿騎士誓言移至「誓言十字軍」分遣隊中！實戰 HUD 可同時追蹤戰術準則與本場聖殿誓言。',
  'templar-vows':
    '選用「誓言十字軍」時開局三選一：最萬用為「迎接一切挑戰 (+1 致傷 vs T>S)」或「捍衛帝皇榮耀 (佔點鎖定＋突進做動作)」。',
  'crusader-squad':
    '黑色聖殿核心戰線（10 或 20 人）：承受射擊戰損時觸發「正義狂熱」狂湧 D6"，在神皇之拳分遣隊更可直接撲向據點！',
  'sword-brethren':
    '黑色聖殿精銳近戰衛隊：可由赫爾布雷希特＋城主副官（Support）雙掛領軍；在元帥親衛分遣隊可升級「先攻」並於據點獲得 +1 A！',
};
