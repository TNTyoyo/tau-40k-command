import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

/**
 * Blood Angels 11E Chapter Enhancement keyword validators
 * (automatically combined with Space Marines parent validators via `extends: 'space-marines'`).
 */
export const BLOOD_ANGELS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      if (!ru.enhancementId) continue;
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      if (ru.enhancementId === 'enh-ba-blazing-icon' && !hasKeyword(ds, 'INFANTRY')) {
        issues.push({
          severity: 'error',
          code: 'BA_ENH_INFANTRY_ONLY',
          messageZh: `強化「熾焰聖徽」僅限星際戰士步兵角色裝備（「${unitLabel}」不具 INFANTRY 關鍵字）！`,
        });
      }

      if (
        (ru.enhancementId === 'enh-ba-angelic-executioner' ||
          ru.enhancementId === 'enh-ba-shadow-abomination') &&
        !hasKeyword(ds, 'JUMP PACK')
      ) {
        issues.push({
          severity: 'error',
          code: 'BA_ENH_JUMP_PACK_ONLY',
          messageZh: `緋紅矛尖強化僅限噴射背包角色 (JUMP PACK) 裝備（「${unitLabel}」不具 JUMP PACK 關鍵字）！`,
        });
      }

      if (
        (ru.enhancementId === 'enh-ba-instinctive-interception' ||
          ru.enhancementId === 'enh-ba-archtraitors-bridge') &&
        !hasKeyword(ds, 'DEATH COMPANY')
      ) {
        issues.push({
          severity: 'error',
          code: 'BA_ENH_DEATH_COMPANY_ONLY',
          messageZh: `末路狂怒強化僅限死亡連角色 (DEATH COMPANY) 裝備（「${unitLabel}」不具 DEATH COMPANY 關鍵字）！`,
        });
      }
    }

    return issues;
  },
];
