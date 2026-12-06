import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Chaos Knights Roster Validators:
 * 1. Houndpack Lance: requires at least 3 WAR DOG units in the army.
 * 2. Bastions of Tyranny: advises including at least 1 Knight Tyrant.
 */
export const CK_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];

    if (roster.selectedDetachmentIds.includes('ck-houndpack-lance')) {
      const warDogCount = roster.units.filter((u) =>
        unitMap.get(u.unitId)?.keywords.includes('WAR DOG')
      ).length;
      if (warDogCount < 3) {
        issues.push({
          severity: 'error' as const,
          code: 'CK_HOUNDPACK_MIN_WARDOGS',
          messageZh: `【獵犬群矛陣規則】選用「Houndpack Lance」分遣隊時，軍表必須至少包含 3 支戰犬 (WAR DOG) 單位（目前 ${warDogCount} 支）！`,
        });
      }
    }

    if (roster.selectedDetachmentIds.includes('ck-bastions-of-tyranny')) {
      const hasTyrant = roster.units.some((u) => u.unitId === 'ck-knight-tyrant');
      if (!hasTyrant) {
        issues.push({
          severity: 'warning' as const,
          code: 'CK_BASTIONS_NO_TYRANT',
          messageZh:
            '提示：你選用了「暴政堡壘 (Bastions of Tyranny)」，建議編入至少 1 台暴君騎士 (Knight Tyrant) 以觸發分遣隊規則！',
        });
      }
    }

    return issues;
  },
];
