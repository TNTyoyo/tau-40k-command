import tauBaselineRaw from '../factions/tau/tau_11e.json' with { type: 'json' };
import tauOverlayRaw from '../factions/tau/zh-tw-overlay.json' with { type: 'json' };
import type { FactionBaselineData, FactionZhOverlay } from '../types/schema.ts';

/**
 * Merges a language-neutral faction baseline JSON with its non-destructive zh-tw overlay.
 * Future factions only need to register a new folder under /src/factions/<factionId>/ here.
 */
export function applyZhOverlay(
  baseline: FactionBaselineData,
  overlay: FactionZhOverlay
): FactionBaselineData {
  return {
    ...baseline,
    nameZh: overlay.factionNameZh,
    armyRuleNameZh: overlay.armyRuleNameZh,
    armyRuleTextZh: overlay.armyRuleTextZh,
    droneGlobalNoteZh: overlay.droneGlobalNoteZh,
    detachments: baseline.detachments.map((det) => {
      const detOv = overlay.detachments[det.id];
      return {
        ...det,
        nameZh: detOv?.nameZh ?? det.nameEn,
        ruleNameZh: detOv?.ruleNameZh ?? det.ruleName,
        ruleTextZh: detOv?.ruleTextZh ?? det.ruleText,
        enhancements: det.enhancements.map((enh) => {
          const enhOv = overlay.enhancements[enh.id];
          return {
            ...enh,
            nameZh: enhOv?.nameZh ?? enh.nameEn,
            textZh: enhOv?.textZh ?? enh.textEn,
          };
        }),
        stratagems: det.stratagems.map((st) => {
          const stOv = overlay.stratagems[st.id];
          return {
            ...st,
            nameZh: stOv?.nameZh ?? st.nameEn,
            categoryZh: stOv?.categoryZh ?? st.categoryEn,
            whenZh: stOv?.whenZh ?? st.whenEn,
            targetZh: stOv?.targetZh ?? st.targetEn,
            effectZh: stOv?.effectZh ?? st.effectEn,
          };
        }),
      };
    }),
    units: baseline.units.map((u) => {
      const uOv = overlay.units[u.id];
      return {
        ...u,
        nameZh: uOv?.nameZh ?? u.nameEn,
        rangedWeapons: u.rangedWeapons.map((w) => ({
          ...w,
          nameZh: uOv?.weaponsZh?.[w.id] ?? w.nameEn,
        })),
        meleeWeapons: u.meleeWeapons.map((w) => ({
          ...w,
          nameZh: uOv?.weaponsZh?.[w.id] ?? w.nameEn,
        })),
        abilities: u.abilities.map((ab) => ({
          ...ab,
          textZh: uOv?.abilitiesZh?.[ab.id] ?? ab.textEn,
        })),
      };
    }),
  };
}

const TAU_FACTION = applyZhOverlay(
  tauBaselineRaw as unknown as FactionBaselineData,
  tauOverlayRaw as unknown as FactionZhOverlay
);

export const FACTION_REGISTRY: Record<string, FactionBaselineData> = {
  tau: TAU_FACTION,
};

export function getFactionById(factionId: string): FactionBaselineData {
  return FACTION_REGISTRY[factionId] ?? TAU_FACTION;
}
