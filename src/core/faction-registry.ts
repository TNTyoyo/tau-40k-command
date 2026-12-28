import type React from 'react';
import { ADEPTA_SORORITAS_FACTION_CONFIG } from '../factions/adepta-sororitas/config.ts';
import { ADMECH_FACTION_CONFIG } from '../factions/adeptus-mechanicus/config.ts';
import { AELDARI_FACTION_CONFIG } from '../factions/aeldari/config.ts';
import { ASTRA_MILITARUM_FACTION_CONFIG } from '../factions/astra-militarum/config.ts';
import { BLACK_TEMPLARS_FACTION_CONFIG } from '../factions/black-templars/config.ts';
import { BLOOD_ANGELS_FACTION_CONFIG } from '../factions/blood-angels/config.ts';
import { CD_FACTION_CONFIG } from '../factions/chaos-daemons/config.ts';
import { CK_FACTION_CONFIG } from '../factions/chaos-knights/config.ts';
import { CSM_FACTION_CONFIG } from '../factions/chaos-space-marines/config.ts';
import { CUSTODES_FACTION_CONFIG } from '../factions/custodes/config.ts';
import { DARK_ANGELS_FACTION_CONFIG } from '../factions/dark-angels/config.ts';
import { DEATH_GUARD_FACTION_CONFIG } from '../factions/death-guard/config.ts';
import { DEATHWATCH_FACTION_CONFIG } from '../factions/deathwatch/config.ts';
import { DRUKHARI_FACTION_CONFIG } from '../factions/drukhari/config.ts';
import { EC_FACTION_CONFIG } from '../factions/emperors-children/config.ts';
import { GSC_FACTION_CONFIG } from '../factions/genestealer-cults/config.ts';
import { GREY_KNIGHTS_FACTION_CONFIG } from '../factions/grey-knights/config.ts';
import { IA_FACTION_CONFIG } from '../factions/imperial-agents/config.ts';
import { IK_FACTION_CONFIG } from '../factions/imperial-knights/config.ts';
import { VOTANN_FACTION_CONFIG } from '../factions/leagues-of-votann/config.ts';
import { NECRONS_FACTION_CONFIG } from '../factions/necrons/config.ts';
import { ORKS_FACTION_CONFIG } from '../factions/orks/config.ts';
import { SPACE_MARINES_FACTION_CONFIG } from '../factions/space-marines/config.ts';
import { SPACE_WOLVES_FACTION_CONFIG } from '../factions/space-wolves/config.ts';
import { TAU_FACTION_CONFIG } from '../factions/tau/config.ts';
import { THOUSAND_SONS_FACTION_CONFIG } from '../factions/thousand-sons/config.ts';
import { TYRANIDS_FACTION_CONFIG } from '../factions/tyranids/config.ts';
import { ULTRAMARINES_FACTION_CONFIG } from '../factions/ultramarines/config.ts';
import { WORLD_EATERS_FACTION_CONFIG } from '../factions/world-eaters/config.ts';
import type {
  ArmyRuleSection,
  Detachment,
  DroneType,
  Enhancement,
  FactionBaselineData,
  FactionZhOverlay,
  PhaseId,
  Stratagem,
  UnitDatasheet,
} from '../types/schema.ts';
import {
  FACTION_CATALOG,
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionCatalogEntry,
  type FactionCatalogEntry,
  type FactionGroupId,
  type FactionGroupMeta,
  type FactionStatus,
} from './faction-catalog.ts';
import type {
  ArmyRuleWidgetRegistration,
  FactionConfig,
  FactionRosterValidator,
  UnitDatasheetOverride,
} from './faction-config.ts';
import {
  createNeutralUnitSynthesis,
  type FactionPlugin,
  type FactionUnitSynthesis,
} from './faction-plugin.ts';
import { withPlainPendingText } from './pending-data.ts';

