import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

function hasDeepStrike(unit: UnitDatasheet | undefined): boolean {
  if (!unit) return false;
  return unit.abilities.some((ab) => ab.nameEn.toLowerCase().includes('deep strike'));
}

/**
 * Dark Angels 11E Chapter Enhancement & Upgrade keyword validators
 * (automatically combined with Space Marines parent validators via `extends: 'space-marines'`).
 */
export const DARK_ANGELS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      if (!ru.enhancementId) continue;
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      if (ru.enhancementId === 'enh-da-deathwing-assault') {
        if (!hasKeyword(ds, 'DEATHWING') || !hasDeepStrike(ds)) {
          issues.push({
            severity: 'error',
            code: 'DA_ENH_DEATHWING_DS_ONLY',
            messageZh: `強化「死翼突襲」僅限具備 DEATHWING 與深打 (Deep Strike) 的角色裝備（「${unitLabel}」不符資格）！`,
          });
        }
      }

      if (ru.enhancementId === 'enh-da-lord-ravenwing' && !hasKeyword(ds, 'RAVENWING')) {
        issues.push({
          severity: 'error',
          code: 'DA_ENH_RAVENWING_ONLY',
          messageZh: `強化「鴉翼領主」僅限 RAVENWING 角色裝備（「${unitLabel}」不具 RAVENWING 關鍵字）！`,
        });
      }

      if (
        (ru.enhancementId === 'enh-da-champion-deathwing' ||
          ru.enhancementId === 'enh-da-singular-will') &&
        !hasKeyword(ds, 'DEATHWING')
      ) {
        issues.push({
          severity: 'error',
          code: 'DA_ENH_DEATHWING_ONLY',
          messageZh: `內環特遣隊強化僅限 DEATHWING 角色裝備（「${unitLabel}」不具 DEATHWING 關鍵字）！`,
        });
      }

      if (
        ru.enhancementId === 'enh-da-nightforged-battery' &&
        ru.unitId !== 'da-land-speeder-vengeance'
      ) {
        issues.push({
          severity: 'error',
          code: 'DA_UPG_VENGEANCE_ONLY',
          messageZh: `升級「夜鑄電漿電池」僅限「復仇陸地高速艇 (Land Speeder Vengeance)」裝備（「${unitLabel}」不可裝備）！`,
        });
      }

      if (
        ru.enhancementId === 'enh-da-thundercowl-turbines' &&
        (!hasKeyword(ds, 'RAVENWING') || (!hasKeyword(ds, 'FLY') && !hasKeyword(ds, 'MOUNTED')))
      ) {
        issues.push({
          severity: 'error',
          code: 'DA_UPG_RAVENWING_ONLY',
          messageZh: `升級「雷罩渦輪」僅限 RAVENWING 飛行或騎乘單位裝備（「${unitLabel}」不符資格）！`,
        });
      }
    }

    return issues;
  },
];
