/**
 * Dark Angels-specific contextual tips displayed inside the Glossary modal & tooltips.
 * Automatically merged on top of Space Marines parent glossaryTips via `extends: 'space-marines'`.
 */
import { SM_CHAPTER_HIDDEN_TIPS } from '../space-marines/chapter-shared.ts';

export const DARK_ANGELS_GLOSSARY_TIPS: Record<string, string> = {
  ...SM_CHAPTER_HIDDEN_TIPS,
  'combat-doctrines':
    '暗黑天使自動繼承星際戰士戰術準則；基因原體「雄獅・萊恩艾爾莊森」更能每回合額外為自己啟動 1 項戰術準則！',
  'deathwing':
    '暗黑天使第一連關鍵字：除死翼騎士／死翼終結者／內環同行者外，繼承的終結者、劍衛老兵、堅衛老兵、無畏機甲、蘭德爾與斥力裝甲也全部自動獲得 DEATHWING！',
  'ravenwing':
    '暗黑天使第二連關鍵字：全軍所有騎乘 (MOUNTED) 與飛行載具 (VEHICLE FLY) 自動獲得 RAVENWING；搭配「暗翼追擊」分遣隊還讓前驅騎士變戰線！',
  'inner-circle':
    '死翼騎士招牌技能：每次受攻擊傷害 -1（最低 1），配合巨石之怒 S > T 致傷 -1，是 11 版最硬的據點守衛。',
  'primarch-of-the-first':
    '11 版雄獅指揮階段可三選二：傳送再部署、6" 近戰重骰 1、或 6" 友軍對靈能與致命傷 5+ 無懼傷痛。',
};