export {
  FACTION_CATALOG,
  FACTION_GROUPS,
  getFactionCatalogByGroup,
  getFactionCatalogEntry,
  type FactionCatalogEntry,
  type FactionGroupId,
  type FactionGroupMeta,
  type FactionStatus,
};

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
        helpZh: detOv?.helpZh ?? det.helpZh,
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
          textZh: uOv?.abilitiesZh?.[ab.id] ?? ab.textZh ?? ab.textEn,
        })),
      };
    }),
  };
}

export const FACTION_CONFIG_REGISTRY: Record<string, FactionConfig> = {
  tau: TAU_FACTION_CONFIG,
  'adeptus-custodes': CUSTODES_FACTION_CONFIG,
  orks: ORKS_FACTION_CONFIG,
  'space-marines': SPACE_MARINES_FACTION_CONFIG,
  'blood-angels': BLOOD_ANGELS_FACTION_CONFIG,
  'dark-angels': DARK_ANGELS_FACTION_CONFIG,
  'space-wolves': SPACE_WOLVES_FACTION_CONFIG,
  'black-templars': BLACK_TEMPLARS_FACTION_CONFIG,
  deathwatch: DEATHWATCH_FACTION_CONFIG,
  'grey-knights': GREY_KNIGHTS_FACTION_CONFIG,
  'chaos-space-marines': CSM_FACTION_CONFIG,
  'death-guard': DEATH_GUARD_FACTION_CONFIG,
  tyranids: TYRANIDS_FACTION_CONFIG,
  necrons: NECRONS_FACTION_CONFIG,
  'astra-militarum': ASTRA_MILITARUM_FACTION_CONFIG,
  'adepta-sororitas': ADEPTA_SORORITAS_FACTION_CONFIG,
  'world-eaters': WORLD_EATERS_FACTION_CONFIG,
  'thousand-sons': THOUSAND_SONS_FACTION_CONFIG,
  aeldari: AELDARI_FACTION_CONFIG,
  drukhari: DRUKHARI_FACTION_CONFIG,
  'genestealer-cults': GSC_FACTION_CONFIG,
  'leagues-of-votann': VOTANN_FACTION_CONFIG,
  'adeptus-mechanicus': ADMECH_FACTION_CONFIG,
  'emperors-children': EC_FACTION_CONFIG,
  'imperial-knights': IK_FACTION_CONFIG,
  'chaos-knights': CK_FACTION_CONFIG,
  'chaos-daemons': CD_FACTION_CONFIG,
  'imperial-agents': IA_FACTION_CONFIG,
  ultramarines: ULTRAMARINES_FACTION_CONFIG,
};

export const FACTION_REGISTRY: Record<string, FactionBaselineData> = {
  tau: TAU_FACTION_CONFIG.baseline,
  'adeptus-custodes': CUSTODES_FACTION_CONFIG.baseline,
  orks: ORKS_FACTION_CONFIG.baseline,
  'space-marines': SPACE_MARINES_FACTION_CONFIG.baseline,
  'blood-angels': BLOOD_ANGELS_FACTION_CONFIG.baseline,
  'dark-angels': DARK_ANGELS_FACTION_CONFIG.baseline,
  'space-wolves': SPACE_WOLVES_FACTION_CONFIG.baseline,
  'black-templars': BLACK_TEMPLARS_FACTION_CONFIG.baseline,
  deathwatch: DEATHWATCH_FACTION_CONFIG.baseline,
  'grey-knights': GREY_KNIGHTS_FACTION_CONFIG.baseline,
  'chaos-space-marines': CSM_FACTION_CONFIG.baseline,
  'death-guard': DEATH_GUARD_FACTION_CONFIG.baseline,
  tyranids: TYRANIDS_FACTION_CONFIG.baseline,
  necrons: NECRONS_FACTION_CONFIG.baseline,
  'astra-militarum': ASTRA_MILITARUM_FACTION_CONFIG.baseline,
  'adepta-sororitas': ADEPTA_SORORITAS_FACTION_CONFIG.baseline,
  'world-eaters': WORLD_EATERS_FACTION_CONFIG.baseline,
  'thousand-sons': THOUSAND_SONS_FACTION_CONFIG.baseline,
  aeldari: AELDARI_FACTION_CONFIG.baseline,
  drukhari: DRUKHARI_FACTION_CONFIG.baseline,
  'genestealer-cults': GSC_FACTION_CONFIG.baseline,
  'leagues-of-votann': VOTANN_FACTION_CONFIG.baseline,
  'adeptus-mechanicus': ADMECH_FACTION_CONFIG.baseline,
  'emperors-children': EC_FACTION_CONFIG.baseline,
  'imperial-knights': IK_FACTION_CONFIG.baseline,
  'chaos-knights': CK_FACTION_CONFIG.baseline,
  'chaos-daemons': CD_FACTION_CONFIG.baseline,
  'imperial-agents': IA_FACTION_CONFIG.baseline,
  ultramarines: ULTRAMARINES_FACTION_CONFIG.baseline,
};

