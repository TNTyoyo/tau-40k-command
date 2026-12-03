import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Aeldari Roster Validators:
 * 1. Solitaire (Path of Damnation): CANNOT be your Warlord!
 */
export const AELDARI_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const solitaire = roster.units.find((u) => u.unitId === 'ae-solitaire');
    if (solitaire && solitaire.isWarlord) {
      return [
        {
          code: 'AELDARI_SOLITAIRE_CANNOT_BE_WARLORD',
          severity: 'error' as const,
          messageZh:
            '詛咒之道 (Path of Damnation)：小丑「孤行者 (Solitaire)」永遠不可被指定為你的戰帥 (Warlord)！',
        },
      ];
    }
    return [];
  },
];
