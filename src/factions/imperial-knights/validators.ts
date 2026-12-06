import type { FactionRosterValidator } from '../../core/faction-config.ts';

/**
 * 11th Edition Imperial Knights Roster Validators:
 * - Advises including at least 1 ARMIGER when taking ARMIGERS detachments (Spearhead-at-Arms / Throne-bonded Outriders).
 * - Advises including at least 1 DOMINUS Knight when taking Dominus Foebreakers.
 */
export const IK_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];
    const hasDominusDet = roster.selectedDetachmentIds.includes('ik-dominus-foebreakers');
    if (hasDominusDet) {
      const hasDominus = roster.units.some((u) => unitMap.get(u.unitId)?.keywords.includes('DOMINUS'));
      if (!hasDominus) {
        issues.push({
          severity: 'warning' as const,
          code: 'IK_DOMINUS_DET_NO_DOMINUS',
          messageZh:
            '提示：你選用了「統御級破敵重砲團 (Dominus Foebreakers)」，建議編入至少 1 台統御級騎士（城主 Castellan 或勇武 Valiant）以觸發分遣隊規則！',
        });
      }
    }

    const hasArmigerDet =
      roster.selectedDetachmentIds.includes('ik-spearhead-at-arms') ||
      roster.selectedDetachmentIds.includes('ik-throne-bonded-outriders');
    if (hasArmigerDet) {
      const hasArmiger = roster.units.some((u) => unitMap.get(u.unitId)?.keywords.includes('ARMIGER'));
      if (!hasArmiger) {
        issues.push({
          severity: 'warning' as const,
          code: 'IK_ARMIGER_DET_NO_ARMIGER',
          messageZh:
            '提示：你選用了 [ARMIGERS] 侍從特化分遣隊，建議編入多台侍從騎士（戰刃／長戟／摩伊拉克斯）配合 Bondsman 誓約聯動！',
        });
      }
    }

    return issues;
  },
];