export const FACTION_PLUGIN_REGISTRY: Record<string, FactionPlugin> = {
  tau: TAU_FACTION_CONFIG.plugin,
  'adeptus-custodes': CUSTODES_FACTION_CONFIG.plugin,
  orks: ORKS_FACTION_CONFIG.plugin,
  'space-marines': SPACE_MARINES_FACTION_CONFIG.plugin,
  'blood-angels': BLOOD_ANGELS_FACTION_CONFIG.plugin,
  'dark-angels': DARK_ANGELS_FACTION_CONFIG.plugin,
  'space-wolves': SPACE_WOLVES_FACTION_CONFIG.plugin,
  'black-templars': BLACK_TEMPLARS_FACTION_CONFIG.plugin,
  deathwatch: DEATHWATCH_FACTION_CONFIG.plugin,
  'grey-knights': GREY_KNIGHTS_FACTION_CONFIG.plugin,
  'chaos-space-marines': CSM_FACTION_CONFIG.plugin,
  'death-guard': DEATH_GUARD_FACTION_CONFIG.plugin,
  tyranids: TYRANIDS_FACTION_CONFIG.plugin,
  necrons: NECRONS_FACTION_CONFIG.plugin,
  'astra-militarum': ASTRA_MILITARUM_FACTION_CONFIG.plugin,
  'adepta-sororitas': ADEPTA_SORORITAS_FACTION_CONFIG.plugin,
  'world-eaters': WORLD_EATERS_FACTION_CONFIG.plugin,
  'thousand-sons': THOUSAND_SONS_FACTION_CONFIG.plugin,
  aeldari: AELDARI_FACTION_CONFIG.plugin,
  drukhari: DRUKHARI_FACTION_CONFIG.plugin,
  'genestealer-cults': GSC_FACTION_CONFIG.plugin,
  'leagues-of-votann': VOTANN_FACTION_CONFIG.plugin,
  'adeptus-mechanicus': ADMECH_FACTION_CONFIG.plugin,
  'emperors-children': EC_FACTION_CONFIG.plugin,
  'imperial-knights': IK_FACTION_CONFIG.plugin,
  'chaos-knights': CK_FACTION_CONFIG.plugin,
  'chaos-daemons': CD_FACTION_CONFIG.plugin,
  'imperial-agents': IA_FACTION_CONFIG.plugin,
  ultramarines: ULTRAMARINES_FACTION_CONFIG.plugin,
};

