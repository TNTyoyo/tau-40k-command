import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Thousand Sons Roster Validators:
 * - Magnus the Red (SUPREME COMMANDER): If included in the roster, MUST be your Warlord!
 */
export const THOUSAND_SONS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const magnus = roster.units.find((u) => u.unitId === 'ts-magnus-the-red');
    if (magnus && !magnus.isWarlord) {
      return [
        {
          code: 'TS_MAGNUS_MUST_BE_WARLORD',
          severity: 'error' as const,
          messageZh:
            '最高統帥規則 (Supreme Commander)：軍表中若編入「猩紅之王・瑪格努斯 (Magnus the Red)」，他必須指定為你的戰帥 (Warlord)！',
        },
      ];
    }
    return [];
  },
];
