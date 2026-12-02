import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Astra Militarum roster validators:
 * 1. Lord Solar Leontus has Supreme Commander and MUST be the Warlord if included.
 * 2. Commissar Graves & Commissar Graves on Foot are mutually exclusive (max 1 combined).
 */
export const ASTRA_MILITARUM_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const issues = [];
    const leontus = roster.units.find((u) => u.unitId === 'am-lord-solar-leontus');
    if (leontus && !leontus.isWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'AM_LEONTUS_MUST_BE_WARLORD',
        messageZh:
          '太陽領主・萊昂圖斯 (Lord Solar Leontus) 具「最高統帥 (Supreme Commander)」規則，入隊時必須設為戰帥！',
      });
    }

    const hasGravesMounted = roster.units.some((u) => u.unitId === 'am-commissar-graves');
    const hasGravesFoot = roster.units.some((u) => u.unitId === 'am-commissar-graves-foot');
    if (hasGravesMounted && hasGravesFoot) {
      issues.push({
        severity: 'error' as const,
        code: 'AM_COMMISSAR_GRAVES_MUTEX',
        messageZh:
          '政委・格蕾芙絲（裝甲指揮車）與徒步版為同一具名英雄，全軍僅能擇一編入！',
      });
    }

    return issues;
  },
];
