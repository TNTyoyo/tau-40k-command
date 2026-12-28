import { findEnhancement } from './enhancement-stats.ts';
import { getFactionConfig, getTokenLabelForFaction, synthesizeUnitForFaction } from './faction-registry.ts';
import type {
  ArmyRoster,
  DroneType,
  FactionBaselineData,
  RosterUnit,
  UnitDatasheet,
  ValidationIssue,
  WargearChoice,
  WargearOption,
  WeaponProfile,
} from '../types/schema.ts';

export const WARGEAR_ISSUE_CODES = new Set<string>([
  'WARGEAR_GROUP_LIMIT',
  'WARGEAR_MIN_MODELS',
  'WARGEAR_CHOICE_LIMIT',
  'WARGEAR_MAX_PER_MODEL',
  'DRONE_NOT_ALLOWED',
  'DRONE_TOTAL_CAP',
  'DRONE_TYPE_FORBIDDEN',
  'DRONE_TYPE_CAP',
]);

export function isWargearIssue(issue: ValidationIssue): boolean {
  return WARGEAR_ISSUE_CODES.has(issue.code);
}

export interface OptionUsageInfo {
  optionId: string;
  nonDefaultUsed: number;
  nonDefaultCap?: number;
  choiceCounts: Record<string, number>;
  choiceCaps: Record<string, number | undefined>;
}

export interface ResolvedWeaponEntry {
  weapon: WeaponProfile;
  equippedCount: number; // how many models/instances carry this weapon
}

export interface ResolvedUnitLoadout {
  rangedWeapons: ResolvedWeaponEntry[];
  unequippedRangedWeapons: WeaponProfile[];
  meleeWeapons: ResolvedWeaponEntry[];
  effectiveMove: string;
  effectiveInvuln?: string;
  effectiveWounds: number;
  woundsBonus: number;
  woundsSourceNote?: string;
  effectiveKeywords: string[];
  extraNotes: string[];
  defenseBadges: string[];
  droneSummaryTags: string[];
  tokenNotice?: string;
  canObserveAfterAdvance: boolean;
  optionUsage: Record<string, OptionUsageInfo>;
  maxAllowedDrones: number;
  wargearPoints: number;
  issues: ValidationIssue[];
}

export function getEffectiveChoiceCap(
  choice: WargearChoice,
  modelCount: number
): { cap?: number; blockedByMinModels?: number } {
  if (choice.minUnitModels && modelCount < choice.minUnitModels) {
    return { cap: 0, blockedByMinModels: choice.minUnitModels };
  }
  let cap: number | undefined = choice.maxInUnit;
  if (choice.maxPerNModels) {
    const scaled = Math.floor(modelCount / choice.maxPerNModels.per) * choice.maxPerNModels.max;
    cap = cap !== undefined ? Math.min(cap, scaled) : scaled;
  }
  return { cap };
}

export function getMaxDronesForUnit(unit: UnitDatasheet, modelCount: number): number {
  const rule = unit.droneRule;
  if (!rule || rule.allowedTypes.length === 0) return 0;
  let max = Number.POSITIVE_INFINITY;
  if (rule.maxPerModel !== undefined) max = Math.min(max, rule.maxPerModel * modelCount);
  if (rule.maxTotalInUnit !== undefined) max = Math.min(max, rule.maxTotalInUnit);
  return Number.isFinite(max) ? max : 0;
}

/**
 * Validates all weapon/wargear/drone restrictions on a RosterUnit and resolves its exact active weapons & stats.
 */
