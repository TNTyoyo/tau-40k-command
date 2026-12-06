import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Ultramarines Roster Validators:
 * - Roboute Guilliman (Supreme Commander): must be Warlord if included.
 * - Blade of Ultramar detachment reminder: Mastered Doctrines (+1 reuse to all 3 Combat Doctrines) requires Marneus Calgar in your army.
 */
export const ULTRAMARINES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const issues = [];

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
