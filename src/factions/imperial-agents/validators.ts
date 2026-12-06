import type { FactionRosterValidator } from '../../core/faction-config.ts';

const ASSASSIN_IDS = new Set([
  'ia-callidus-assassin',
  'ia-vindicare-assassin',
  'ia-eversor-assassin',
  'ia-culexus-assassin',
]);

/**
 * 11th Edition Imperial Agents Roster Validators:
 * - Officio Assassinorum operatives cannot be selected as Warlord when any non-Assassin CHARACTER is available.
 * - Advises including at least 1 Officio Assassinorum operative when taking Veiled Blade Elimination Force.
 */
export const IA_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues = [];

    const warlord = roster.units.find((u) => u.isWarlord);
    if (warlord && ASSASSIN_IDS.has(warlord.unitId)) {
      const ds = unitMap.get(warlord.unitId);
      issues.push({
        severity: 'error' as const,
        code: 'IA_ASSASSIN_CANNOT_BE_WARLORD',
        messageZh: `違規：帝國刺客庭特工（${ds?.nameZh ?? warlord.unitId}）不可指定為戰帥 (Warlord)！請改由審判官、行商浪人或守望大師擔任戰帥。`,
      });
    }

    if (roster.selectedDetachmentIds.includes('ia-veiled-blade')) {
      const hasAssassin = roster.units.some((u) => ASSASSIN_IDS.has(u.unitId));
      if (!hasAssassin) {
        issues.push({
          severity: 'warning' as const,
          code: 'IA_VEILED_BLADE_NO_ASSASSIN',
          messageZh:
            '提示：你選用了「帷幕之刃清除部隊 (Veiled Blade)」，建議編入至少 1 名帝國刺客庭特工（Callidus / Eversor / Vindicare / Culexus）以享用專屬強化與計謀！',
        });
      }
    }

    return issues;
  },
];
