import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Adepta Sororitas roster validators:
 * 1. Morvenn Vahl has Supreme Commander and MUST be the Warlord if included.
 */
export const ADEPTA_SORORITAS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const issues = [];
    const vahl = roster.units.find((u) => u.unitId === 'as-morvenn-vahl');
    if (vahl && !vahl.isWarlord) {
      issues.push({
        severity: 'error' as const,
        code: 'AS_VAHL_MUST_BE_WARLORD',
        messageZh:
          '高階修女長・莫文瓦爾 (Morvenn Vahl) 具「最高統帥 (Supreme Commander)」規則，入隊時必須設為戰帥！',
      });
    }
    return issues;
  },
];
