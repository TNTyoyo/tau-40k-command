import type React from 'react';
import tauBaselineRaw from '../data/factions/tau.json' with { type: 'json' };
import tauOverlayRaw from '../data/factions/tau.zh-tw-overlay.json' with { type: 'json' };
import { TAU_LOGIC_PLUGIN } from '../factions/tau/plugin-logic.ts';
import type {
  DroneType,
  FactionBaselineData,
  FactionZhOverlay,
  UnitDatasheet,
} from '../types/schema.ts';
import { TAU_ARMY_RULE_DISPLAY, getDetachmentTerm } from '../data/tau-terminology.ts';
import {
  createNeutralUnitSynthesis,
  type FactionPlugin,
  type FactionUnitSynthesis,
} from './faction-plugin.ts';

/**
 * Merges a language-neutral faction baseline JSON with its non-destructive zh-tw overlay.
 * Future factions only need to add src/data/factions/<id>.json + <id>.zh-tw-overlay.json
 * and call registerFaction(...) here.
 */
export function applyZhOverlay(
  baseline: FactionBaselineData,
  overlay: FactionZhOverlay
): FactionBaselineData {
  return {
    ...baseline,
    ruleset_version: baseline.ruleset_version ?? '11e',
    nameZh: overlay.factionNameZh,
    armyRuleNameZh: baseline.factionId === 'tau' ? TAU_ARMY_RULE_DISPLAY : overlay.armyRuleNameZh,
    armyRuleTextZh: overlay.armyRuleTextZh,
    droneGlobalNoteZh: overlay.droneGlobalNoteZh,
    detachments: baseline.detachments.map((det) => {
      const detOv = overlay.detachments[det.id];
      const canonical = getDetachmentTerm(det.id);
      return {
        ...det,
        nameZh: canonical?.nameZh ?? detOv?.nameZh ?? det.nameEn,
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

export const FACTION_PLUGIN_REGISTRY: Record<string, FactionPlugin> = {
  tau: TAU_LOGIC_PLUGIN,
};

const SHOOTING_WIDGET_REGISTRY: Record<string, React.ComponentType> = {};

export function registerFaction(
  baseline: FactionBaselineData,
  overlay?: FactionZhOverlay,
  plugin?: FactionPlugin
): FactionBaselineData {
  const resolved = overlay ? applyZhOverlay(baseline, overlay) : { ...baseline, ruleset_version: baseline.ruleset_version ?? '11e' };
  FACTION_REGISTRY[resolved.factionId] = resolved;
  if (plugin) {
    FACTION_PLUGIN_REGISTRY[resolved.factionId] = plugin;
  }
  return resolved;
}

export function registerFactionPlugin(plugin: FactionPlugin): void {
  FACTION_PLUGIN_REGISTRY[plugin.factionId] = plugin;
}

export function registerFactionShootingWidget(
  factionId: string,
  widget: React.ComponentType
): void {
  SHOOTING_WIDGET_REGISTRY[factionId] = widget;
}

export function getFactionShootingWidget(factionId: string): React.ComponentType | null {
  return SHOOTING_WIDGET_REGISTRY[factionId] ?? null;
}

export function getFactionById(factionId: string): FactionBaselineData {
  return FACTION_REGISTRY[factionId] ?? TAU_FACTION;
}

export function getFactionPlugin(factionId: string): FactionPlugin | undefined {
  return FACTION_PLUGIN_REGISTRY[factionId];
}

export function listAvailableFactions(): FactionBaselineData[] {
  return Object.values(FACTION_REGISTRY);
}

export function synthesizeUnitForFaction(
  factionId: string,
  unit: UnitDatasheet,
  selectedTokens: DroneType[],
  modelCount?: number
): FactionUnitSynthesis {
  const plugin = FACTION_PLUGIN_REGISTRY[factionId];
  if (plugin?.synthesizeUnitExtras) {
    return plugin.synthesizeUnitExtras(unit, selectedTokens, modelCount);
  }
  return createNeutralUnitSynthesis(unit);
}

export function getTokenLabelForFaction(factionId: string, token: DroneType): string {
  const plugin = FACTION_PLUGIN_REGISTRY[factionId];
  return plugin?.getTokenLabel ? plugin.getTokenLabel(token) : token;
}
