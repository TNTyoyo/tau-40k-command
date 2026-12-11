import type { FactionRosterValidator } from '../../core/faction-config.ts';
import { SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS } from '../space-marines/chapter-shared.ts';

const NON_ULTRAMARINES_CHAPTER_KEYWORDS = new Set([
  'BLOOD ANGELS',
  'DARK ANGELS',
  'SPACE WOLVES',
  'BLACK TEMPLARS',
  'DEATHWATCH',
  'IMPERIAL FISTS',
  'IRON HANDS',
  'SALAMANDERS',
  'RAVEN GUARD',
  'WHITE SCARS',
]);
const NON_UM_ID_SET = new Set(SM_NON_ULTRAMARINES_CHAPTER_UNIT_IDS);
const NON_UM_CHAPTER_PREFIX_RE = /^(ba|da|sw|bt|dw)-/i;

/**
 * 11th Edition Ultramarines Roster Validators:
 * - Roboute Guilliman (Supreme Commander): must be Warlord if included.
 * - Cross-Chapter restriction (v1.7): Ultramarines rosters cannot include Adeptus Astartes units from any other Chapter.
 * - Blade of Ultramar detachment reminder: Mastered Doctrines (+1 reuse to all 3 Combat Doctrines) requires Marneus Calgar in your army.
 */
export const ULTRAMARINES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];

    for (const ru of roster.units) {
      const ds = unitMap.get(ru.unitId);
      const hasOtherChapterKw = ds
        ? [...ds.keywords, ...ds.factionKeywords].some((kw) =>
            NON_ULTRAMARINES_CHAPTER_KEYWORDS.has(kw.toUpperCase())
          )
        : false;
      if (
        NON_UM_ID_SET.has(ru.unitId) ||
        NON_UM_CHAPTER_PREFIX_RE.test(ru.unitId) ||
        hasOtherChapterKw
      ) {
        const label = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;
        issues.push({
          severity: 'error' as const,
          code: 'UM_NO_OTHER_CHAPTER_UNITS',
          messageZh: `違規（v1.7 規則）：極限戰士軍表不可混帶其他戰團的阿斯塔特修會單位（「${label}」）！`,
        });
      }
    }

    const guilliman = roster.units.find((u) => u.unitId === 'sm-roboute-guilliman');
    if (guilliman && !guilliman.isWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'UM_GUILLIMAN_MUST_BE_WARLORD',
        messageZh:
          '違規：基因原體「羅伯特·基里曼 (Roboute Guilliman)」具備最高統帥 (Supreme Commander) 規則，若編入軍表則必須設為戰帥 (Warlord)！',
      });
    }

    if (roster.selectedDetachmentIds.includes('um-blade-of-ultramar')) {
      const hasCalgar = roster.units.some((u) => u.unitId === 'sm-marneus-calgar');
      if (!hasCalgar) {
        issues.push({
          severity: 'warning' as const,
          code: 'UM_BLADE_OF_ULTRAMAR_NEEDS_CALGAR',
          messageZh:
            '提示：你選用了「奧特拉瑪之刃 (Blade of Ultramar)」，須編入戰團長「馬爾涅烏斯·卡爾加 (Marneus Calgar)」方可觸發分遣隊規則「精通準則（三大作戰準則各額外 +1 次）」！',
        });
      }
    }

    return issues;
  },
];