const SHOOTING_WIDGET_REGISTRY: Record<string, React.ComponentType> = {};
const ARMY_RULE_WIDGET_REGISTRY: Record<string, ArmyRuleWidgetRegistration[]> = {
  tau: [...TAU_FACTION_CONFIG.armyRuleWidgets],
  'adeptus-custodes': [...CUSTODES_FACTION_CONFIG.armyRuleWidgets],
  orks: [...ORKS_FACTION_CONFIG.armyRuleWidgets],
  'space-marines': [...SPACE_MARINES_FACTION_CONFIG.armyRuleWidgets],
  'blood-angels': [...BLOOD_ANGELS_FACTION_CONFIG.armyRuleWidgets],
  'dark-angels': [...DARK_ANGELS_FACTION_CONFIG.armyRuleWidgets],
  'space-wolves': [...SPACE_WOLVES_FACTION_CONFIG.armyRuleWidgets],
  'black-templars': [...BLACK_TEMPLARS_FACTION_CONFIG.armyRuleWidgets],
  'chaos-space-marines': [...CSM_FACTION_CONFIG.armyRuleWidgets],
  'death-guard': [...DEATH_GUARD_FACTION_CONFIG.armyRuleWidgets],
  tyranids: [...TYRANIDS_FACTION_CONFIG.armyRuleWidgets],
  necrons: [...NECRONS_FACTION_CONFIG.armyRuleWidgets],
  'astra-militarum': [...ASTRA_MILITARUM_FACTION_CONFIG.armyRuleWidgets],
  'adepta-sororitas': [...ADEPTA_SORORITAS_FACTION_CONFIG.armyRuleWidgets],
  'world-eaters': [...WORLD_EATERS_FACTION_CONFIG.armyRuleWidgets],
  'thousand-sons': [...THOUSAND_SONS_FACTION_CONFIG.armyRuleWidgets],
  aeldari: [...AELDARI_FACTION_CONFIG.armyRuleWidgets],
  drukhari: [...DRUKHARI_FACTION_CONFIG.armyRuleWidgets],
  'genestealer-cults': [...GSC_FACTION_CONFIG.armyRuleWidgets],
  'leagues-of-votann': [...VOTANN_FACTION_CONFIG.armyRuleWidgets],
  'adeptus-mechanicus': [...ADMECH_FACTION_CONFIG.armyRuleWidgets],
  'emperors-children': [...EC_FACTION_CONFIG.armyRuleWidgets],
  'imperial-knights': [...IK_FACTION_CONFIG.armyRuleWidgets],
  'chaos-knights': [...CK_FACTION_CONFIG.armyRuleWidgets],
  'chaos-daemons': [...CD_FACTION_CONFIG.armyRuleWidgets],
  'imperial-agents': [...IA_FACTION_CONFIG.armyRuleWidgets],
  ultramarines: [...ULTRAMARINES_FACTION_CONFIG.armyRuleWidgets],
};

function mergeById<T extends { id: string }>(
  parentItems: T[],
  childItems: T[],
  excludedIds?: string[]
): T[] {
  const excluded = new Set(excludedIds ?? []);
  const resultMap = new Map<string, T>();
  for (const item of parentItems) {
    if (!excluded.has(item.id)) {
      resultMap.set(item.id, item);
    }
  }
  for (const item of childItems) {
    resultMap.set(item.id, item);
  }
  return Array.from(resultMap.values());
}

function applyUnitOverrides(
  units: UnitDatasheet[],
  overrides?: UnitDatasheetOverride[]
): UnitDatasheet[] {
  if (!overrides?.length) return units;
  const overrideMap = new Map(overrides.map((ov) => [ov.id, ov]));
  return units.map((unit) => {
    const ov = overrideMap.get(unit.id);
    if (!ov) return unit;
    const { addKeywords, addLeaderTargets, addAbilities, ...restOv } = ov;
    const baseKeywords = restOv.keywords ?? unit.keywords;
    const mergedKeywords = addKeywords?.length
      ? Array.from(new Set([...baseKeywords, ...addKeywords]))
      : baseKeywords;
    const baseLeaderTargets = restOv.leaderTargets ?? unit.leaderTargets;
    const mergedLeaderTargets = addLeaderTargets?.length
      ? Array.from(new Set([...(baseLeaderTargets ?? []), ...addLeaderTargets]))
      : baseLeaderTargets;
    const baseAbilities = restOv.abilities ?? unit.abilities;
    const mergedAbilities = addAbilities?.length
      ? mergeById(baseAbilities, addAbilities)
      : baseAbilities;

    return {
      ...unit,
      ...restOv,
      keywords: mergedKeywords,
      ...(mergedLeaderTargets !== undefined ? { leaderTargets: mergedLeaderTargets } : {}),
      abilities: mergedAbilities,
      stats: restOv.stats ? { ...unit.stats, ...restOv.stats } : unit.stats,
      transportRules: restOv.transportRules
        ? { ...unit.transportRules, ...restOv.transportRules }
        : unit.transportRules,
    };
  });
}

