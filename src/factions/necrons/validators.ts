import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Necrons roster validators:
 * - The Silent King has Supreme Commander and MUST be the Warlord if included in the army.
 */
export const NECRONS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const tsk = roster.units.find((u) => u.unitId === 'nec-the-silent-king');
    if (tsk && !tsk.isWarlord) {
      return [
        {
          severity: 'error',
          code: 'NEC_SILENT_KING_MUST_BE_WARLORD',
          messageZh: '寂靜王 (The Silent King) 具「最高統帥 (Supreme Commander)」規則，入隊時必須設為戰帥！',
        },
      ];
    }
    return [];
  },
];
