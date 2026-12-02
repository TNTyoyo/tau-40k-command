import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition World Eaters Roster Validators:
 * - Angron (SUPREME COMMANDER): If included in the roster, MUST be your Warlord!
 */
export const WORLD_EATERS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const angron = roster.units.find((u) => u.unitId === 'we-angron');
    if (angron && !angron.isWarlord) {
      return [
        {
          code: 'WE_ANGRON_MUST_BE_WARLORD',
          severity: 'error' as const,
          messageZh:
            '最高統帥規則 (Supreme Commander)：軍表中若編入「安格朗 (Angron)」，他必須指定為你的戰帥 (Warlord)！',
        },
      ];
    }
    return [];
  },
];
