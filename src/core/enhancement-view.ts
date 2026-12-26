import type { Enhancement, FactionBaselineData, UnitDatasheet } from '../types/schema.ts';
import { isUnitEligibleForEnhancements } from './builder-engine.ts';

export type EnhancementView =
  | { chosen: true; nameZh: string; nameEn: string; textZh: string; points: number }
  /** A character that could take one but has none: said out loud so nobody has to remember */
  | { chosen: false };

/** What a unit card says about its Enhancement; null for units the question does not apply to. */
export function getEnhancementView(
  baseline: Pick<FactionBaselineData, 'detachments'>,
  unit: UnitDatasheet | undefined,
  enhancementId: string | undefined
): EnhancementView | null {
  if (enhancementId) {
    const enh: Enhancement | undefined = baseline.detachments
      .flatMap((d) => d.enhancements)
      .find((e) => e.id === enhancementId);
    if (enh) {
      return {
        chosen: true,
        nameZh: enh.nameZh ?? enh.nameEn,
        nameEn: enh.nameEn,
        textZh: enh.textZh ?? enh.textEn,
        points: enh.points,
      };
    }
  }
  return unit && isUnitEligibleForEnhancements(unit) ? { chosen: false } : null;
}

export const enhancementLineZh = (v: EnhancementView): string => (v.chosen ? `強化：${v.nameZh}` : '強化：沒有選');
