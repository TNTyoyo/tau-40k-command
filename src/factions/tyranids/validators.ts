import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Tyranids roster validators:
 * - Deathleaper has Hunter Organism and cannot be Warlord unless Vanguard Onslaught is selected.
 */
export const TYRANIDS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const dl = roster.units.find((u) => u.unitId === 'tyr-deathleaper');
    const hasVanguard = roster.selectedDetachmentIds.includes('tyr-vanguard-onslaught');
    if (dl && dl.isWarlord && !hasVanguard) {
      return [
        {
          severity: 'error',
          code: 'TYR_DEATHLEAPER_WARLORD_RESTRICTED',
          messageZh:
            '死神躍者 (Deathleaper) 具獵手生物規則，僅在選用「先鋒猛攻 (Vanguard Onslaught)」分遣隊時方可擔任戰帥！',
        },
      ];
    }
    return [];
  },
];
