import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

/**
 * Space Wolves 11E Chapter Enhancement keyword validators
 * (automatically combined with Space Marines parent validators via `extends: 'space-marines'`).
 */
export const SPACE_WOLVES_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      if (!ru.enhancementId) continue;
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      if (
        ru.enhancementId === 'enh-sw-grimnars-mark' &&
        (!hasKeyword(ds, 'TERMINATOR') || !hasKeyword(ds, 'CAPTAIN'))
      ) {
        issues.push({
          severity: 'error',
          code: 'SW_ENH_TERM_CAPTAIN_ONLY',
          messageZh: `強化「格里姆納爾印記」僅限終結者連長 (TERMINATOR CAPTAIN) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (ru.enhancementId === 'enh-sw-howlmaw' && !hasKeyword(ds, 'WOLF PRIEST')) {
        issues.push({
          severity: 'error',
          code: 'SW_ENH_WOLF_PRIEST_ONLY',
          messageZh: `強化「嚎顎號角」僅限狼牧師 (WOLF PRIEST) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (
        ru.enhancementId === 'enh-sw-skjalds-foretelling' &&
        !hasKeyword(ds, 'WOLF GUARD BATTLE LEADER')
      ) {
        issues.push({
          severity: 'error',
          code: 'SW_ENH_WGBL_ONLY',
          messageZh: `強化「詩人預言」僅限狼衛戰鬥領袖 (WOLF GUARD BATTLE LEADER) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (ru.enhancementId === 'enh-sw-giant-amongst-giants' && !hasKeyword(ds, 'INFANTRY')) {
        issues.push({
          severity: 'error',
          code: 'SW_ENH_INFANTRY_ONLY',
          messageZh: `強化「巨人中之巨人」僅限步兵角色 (INFANTRY) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (ru.enhancementId === 'enh-sw-wolf-touched' && !hasKeyword(ds, 'SPACE WOLVES')) {
        issues.push({
          severity: 'error',
          code: 'SW_ENH_SPACE_WOLVES_ONLY',
          messageZh: `強化「狼靈附體」僅限太空野狼角色 (SPACE WOLVES) 裝備（「${unitLabel}」不符資格）！`,
        });
      }
    }

    return issues;
  },
];