function mergeDetachments(
  parentDetachments: Detachment[],
  childDetachments: Detachment[],
  excludedDetachmentIds?: string[],
  excludedEnhancementIds?: string[],
  excludedStratagemIds?: string[]
): Detachment[] {
  const excludedDet = new Set(excludedDetachmentIds ?? []);
  const excludedEnh = new Set(excludedEnhancementIds ?? []);
  const excludedStrat = new Set(excludedStratagemIds ?? []);
  const map = new Map<string, Detachment>();

  for (const det of parentDetachments) {
    if (excludedDet.has(det.id)) continue;
    map.set(det.id, {
      ...det,
      enhancements: det.enhancements.filter((e) => !excludedEnh.has(e.id)),
      stratagems: det.stratagems.filter((s) => !excludedStrat.has(s.id)),
    });
  }

  for (const childDet of childDetachments) {
    const existing = map.get(childDet.id);
    if (!existing) {
      map.set(childDet.id, childDet);
    } else {
      map.set(childDet.id, {
        ...existing,
        ...childDet,
        enhancements: mergeById<Enhancement>(
          existing.enhancements,
          childDet.enhancements,
          excludedEnhancementIds
        ),
        stratagems: mergeById<Stratagem>(
          existing.stratagems,
          childDet.stratagems,
          excludedStratagemIds
        ),
      });
    }
  }

  return Array.from(map.values());
}

/** Registered configs with the data files' TODO markers worded for players; built once per faction. */
const DISPLAY_CONFIGS = new WeakMap<FactionConfig, FactionConfig>();

function getDisplayConfig(factionId: string): FactionConfig | undefined {
  const source = FACTION_CONFIG_REGISTRY[factionId];
  if (!source) return undefined;
  let display = DISPLAY_CONFIGS.get(source);
  if (!display) {
    display = withPlainPendingText(source);
    DISPLAY_CONFIGS.set(source, display);
  }
  return display;
}

/**
 * Resolves a FactionConfig with full `extends` parent inheritance support (e.g. Blood Angels -> Space Marines).
 * Automatically merges parent shared units, detachments, enhancements, stratagems, armyRules/chapterRules,
 * glossaryTips, armyRuleWidgets, phaseCoach, and validators, while applying child `addUnits`, `overrideUnits`,
 * `addDetachments`, and `excludedUnitIds` / `excludeUnitIds` prohibitions.
 */
