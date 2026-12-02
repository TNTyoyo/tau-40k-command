import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Chaos Space Marines roster validators:
 * - Abaddon the Despoiler MUST be your Warlord if included in your army.
 */
export const CSM_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const abaddon = roster.units.find((u) => u.unitId === 'csm-abaddon-the-despoiler');
    if (abaddon && !abaddon.isWarlord) {
      return [
        {
          severity: 'error',
          code: 'CSM_ABADDON_MUST_BE_WARLORD',
          messageZh: '掠奪者阿巴頓 (Abaddon the Despoiler) 編入軍表時必須指定為戰帥 (Warlord)！',
        },
      ];
    }
    return [];
  },
];
