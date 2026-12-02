import type { FactionRosterValidator } from '../../core/faction-config.ts';
import type { UnitDatasheet, ValidationIssue } from '../../types/schema.ts';

function hasKeyword(unit: UnitDatasheet | undefined, kw: string): boolean {
  if (!unit) return false;
  const target = kw.toUpperCase();
  return [...unit.keywords, ...unit.factionKeywords].some((k) => k.toUpperCase() === target);
}

/**
 * Black Templars 11E validators:
 * 1. Strict Abhor the Witch guard: NO PSYKER units allowed under any circumstance.
 * 2. Chapter Enhancement & Upgrade target restrictions.
 */
export const BLACK_TEMPLARS_ROSTER_VALIDATORS: FactionRosterValidator[] = [
  ({ roster, unitMap }) => {
    const issues: ValidationIssue[] = [];

    for (const ru of roster.units) {
      const ds = unitMap.get(ru.unitId);
      const unitLabel = ds?.nameZh ?? ds?.nameEn ?? ru.unitId;

      if (hasKeyword(ds, 'PSYKER')) {
        issues.push({
          severity: 'error',
          code: 'BT_NO_PSYKERS',
          messageZh: `黑色聖殿鐵律「憎恨巫術」：軍表嚴禁包含任何 PSYKER（靈能者）單位（「${unitLabel}」違反禁令）！`,
        });
      }

      if (!ru.enhancementId) continue;

      if (
        ru.enhancementId === 'enh-bt-incendiary-animus' &&
        !hasKeyword(ds, 'CHAPLAIN') &&
        !hasKeyword(ds, 'JUDICIAR')
      ) {
        issues.push({
          severity: 'error',
          code: 'BT_ENH_CHAPLAIN_JUDICIAR_ONLY',
          messageZh: `強化「熾燃仇恨」僅限牧師 (CHAPLAIN) 或審判官 (JUDICIAR) 裝備（「${unitLabel}」不符資格）！`,
        });
      }

      if (ru.enhancementId === 'enh-bt-oathbound-exemplar' && !hasKeyword(ds, 'INFANTRY')) {
        issues.push({
          severity: 'error',
          code: 'BT_ENH_INFANTRY_ONLY',
          messageZh: `強化「誓約楷模」僅限步兵角色 (INFANTRY) 裝備（「${unitLabel}」不具 INFANTRY 關鍵字）！`,
        });
      }

      if (ru.enhancementId === 'enh-bt-righteous-fervour' && ru.unitId !== 'bt-crusader-squad') {
        issues.push({
          severity: 'error',
          code: 'BT_UPG_CRUSADER_ONLY',
          messageZh: `升級「正義狂熱」僅限十字軍小隊 (Crusader Squad) 裝備（「${unitLabel}」不可裝備）！`,
        });
      }

      if (
        (ru.enhancementId === 'enh-bt-fervent-exemplars' ||
          ru.enhancementId === 'enh-bt-inheritors-sigismund') &&
        ru.unitId !== 'bt-sword-brethren-squad'
      ) {
        issues.push({
          severity: 'error',
          code: 'BT_UPG_SWORD_BRETHREN_ONLY',
          messageZh: `元帥親衛升級僅限劍衛兄弟會小隊 (Sword Brethren Squad) 裝備（「${unitLabel}」不可裝備）！`,
        });
      }
    }

    return issues;
  },
];