export function resolveFactionConfig(
  factionId: string,
  visited = new Set<string>()
): FactionConfig {
  const raw = getDisplayConfig(factionId);
  if (!raw) {
    return TAU_FACTION_CONFIG;
  }

  const catalogEntry = getFactionCatalogEntry(raw.id);
  const parentId = raw.extends ?? catalogEntry?.extends;
  const ownWidgets = ARMY_RULE_WIDGET_REGISTRY[raw.id] ?? raw.armyRuleWidgets ?? [];

  if (!parentId || parentId === raw.id || visited.has(parentId)) {
    return {
      ...raw,
      armyRuleWidgets: ownWidgets,
    };
  }

  const parentRaw = FACTION_CONFIG_REGISTRY[parentId];
  if (!parentRaw) {
    return {
      ...raw,
      armyRuleWidgets: ownWidgets,
    };
  }

  const nextVisited = new Set(visited);
  nextVisited.add(raw.id);
  const parent = resolveFactionConfig(parentId, nextVisited);

  const combinedExcludedUnitIds = Array.from(
    new Set([...(raw.excludedUnitIds ?? []), ...(raw.excludeUnitIds ?? [])])
  );
  const excludedUnitSet = new Set(combinedExcludedUnitIds);

  const childIncrementalUnits = [...raw.units, ...(raw.addUnits ?? [])];
  const mergedUnits = applyUnitOverrides(
    mergeById<UnitDatasheet>(parent.units, childIncrementalUnits, combinedExcludedUnitIds),
    raw.overrideUnits
  ).map((unit) => {
    if (!unit.leaderTargets?.length || excludedUnitSet.size === 0) return unit;
    const filteredTargets = unit.leaderTargets.filter((tid) => !excludedUnitSet.has(tid));
    return filteredTargets.length === unit.leaderTargets.length
      ? unit
      : { ...unit, leaderTargets: filteredTargets };
  });

  const childIncrementalDetachments = [...raw.detachments, ...(raw.addDetachments ?? [])];
  const mergedDetachments = mergeDetachments(
    parent.detachments,
    childIncrementalDetachments,
    raw.excludedDetachmentIds,
    raw.excludedEnhancementIds,
    raw.excludedStratagemIds
  );

  const mergedEnhancements = mergedDetachments.flatMap((d) => d.enhancements);
  const mergedStratagems = mergedDetachments.flatMap((d) => d.stratagems);
  const mergedGlossaryTips = {
    ...parent.glossaryTips,
    ...raw.glossaryTips,
  };
  const mergedWidgets = mergeById<ArmyRuleWidgetRegistration>(
    parent.armyRuleWidgets,
    ownWidgets
  );
  const mergedMetaLists =
    raw.metaLists.length > 0 ? raw.metaLists : parent.metaLists;

  const exclusionValidator: FactionRosterValidator[] =
    combinedExcludedUnitIds.length > 0
      ? [
          ({ roster }) => {
            const parentUnitMap = new Map(parent.units.map((u) => [u.id, u]));
            return roster.units
              .filter((ru) => excludedUnitSet.has(ru.unitId))
              .map((ru) => {
                const blockedUnit = parentUnitMap.get(ru.unitId);
                const label = blockedUnit?.nameZh ?? blockedUnit?.nameEn ?? ru.unitId;
                return {
                  severity: 'error' as const,
                  code: 'FACTION_EXCLUDED_UNIT',
                  messageZh: `子陣營禁帶規則：「${raw.nameZh}」不可編入「${label}」！`,
                };
              });
          },
        ]
      : [];

  const mergedValidators: FactionRosterValidator[] = [
    ...parent.validators,
    ...raw.validators,
    ...exclusionValidator,
  ];

  const mergedPhaseCoach =
    parent.phaseCoach || raw.phaseCoach
      ? {
          ...parent.phaseCoach,
          ...raw.phaseCoach,
        }
      : undefined;

  const mergedArmyRules = mergeById<ArmyRuleSection>(
    (parent.baseline.armyRules ?? []).filter((r) => !raw.excludedArmyRuleIds?.includes(r.id)),
    [...(raw.baseline.armyRules ?? []), ...(raw.chapterRules ?? [])]
  );

  const mergedBaseline: FactionBaselineData = {
    ...parent.baseline,
    ...raw.baseline,
    factionId: raw.id,
    nameEn: raw.nameEn,
    nameZh: raw.nameZh,
    armyRuleNameEn: raw.baseline.armyRuleNameEn || parent.baseline.armyRuleNameEn,
    armyRuleNameZh: raw.baseline.armyRuleNameZh || parent.baseline.armyRuleNameZh,
    armyRuleTextEn: raw.baseline.armyRuleTextEn || parent.baseline.armyRuleTextEn,
    armyRuleTextZh: raw.baseline.armyRuleTextZh || parent.baseline.armyRuleTextZh,
    armyRules: mergedArmyRules.length > 0 ? mergedArmyRules : undefined,
    units: mergedUnits,
    detachments: mergedDetachments,
  };

  return {
    ...parent,
    ...raw,
    extends: parentId,
    excludedUnitIds: combinedExcludedUnitIds,
    excludeUnitIds: combinedExcludedUnitIds,
    baseline: mergedBaseline,
    units: mergedUnits,
    detachments: mergedDetachments,
    enhancements: mergedEnhancements,
    stratagems: mergedStratagems,
    metaLists: mergedMetaLists,
    glossaryTips: mergedGlossaryTips,
    validators: mergedValidators,
    armyRuleWidgets: mergedWidgets,
    phaseCoach: mergedPhaseCoach,
  };
}