export function resolveUnitLoadout(
  unit: UnitDatasheet,
  rosterUnit: RosterUnit,
  factionId = 'tau'
): ResolvedUnitLoadout {
  const issues: ValidationIssue[] = [];
  const unitName = unit.nameZh ?? unit.nameEn;
  const optionUsage: Record<string, OptionUsageInfo> = {};

  // Normalize per-model selections length to match current modelCount
  const models = Array.from({ length: rosterUnit.modelCount }, (_, idx) => {
    const existing = rosterUnit.modelSelections[idx];
    return existing ?? { modelIndex: idx + 1, label: `模型 #${idx + 1}`, choices: {} };
  });

  // 1. Validate Wargear Options & Restrictions
  // Track per-model choice repetition across multiple hardpoint slots on the same model (e.g., Commander max 1 Cyclic Ion Blaster)
  const perModelChoiceCounts: Map<string, number>[] = models.map(() => new Map());

  for (const opt of unit.wargearOptions) {
    const choiceCounts: Record<string, number> = {};
    const choiceCaps: Record<string, number | undefined> = {};
    for (const ch of opt.choices) {
      choiceCounts[ch.id] = 0;
      choiceCaps[ch.id] = getEffectiveChoiceCap(ch, rosterUnit.modelCount).cap;
    }

    let nonDefaultUsed = 0;

    if (opt.scope === 'unit-wide') {
      const picked = rosterUnit.unitWideChoices?.[opt.id] ?? opt.defaultChoiceId;
      choiceCounts[picked] = (choiceCounts[picked] ?? 0) + 1;
      if (picked !== opt.defaultChoiceId) nonDefaultUsed += 1;
    } else if (opt.scope === 'shasui-only') {
      const m0 = models[0];
      const picked = m0?.choices[opt.id] ?? opt.defaultChoiceId;
      choiceCounts[picked] = (choiceCounts[picked] ?? 0) + 1;
      if (picked !== opt.defaultChoiceId) nonDefaultUsed += 1;
    } else {
      // per-model
      models.forEach((m, mIdx) => {
        if (opt.excludeLeaderModel && rosterUnit.modelCount > 1 && mIdx === 0) return;
        const picked = m.choices[opt.id] ?? opt.defaultChoiceId;
        choiceCounts[picked] = (choiceCounts[picked] ?? 0) + 1;
        if (picked !== opt.defaultChoiceId) nonDefaultUsed += 1;
        const map = perModelChoiceCounts[mIdx];
        map.set(picked, (map.get(picked) ?? 0) + 1);
      });
    }

    optionUsage[opt.id] = {
      optionId: opt.id,
      nonDefaultUsed,
      nonDefaultCap: opt.groupMaxNonDefault,
      choiceCounts,
      choiceCaps,
    };

    // Check groupMaxNonDefault (e.g. Pathfinder max 3 special weapons across unit)
    if (opt.groupMaxNonDefault !== undefined && nonDefaultUsed > opt.groupMaxNonDefault) {
      issues.push({
        severity: 'error',
        code: 'WARGEAR_GROUP_LIMIT',
        messageZh: `「${unitName}」的「${opt.nameZh ?? opt.nameEn}」已選 ${nonDefaultUsed} 個，超過上限 ${opt.groupMaxNonDefault} 個！`,
      });
    }

    // Check per-choice unit caps & minUnitModels
    for (const ch of opt.choices) {
      const used = choiceCounts[ch.id] ?? 0;
      if (used === 0) continue;
      const { cap, blockedByMinModels } = getEffectiveChoiceCap(ch, rosterUnit.modelCount);
      if (blockedByMinModels && used > 0) {
        issues.push({
          severity: 'error',
          code: 'WARGEAR_MIN_MODELS',
          messageZh: `「${unitName}」裝備「${ch.labelZh ?? ch.labelEn}」需要至少 ${blockedByMinModels} 名模型（目前 ${rosterUnit.modelCount} 名）。`,
        });
      } else if (cap !== undefined && used > cap) {
        issues.push({
          severity: 'error',
          code: 'WARGEAR_CHOICE_LIMIT',
          messageZh: `「${unitName}」的「${ch.labelZh ?? ch.labelEn}」已裝 ${used} 把，超過限制上限 (${cap} 把)！`,
        });
      }
    }
  }

  // Check maxPerModel across slots on the same model (e.g., Commander 4 hardpoints, max 1 Cyclic Ion Blaster)
  const choiceById = new Map<string, WargearChoice>();
  for (const opt of unit.wargearOptions) {
    for (const ch of opt.choices) choiceById.set(ch.id, ch);
  }
  perModelChoiceCounts.forEach((countsMap, mIdx) => {
    for (const [choiceId, cnt] of countsMap.entries()) {
      const ch = choiceById.get(choiceId);
      if (ch?.maxPerModel !== undefined && cnt > ch.maxPerModel) {
        issues.push({
          severity: 'error',
          code: 'WARGEAR_MAX_PER_MODEL',
          messageZh: `「${unitName}」(${models[mIdx].label}) 的「${ch.labelZh ?? ch.labelEn}」每模型限裝 ${ch.maxPerModel} 件（目前 ${cnt} 件）！`,
        });
      }
    }
  });

  // 2. Validate Drone Rules
  const maxAllowedDrones = getMaxDronesForUnit(unit, rosterUnit.modelCount);
  const droneRule = unit.droneRule;
  if (rosterUnit.selectedDrones.length > 0) {
    if (!droneRule || maxAllowedDrones === 0) {
      issues.push({
        severity: 'error',
        code: 'DRONE_NOT_ALLOWED',
        messageZh: `「${unitName}」依規則不可攜帶無人機。`,
      });
    } else {
      if (rosterUnit.selectedDrones.length > maxAllowedDrones) {
        issues.push({
          severity: 'error',
          code: 'DRONE_TOTAL_CAP',
          messageZh: `「${unitName}」已選 ${rosterUnit.selectedDrones.length} 架無人機，超過上限 ${maxAllowedDrones} 架！`,
        });
      }
      const perTypeCounts: Partial<Record<DroneType, number>> = {};
      for (const dt of rosterUnit.selectedDrones) {
        perTypeCounts[dt] = (perTypeCounts[dt] ?? 0) + 1;
        if (!droneRule.allowedTypes.includes(dt)) {
          issues.push({
            severity: 'error',
            code: 'DRONE_TYPE_FORBIDDEN',
            messageZh: `「${unitName}」不可攜帶「${getTokenLabelForFaction(factionId, dt)}」。`,
          });
        }
      }
      if (droneRule.maxPerType) {
        for (const [dtKey, cap] of Object.entries(droneRule.maxPerType)) {
          const dt = dtKey as DroneType;
          const used = perTypeCounts[dt] ?? 0;
          if (cap !== undefined && used > cap) {
            issues.push({
              severity: 'error',
              code: 'DRONE_TYPE_CAP',
              messageZh: `「${unitName}」的「${getTokenLabelForFaction(factionId, dt)}」限帶 ${cap} 架（目前 ${used} 架）！`,
            });
          }
        }
      }
    }
  }

  // 3. Resolve Effective Weapons & Equipment Modifiers
  const droneSynth = synthesizeUnitForFaction(
    factionId,
    unit,
    rosterUnit.selectedDrones,
    rosterUnit.modelCount
  );
  const allWeaponMap = new Map<string, WeaponProfile>(
    [...unit.rangedWeapons, ...unit.meleeWeapons].map((w) => [w.id, w])
  );

  // Determine which weapon IDs are controlled by wargearOptions (so unselected alternatives aren't shown)
  const optionControlledWeaponIds = new Set<string>();
  for (const opt of unit.wargearOptions) {
    for (const ch of opt.choices) {
      for (const wid of ch.addsWeaponIds ?? []) optionControlledWeaponIds.add(wid);
      for (const wid of ch.replacesWeaponIds ?? []) optionControlledWeaponIds.add(wid);
    }
  }

  const rangedCounts = new Map<string, { weapon: WeaponProfile; count: number }>();
  const meleeCounts = new Map<string, { weapon: WeaponProfile; count: number }>();

  const addWeaponCount = (weapon: WeaponProfile, count: number) => {
    const targetMap = weapon.type === 'ranged' ? rangedCounts : meleeCounts;
    const prev = targetMap.get(weapon.id);
    if (prev) prev.count += count;
    else targetMap.set(weapon.id, { weapon, count });
  };

  const deductWeaponCount = (weaponId: string, count: number) => {
    for (const targetMap of [rangedCounts, meleeCounts]) {
      const prev = targetMap.get(weaponId);
      if (!prev) continue;
      const nextCount = prev.count - count;
      if (nextCount <= 0) targetMap.delete(weaponId);
      else prev.count = nextCount;
    }
  };

  // Add baseline uncontrolled weapons (default weapons every model always keeps, or fixedCount=1 for unit-wide turrets)
  for (const w of [...unit.rangedWeapons, ...unit.meleeWeapons]) {
    if (!w.baseline && optionControlledWeaponIds.has(w.id)) continue;
    const count =
      w.countByModels?.[String(rosterUnit.modelCount)] ?? w.fixedCount ?? rosterUnit.modelCount;
    if (count > 0) addWeaponCount(w, count);
  }

  let effectiveMove = unit.stats.m;
  let effectiveInvuln = unit.stats.invuln;
  let wargearPoints = 0;
  const keywordSet = new Set<string>(droneSynth.effectiveKeywords);
  const extraNotes: string[] = [];

  const applyChoiceEffects = (ch: WargearChoice, times: number, weaponMultiplier = 1) => {
    if (ch.pointsDelta) {
      wargearPoints += ch.pointsDelta * times;
    }
    for (const wid of ch.deductsWeaponIds ?? []) {
      deductWeaponCount(wid, times * weaponMultiplier);
    }
    for (const wid of ch.addsWeaponIds ?? []) {
      const wp = allWeaponMap.get(wid);
      if (wp) addWeaponCount(wp, times * weaponMultiplier);
    }
    if (ch.grantsInvuln) {
      const curNum = effectiveInvuln ? parseInt(effectiveInvuln, 10) : 7;
      const newNum = parseInt(ch.grantsInvuln, 10);
      if (newNum < curNum) effectiveInvuln = ch.grantsInvuln;
    }
    if (ch.grantsMove) effectiveMove = ch.grantsMove;
    for (const kw of ch.grantsKeywords ?? []) keywordSet.add(kw);
    if (ch.grantsAbilityNoteZh && !extraNotes.includes(ch.grantsAbilityNoteZh)) {
      extraNotes.push(ch.grantsAbilityNoteZh);
    }
  };

  // Apply chosen wargear options
  for (const opt of unit.wargearOptions) {
    const usage = optionUsage[opt.id];
    if (!usage) continue;
    const weaponMultiplier =
      opt.scope === 'unit-wide' && opt.applyToModelCount ? rosterUnit.modelCount : 1;
    for (const ch of opt.choices) {
      const cnt = usage.choiceCounts[ch.id] ?? 0;
      if (cnt > 0) applyChoiceEffects(ch, cnt, weaponMultiplier);
    }
  }

  // Merge Drone-synthesized weapons (Gun Drone / Missile Drone) using per-drone count
  for (const dw of droneSynth.mergedRangedWeapons) {
    if (dw.sourceNote?.includes('無人機')) {
      addWeaponCount(dw, dw.fixedCount ?? 1);
    }
  }

  // 強化本身是武器時，只有帶著它的那個模型多一把
  const enhancementWeapon = rosterUnit.enhancementId
    ? findEnhancement(getFactionConfig(factionId).baseline, rosterUnit.enhancementId)?.grantsWeapon
    : undefined;
  if (enhancementWeapon) addWeaponCount(enhancementWeapon, 1);

  const equippedRangedIds = new Set(rangedCounts.keys());
  const unequippedRangedWeapons = unit.rangedWeapons.filter((w) => !equippedRangedIds.has(w.id));

  return {
    rangedWeapons: Array.from(rangedCounts.values()).map(({ weapon, count }) => ({
      weapon,
      equippedCount: count,
    })),
    unequippedRangedWeapons,
    meleeWeapons: Array.from(meleeCounts.values()).map(({ weapon, count }) => ({
      weapon,
      equippedCount: count,
    })),
    effectiveMove,
    effectiveInvuln,
    effectiveWounds: droneSynth.effectiveWounds,
    woundsBonus: droneSynth.woundsBonus,
    woundsSourceNote: droneSynth.woundsSourceNote,
    effectiveKeywords: Array.from(keywordSet),
    extraNotes,
    defenseBadges: droneSynth.defenseBadges,
    droneSummaryTags: droneSynth.droneSummaryTags,
    tokenNotice: droneSynth.tokenNotice,
    canObserveAfterAdvance: droneSynth.canObserveAfterAdvance,
    optionUsage,
    maxAllowedDrones,
    wargearPoints,
    issues,
  };
}

