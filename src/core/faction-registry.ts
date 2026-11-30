import type React from 'react';
import { TAU_FACTION_CONFIG } from '../factions/tau/config.ts';
import type {
  Detachment,
  DroneType,
  FactionBaselineData,
  FactionZhOverlay,
  PhaseId,
  UnitDatasheet,
} from '../types/schema.ts';
import type {
  ArmyRuleWidgetRegistration,
  FactionConfig,
  FactionRosterValidator,
} from './faction-config.ts';
import {
  createNeutralUnitSynthesis,
  type FactionPlugin,
  type FactionUnitSynthesis,
} from './faction-plugin.ts';

/**
 * Merges a language-neutral faction baseline JSON with its non-destructive zh-tw overlay.
 * Future factions only need to create src/factions/<id>/ and register their FactionConfig here.
 */
export function applyZhOverlay(
  baseline: FactionBaselineData,
  overlay: FactionZhOverlay
): FactionBaselineData {
  return {
    ...baseline,
    ruleset_version: baseline.ruleset_version ?? '11e',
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

export const FACTION_CONFIG_REGISTRY: Record<string, FactionConfig> = {
  tau: TAU_FACTION_CONFIG,
};

export const FACTION_REGISTRY: Record<string, FactionBaselineData> = {
  tau: TAU_FACTION_CONFIG.baseline,
};

export const FACTION_PLUGIN_REGISTRY: Record<string, FactionPlugin> = {
  tau: TAU_FACTION_CONFIG.plugin,
};

const SHOOTING_WIDGET_REGISTRY: Record<string, React.ComponentType> = {};
const ARMY_RULE_WIDGET_REGISTRY: Record<string, ArmyRuleWidgetRegistration[]> = {
  tau: [...TAU_FACTION_CONFIG.armyRuleWidgets],
};

export function registerFactionConfig(config: FactionConfig): FactionConfig {
  FACTION_CONFIG_REGISTRY[config.id] = config;
  FACTION_REGISTRY[config.id] = config.baseline;
  FACTION_PLUGIN_REGISTRY[config.id] = config.plugin;
  ARMY_RULE_WIDGET_REGISTRY[config.id] = [...config.armyRuleWidgets];
  return config;
}

export function registerFaction(
  baseline: FactionBaselineData,
  overlay?: FactionZhOverlay,
  plugin?: FactionPlugin
): FactionBaselineData {
  const resolved = overlay
    ? applyZhOverlay(baseline, overlay)
    : { ...baseline, ruleset_version: baseline.ruleset_version ?? '11e' };
  const effectivePlugin: FactionPlugin = plugin ?? {
    factionId: resolved.factionId,
    rulesetVersion: resolved.ruleset_version ?? '11e',
  };
  const defaultDetId = resolved.detachments[0]?.id;
  const config: FactionConfig = {
    id: resolved.factionId,
    rulesetVersion: resolved.ruleset_version ?? '11e',
    nameZh: resolved.nameZh ?? resolved.nameEn,
    nameEn: resolved.nameEn,
    shortLabel: resolved.factionId.toUpperCase(),
    hqSummaryZh: '指揮總部（軍團規則 · 已選分遣隊與態勢）',
    defaultRoster: {
      id: `${resolved.factionId}-starter-2000`,
      name: `${resolved.nameZh ?? resolved.nameEn}・標準部隊`,
      factionId: resolved.factionId,
      battleSize: 'strike-force',
      selectedDetachmentIds: defaultDetId ? [defaultDetId] : [],
      units: [],
      updatedAt: new Date().toISOString(),
    },
    searchPlaceholder: '搜尋中/英文單位或關鍵字...',
    baseline: resolved,
    units: resolved.units,
    detachments: resolved.detachments,
    enhancements: resolved.detachments.flatMap((d) => d.enhancements),
    stratagems: resolved.detachments.flatMap((d) => d.stratagems),
    metaLists: [],
    glossaryTips: {},
    validators: [],
    plugin: effectivePlugin,
    armyRuleWidgets: [],
  };
  registerFactionConfig(config);
  return resolved;
}

export function registerFactionPlugin(plugin: FactionPlugin): void {
  FACTION_PLUGIN_REGISTRY[plugin.factionId] = plugin;
  const existing = FACTION_CONFIG_REGISTRY[plugin.factionId];
  if (existing) {
    existing.plugin = plugin;
  }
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

export function registerFactionArmyRuleWidget(
  factionId: string,
  registration: ArmyRuleWidgetRegistration
): void {
  const list = ARMY_RULE_WIDGET_REGISTRY[factionId] ?? [];
  const filtered = list.filter((w) => w.id !== registration.id);
  const next = [...filtered, registration];
  ARMY_RULE_WIDGET_REGISTRY[factionId] = next;
  const cfg = FACTION_CONFIG_REGISTRY[factionId];
  if (cfg) {
    cfg.armyRuleWidgets = next;
  }
}

export function getFactionArmyRuleWidgets(
  factionId: string,
  phase: PhaseId,
  turn: 'mine' | 'opponent'
): ArmyRuleWidgetRegistration[] {
  const list = ARMY_RULE_WIDGET_REGISTRY[factionId] ?? [];
  return list.filter(
    (w) => w.phases.includes(phase) && (w.turn === 'either' || w.turn === turn)
  );
}

export function findFactionConfig(factionId: string): FactionConfig | undefined {
  return FACTION_CONFIG_REGISTRY[factionId];
}

export function getFactionConfig(factionId: string): FactionConfig {
  return FACTION_CONFIG_REGISTRY[factionId] ?? TAU_FACTION_CONFIG;
}

export function listFactionConfigs(): FactionConfig[] {
  return Object.values(FACTION_CONFIG_REGISTRY);
}

export function getFactionValidators(factionId: string): FactionRosterValidator[] {
  return FACTION_CONFIG_REGISTRY[factionId]?.validators ?? [];
}

export function getFactionGlossaryTip(entryId: string, factionId: string): string | undefined {
  return FACTION_CONFIG_REGISTRY[factionId]?.glossaryTips[entryId];
}

export function formatDetachmentDisplayForFaction(
  detachment: Detachment,
  factionId: string
): string {
  const cfg = FACTION_CONFIG_REGISTRY[factionId];
  if (cfg?.phaseCoach?.formatDetachmentDisplay) {
    return cfg.phaseCoach.formatDetachmentDisplay(detachment);
  }
  return detachment.nameZh ? `${detachment.nameZh} (${detachment.nameEn})` : detachment.nameEn;
}

export function formatDetachmentIdsForFaction(
  detachmentIds: string[],
  factionId: string
): string {
  const cfg = FACTION_CONFIG_REGISTRY[factionId];
  if (cfg?.phaseCoach?.formatDetachmentIds) {
    return cfg.phaseCoach.formatDetachmentIds(detachmentIds, cfg.detachments);
  }
  const detMap = new Map((cfg?.detachments ?? []).map((d) => [d.id, d]));
  return detachmentIds
    .map((id) => {
      const det = detMap.get(id);
      return det ? formatDetachmentDisplayForFaction(det, factionId) : id;
    })
    .join(' + ');
}

export function getFactionById(factionId: string): FactionBaselineData {
  return FACTION_REGISTRY[factionId] ?? TAU_FACTION_CONFIG.baseline;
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