export function isFactionReady(factionId: string): boolean {
  if (FACTION_CONFIG_REGISTRY[factionId]) return true;
  const entry = getFactionCatalogEntry(factionId);
  return entry?.status === 'ready';
}

export function registerFactionConfig(config: FactionConfig): FactionConfig {
  FACTION_CONFIG_REGISTRY[config.id] = config;
  ARMY_RULE_WIDGET_REGISTRY[config.id] = [...config.armyRuleWidgets];
  FACTION_PLUGIN_REGISTRY[config.id] = config.plugin;
  const resolved = resolveFactionConfig(config.id);
  FACTION_REGISTRY[config.id] = resolved.baseline;
  return resolved;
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
  return registerFactionConfig(config).baseline;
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
  const list = FACTION_CONFIG_REGISTRY[factionId]
    ? resolveFactionConfig(factionId).armyRuleWidgets
    : ARMY_RULE_WIDGET_REGISTRY[factionId] ?? [];
  return list.filter(
    (w) => w.phases.includes(phase) && (w.turn === 'either' || w.turn === turn)
  );
}

export function findFactionConfig(factionId: string): FactionConfig | undefined {
  if (!FACTION_CONFIG_REGISTRY[factionId]) return undefined;
  return resolveFactionConfig(factionId);
}

export function getFactionConfig(factionId: string): FactionConfig {
  return resolveFactionConfig(factionId);
}

export function listFactionConfigs(): FactionConfig[] {
  return Object.keys(FACTION_CONFIG_REGISTRY).map((id) => resolveFactionConfig(id));
}

export function getFactionValidators(factionId: string): FactionRosterValidator[] {
  if (!FACTION_CONFIG_REGISTRY[factionId]) return [];
  return resolveFactionConfig(factionId).validators;
}

export function getFactionGlossaryTip(entryId: string, factionId: string): string | undefined {
  if (!FACTION_CONFIG_REGISTRY[factionId]) return undefined;
  return resolveFactionConfig(factionId).glossaryTips[entryId];
}

export function formatDetachmentDisplayForFaction(
  detachment: Detachment,
  factionId: string
): string {
  const cfg = findFactionConfig(factionId);
  if (cfg?.phaseCoach?.formatDetachmentDisplay) {
    return cfg.phaseCoach.formatDetachmentDisplay(detachment);
  }
  return detachment.nameZh ? `${detachment.nameZh} (${detachment.nameEn})` : detachment.nameEn;
}

export function formatDetachmentIdsForFaction(
  detachmentIds: string[],
  factionId: string
): string {
  const cfg = findFactionConfig(factionId);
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
  if (!FACTION_CONFIG_REGISTRY[factionId]) {
    return TAU_FACTION_CONFIG.baseline;
  }
  return resolveFactionConfig(factionId).baseline;
}

export function getFactionPlugin(factionId: string): FactionPlugin | undefined {
  return FACTION_PLUGIN_REGISTRY[factionId];
}

export function listAvailableFactions(): FactionBaselineData[] {
  return Object.keys(FACTION_CONFIG_REGISTRY).map((id) => resolveFactionConfig(id).baseline);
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