export interface SanitizeUnitResult {
  sanitized: RosterUnit;
  removedDescriptions: string[];
}

/**
 * Automatically strips illegal / legacy-cached wargear choices and forbidden/overflow drones
 * from a single RosterUnit so its configuration becomes 100% 11th Edition legal.
 */
export function sanitizeRosterUnitLoadout(
  unit: UnitDatasheet,
  rosterUnit: RosterUnit,
  factionId = 'tau'
): SanitizeUnitResult {
  const removedDescriptions: string[] = [];
  const unitName = unit.nameZh ?? unit.nameEn;

  const nextUnitWideChoices: Record<string, string> = { ...rosterUnit.unitWideChoices };
  const nextModels = Array.from({ length: rosterUnit.modelCount }, (_, idx) => {
    const existing = rosterUnit.modelSelections[idx];
    return existing
      ? { ...existing, choices: { ...existing.choices } }
      : { modelIndex: idx + 1, label: `模型 #${idx + 1}`, choices: {} };
  });

  // 1. Sanitize Wargear Options (unit-wide, shasui-only, per-model)
  const perModelChoiceCounts: Map<string, number>[] = nextModels.map(() => new Map());

  for (const opt of unit.wargearOptions) {
    const choiceMap = new Map<string, WargearChoice>(opt.choices.map((c) => [c.id, c]));

    if (opt.scope === 'unit-wide') {
      const picked = nextUnitWideChoices[opt.id] ?? opt.defaultChoiceId;
      const ch = choiceMap.get(picked);
      const { blockedByMinModels } = ch
        ? getEffectiveChoiceCap(ch, rosterUnit.modelCount)
        : { blockedByMinModels: undefined };
      if (!ch || blockedByMinModels) {
        if (picked !== opt.defaultChoiceId) {
          nextUnitWideChoices[opt.id] = opt.defaultChoiceId;
          removedDescriptions.push(`${unitName}：重置「${ch?.labelZh ?? ch?.labelEn ?? picked}」`);
        }
      }
      continue;
    }

    if (opt.scope === 'shasui-only') {
      const m0 = nextModels[0];
      if (!m0) continue;
      const picked = m0.choices[opt.id] ?? opt.defaultChoiceId;
      const ch = choiceMap.get(picked);
      const { blockedByMinModels } = ch
        ? getEffectiveChoiceCap(ch, rosterUnit.modelCount)
        : { blockedByMinModels: undefined };
      if (!ch || blockedByMinModels) {
        if (picked !== opt.defaultChoiceId) {
          m0.choices[opt.id] = opt.defaultChoiceId;
          removedDescriptions.push(`${unitName}：重置「${ch?.labelZh ?? ch?.labelEn ?? picked}」`);
        }
      }
      continue;
    }

    // per-model scope
    const unitChoiceUsed: Record<string, number> = {};
    let nonDefaultUsed = 0;

    nextModels.forEach((m, mIdx) => {
      if (opt.excludeLeaderModel && rosterUnit.modelCount > 1 && mIdx === 0) return;
      const picked = m.choices[opt.id] ?? opt.defaultChoiceId;
      if (picked === opt.defaultChoiceId) return;

      const ch = choiceMap.get(picked);
      if (!ch) {
        m.choices[opt.id] = opt.defaultChoiceId;
        removedDescriptions.push(`${unitName}：移除未知裝備「${picked}」`);
        return;
      }

      const { cap, blockedByMinModels } = getEffectiveChoiceCap(ch, rosterUnit.modelCount);
      const alreadyForChoice = unitChoiceUsed[picked] ?? 0;
      const perModelMap = perModelChoiceCounts[mIdx];
      const alreadyOnModel = perModelMap.get(picked) ?? 0;

      const exceedsMinModels = Boolean(blockedByMinModels);
      const exceedsChoiceCap = cap !== undefined && alreadyForChoice >= cap;
      const exceedsGroupCap =
        opt.groupMaxNonDefault !== undefined && nonDefaultUsed >= opt.groupMaxNonDefault;
      const exceedsPerModel =
        ch.maxPerModel !== undefined && alreadyOnModel >= ch.maxPerModel;

      if (exceedsMinModels || exceedsChoiceCap || exceedsGroupCap || exceedsPerModel) {
        m.choices[opt.id] = opt.defaultChoiceId;
        removedDescriptions.push(`${unitName}：移除違規「${ch.labelZh ?? ch.labelEn}」`);
        return;
      }

      unitChoiceUsed[picked] = alreadyForChoice + 1;
      nonDefaultUsed += 1;
      perModelMap.set(picked, alreadyOnModel + 1);
    });
  }

  // 2. Sanitize Drones (forbidden types, per-type cap, total cap)
  const maxAllowedDrones = getMaxDronesForUnit(unit, rosterUnit.modelCount);
  const droneRule = unit.droneRule;
  const nextDrones: DroneType[] = [];

  if (!droneRule || maxAllowedDrones === 0) {
    if (rosterUnit.selectedDrones.length > 0) {
      for (const dt of rosterUnit.selectedDrones) {
        removedDescriptions.push(`${unitName}：移除不允許的「${getTokenLabelForFaction(factionId, dt)}」`);
      }
    }
  } else {
    const typeCounts: Partial<Record<DroneType, number>> = {};
    for (const dt of rosterUnit.selectedDrones) {
      if (!droneRule.allowedTypes.includes(dt)) {
        removedDescriptions.push(`${unitName}：移除違規「${getTokenLabelForFaction(factionId, dt)}」`);
        continue;
      }
      const typeCap = droneRule.maxPerType?.[dt];
      const curTypeCount = typeCounts[dt] ?? 0;
      if (typeCap !== undefined && curTypeCount >= typeCap) {
        removedDescriptions.push(`${unitName}：移除超量「${getTokenLabelForFaction(factionId, dt)}」`);
        continue;
      }
      if (nextDrones.length >= maxAllowedDrones) {
        removedDescriptions.push(`${unitName}：移除超限「${getTokenLabelForFaction(factionId, dt)}」`);
        continue;
      }
      nextDrones.push(dt);
      typeCounts[dt] = curTypeCount + 1;
    }
  }

  return {
    sanitized: {
      ...rosterUnit,
      unitWideChoices: nextUnitWideChoices,
      modelSelections: nextModels,
      selectedDrones: nextDrones,
    },
    removedDescriptions,
  };
}

/**
 * Cleans illegal / legacy-cached wargear & drones across an entire roster (or a single unit if instanceId is given).
 */
export function sanitizeRosterIllegalWargear(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  targetInstanceId?: string
): { roster: ArmyRoster; fixedCount: number; summaryNotes: string[] } {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const summaryNotes: string[] = [];

  const nextUnits = roster.units.map((ru) => {
    if (targetInstanceId && ru.instanceId !== targetInstanceId) return ru;
    const ds = unitMap.get(ru.unitId);
    if (!ds) return ru;
    const { sanitized, removedDescriptions } = sanitizeRosterUnitLoadout(ds, ru, faction.factionId);
    if (removedDescriptions.length > 0) {
      summaryNotes.push(...removedDescriptions);
      return sanitized;
    }
    return ru;
  });

  return {
    roster: {
      ...roster,
      units: nextUnits,
      updatedAt: new Date().toISOString(),
    },
    fixedCount: summaryNotes.length,
    summaryNotes,
  };
}
