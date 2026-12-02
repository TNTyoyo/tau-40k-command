import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

/**
 * Deathwatch 11E Black Spear Task Force Enhancement restriction validators.
 */
export const DEATHWATCH_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      if (!ru.enhancementId) continue;
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      if (
        ru.enhancementId === 'enh-dw-osseus-key' &&
        !hasKeyword(ds, 'WATCH MASTER') &&
        !hasKeyword(ds, 'TECHMARINE')
      ) {
        issues.push({
          severity: 'error',
          code: 'DW_ENH_WM_OR_TECH_ONLY',
          messageZh: `強化「白骨之鑰」僅限守望大師 (WATCH MASTER) 或技術軍士 (TECHMARINE) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (
        (ru.enhancementId === 'enh-dw-thief-of-secrets' ||
          ru.enhancementId === 'enh-dw-tome-of-ectoclades') &&
        !hasKeyword(ds, 'WATCH MASTER') &&
        !hasKeyword(ds, 'CAPTAIN')
      ) {
        const enhName =
          ru.enhancementId === 'enh-dw-thief-of-secrets' ? '竊秘者之刃' : '艾克托克萊德典籍';
        issues.push({
          severity: 'error',
          code: 'DW_ENH_WM_OR_CAPTAIN_ONLY',
          messageZh: `強化「${enhName}」僅限守望大師 (WATCH MASTER) 或連長 (CAPTAIN) 裝備（「${unitLabel}」不符資格）！`,
        });
      }
    }

    return issues;
  },
];
