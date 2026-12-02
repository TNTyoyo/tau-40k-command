import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

/**
 * Grey Knights 11E Enhancement restriction validators (INFANTRY / TERMINATOR / WALKER / Unit Upgrades).
 */
export const GREY_KNIGHTS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      if (!ru.enhancementId) continue;
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      const infantryOnlyIds = new Set([
        'gk-enh-phial-of-the-abyss',
        'gk-enh-radiant-champion',
        'gk-enh-ephemeral-tome',
        'gk-enh-quickening-foci',
        'gk-enh-spiritus-machina',
      ]);
      if (infantryOnlyIds.has(ru.enhancementId) && !hasKeyword(ds, 'INFANTRY')) {
        issues.push({
          severity: 'error',
          code: 'GK_ENH_INFANTRY_ONLY',
          messageZh: `該灰騎士強化僅限步兵角色 (INFANTRY) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      const terminatorOnlyIds = new Set([
        'gk-enh-nemesis-rounds',
        'gk-enh-sanctic-reaper',
        'gk-enh-psychic-celerity',
        'gk-enh-vigilance-of-titan',
      ]);
      if (terminatorOnlyIds.has(ru.enhancementId) && !hasKeyword(ds, 'TERMINATOR')) {
        issues.push({
          severity: 'error',
          code: 'GK_ENH_TERMINATOR_ONLY',
          messageZh: `該灰騎士強化僅限終結者角色 (TERMINATOR) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (ru.enhancementId === 'gk-enh-driven-by-duty' && !hasKeyword(ds, 'WALKER')) {
        issues.push({
          severity: 'error',
          code: 'GK_ENH_WALKER_ONLY',
          messageZh: `強化「職責驅動」僅限步行機甲角色 (WALKER，如無畏騎士大導師／榮耀無畏) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (
        (ru.enhancementId === 'gk-enh-boons-of-deimos' ||
          ru.enhancementId === 'gk-enh-precognicient-volleys') &&
        ds?.id !== 'gk-purgation-squad'
      ) {
        issues.push({
          severity: 'error',
          code: 'GK_UPGRADE_PURGATION_ONLY',
          messageZh: `該「淨化烈焰」單位升級僅限清剿小隊 (Purgation Squad) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (
        (ru.enhancementId === 'gk-enh-astr-overlap' ||
          ru.enhancementId === 'gk-enh-predestined-coordinates') &&
        ds?.id !== 'gk-interceptor-squad'
      ) {
        issues.push({
          severity: 'error',
          code: 'GK_UPGRADE_INTERCEPTOR_ONLY',
          messageZh: `該「亞空間截擊」單位升級僅限攔截小隊 (Interceptor Squad) 裝備（「${unitLabel}」不符資格）！`,
        });
      }
    }

    return issues;
  },
];
