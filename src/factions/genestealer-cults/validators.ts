import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * Genestealer Cults 11E roster validators:
 * - Patriarch Supreme Commander rule: max 1 in army, and if included MUST be Warlord.
 */
export const GSC_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster }) => {
    const issues = [];
    const patriarchs = roster.units.filter((u) => u.unitId === 'gsc-patriarch');
    if (patriarchs.length > 1) {
      issues.push({
        severity: 'error' as const,
        code: 'GSC_MAX_ONE_PATRIARCH',
        messageZh: '【教派族長 (Patriarch)】全軍最多僅能編入 1 名！',
        unitInstanceId: patriarchs[1].instanceId,
      });
    }
    if (patriarchs.length >= 1 && !patriarchs.some((p) => p.isWarlord)) {
      issues.push({
        severity: 'error' as const,
        code: 'GSC_PATRIARCH_MUST_BE_WARLORD',
        messageZh: '【教派族長 (Patriarch)】具最高統帥規則，若編入軍表則必須設為戰帥 (WARLORD)！',
        unitInstanceId: patriarchs[0].instanceId,
      });
    }
    return issues;
  },
];
