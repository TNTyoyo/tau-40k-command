import coreRulesRaw from '../data/core-rules-11e.json' with { type: 'json' };
import type { FactionRosterValidator } from './faction-config.ts';
import { findFactionConfig, getFactionValidators } from './faction-registry.ts';
import { resolveUnitLoadout } from './wargear-engine.ts';
import type {
  ArmyRoster,
  BattleSizeId,
  BattleSizeRules,
  CoreRulesData,
  Detachment,
  Enhancement,
  FactionBaselineData,
  RosterUnit,
  UnitDatasheet,
  ValidationIssue,
} from '../types/schema.ts';

export const CORE_RULES = coreRulesRaw as unknown as CoreRulesData;

export interface ComputedUnitPricing {
  instanceId: string;
  basePoints: number;
  repetitionTax: number;
  wargearPoints: number;
  enhancementPoints: number;
  totalPoints: number;
  copyIndex: number; // 1-based copy count of this unitId in roster
}

export interface RosterSummary {
  sizeRules: BattleSizeRules;
  totalPoints: number;
  remainingPoints: number;
  dpUsed: number;
  dpLimit: number;
  enhancementSlotsUsed: number;
  maxEnhancements: number;
  unitPricing: Record<string, ComputedUnitPricing>;
  counts: {
    totalUnits: number;
    characters: number;
    battleline: number;
    transports: number;
    other: number;
  };
  issues: ValidationIssue[];
  isValid: boolean;
}

export function getBattleSizeRules(sizeId: ArmyRoster['battleSize']): BattleSizeRules {
  return CORE_RULES.battleSizes[sizeId] ?? CORE_RULES.battleSizes['strike-force'];
}

/** Some detachments give other units Battleline, which raises their copy limit. */
function getExtraBattlelineIds(roster: ArmyRoster, faction: FactionBaselineData): Set<string> {
  return new Set(
    findFactionConfig(faction.factionId)?.phaseCoach?.getBattlelineUnitIds?.(roster.selectedDetachmentIds) ?? []
  );
}

/** Core Rules 25.03: how many times one datasheet may be in the army at this battle size. */
function getCopyLimit(ds: UnitDatasheet, sizeRules: BattleSizeRules, extraBattlelineIds: Set<string>): number {
  if (ds.role === 'Epic Hero') return 1;
  return ds.role === 'Battleline' || ds.role === 'Dedicated Transport' || extraBattlelineIds.has(ds.id)
    ? sizeRules.maxBattlelineCopies
    : sizeRules.maxUnitCopies;
}

export interface AddUnitCheck {
  count: number;
  limit: number;
  /** Points for one more copy at its smallest size, default wargear and repetition tax included */
  nextCost: number;
  nextTax: number;
  atLimit: boolean;
  /** Points missing for one more copy; 0 when it fits */
  shortBy: number;
  canAdd: boolean;
}

/** Whether one more copy of each unit fits the copy limit and the remaining points. */
export function checkAddableUnits(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  remainingPoints: number
): Map<string, AddUnitCheck> {
  const sizeRules = getBattleSizeRules(roster.battleSize);
  const extraBattlelineIds = getExtraBattlelineIds(roster, faction);
  const counts = new Map<string, number>();
  for (const ru of roster.units) counts.set(ru.unitId, (counts.get(ru.unitId) ?? 0) + 1);
  return new Map(
    faction.units.map((ds) => {
      const count = counts.get(ds.id) ?? 0;
      const limit = getCopyLimit(ds, sizeRules, extraBattlelineIds);
      const newUnit = createDefaultRosterUnit(ds);
      const { basePoints, repetitionTax } = calculateUnitBaseAndTax(ds, newUnit.modelCount, count + 1);
      // Some units come with paid wargear by default, so the price has to include it
      const nextCost =
        basePoints + repetitionTax + resolveUnitLoadout(ds, newUnit, faction.factionId).wargearPoints;
      const atLimit = count >= limit;
      const shortBy = Math.max(0, nextCost - remainingPoints);
      return [
        ds.id,
        { count, limit, nextCost, nextTax: repetitionTax, atLimit, shortBy, canAdd: !atLimit && shortBy === 0 },
      ];
    })
  );
}

export function calculateUnitBaseAndTax(
  unit: UnitDatasheet,
  modelCount: number,
  copyIndex: number // 1-based
): { basePoints: number; repetitionTax: number } {
  const tier =
    unit.pointsTiers.find((t) => t.models === modelCount) ??
    unit.pointsTiers[0] ?? { models: 1, basePoints: 0 };
  const taxArr = tier.repetitionTax ?? [];
  const repetitionTax =
    taxArr.length > 0 ? (taxArr[Math.min(copyIndex - 1, taxArr.length - 1)] ?? 0) : 0;
  return { basePoints: tier.basePoints, repetitionTax };
}

export function getActiveDetachments(
  roster: ArmyRoster,
  faction: FactionBaselineData
): Detachment[] {
  return faction.detachments.filter((d) => roster.selectedDetachmentIds.includes(d.id));
}

export function getAvailableEnhancements(
  roster: ArmyRoster,
  faction: FactionBaselineData
): Enhancement[] {
  return getActiveDetachments(roster, faction).flatMap((d) => d.enhancements);
}

/**
 * Standard 11th Edition Enhancement eligibility: strictly non-Epic Hero units with the CHARACTER keyword.
 */
export function isUnitEligibleForEnhancements(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  const hasCharacter = ds.keywords.some((k) => k.toUpperCase() === 'CHARACTER');
  const isEpicHero =
    ds.role === 'Epic Hero' || ds.keywords.some((k) => k.toUpperCase() === 'EPIC HERO');
  return hasCharacter && !isEpicHero;
}

/**
 * Per-Enhancement eligibility (11th Edition):
 * - Epic Heroes cannot take Enhancements (standard or [Upgrade]), except the few whose official text
 *   names that unit explicitly (`overridesCharacterRule`).
 * - Standard Enhancements require CHARACTER keyword, plus any specified eligibleUnitIds / eligibleKeywords.
 * - [Upgrade] Enhancements (isUpgrade: true) allow explicitly matching non-Character units
 *   by eligibleUnitIds and/or eligibleKeywords (e.g. Ghostkeel, Pathfinders, Stealth, BATTLESUIT, WAGON).
 */
export function isUnitEligibleForEnhancement(ds?: UnitDatasheet, enh?: Enhancement): boolean {
  if (!ds || !enh) return false;
  if (enh.overridesCharacterRule) return Boolean(enh.eligibleUnitIds?.includes(ds.id));
  const isEpicHero =
    ds.role === 'Epic Hero' || ds.keywords.some((k) => k.toUpperCase() === 'EPIC HERO');
  if (isEpicHero) return false;

  const hasExplicitRestriction = Boolean(
    enh.eligibleUnitIds?.length || enh.eligibleKeywords?.length
  );
  const allUpperKws = [...ds.keywords, ...(ds.factionKeywords ?? [])].map((k) => k.toUpperCase());
  const matchesRestriction =
    Boolean(enh.eligibleUnitIds?.includes(ds.id)) ||
    Boolean(enh.eligibleKeywords?.some((req) => allUpperKws.includes(req.toUpperCase())));

  if (enh.isUpgrade) {
    if (hasExplicitRestriction) {
      return matchesRestriction;
    }
    return isUnitEligibleForEnhancements(ds);
  }

  if (!isUnitEligibleForEnhancements(ds)) return false;
  if (hasExplicitRestriction) {
    return matchesRestriction;
  }
  return true;
}

/**
 * Checks whether a unit datasheet is eligible to deploy via Deep Strike.
 */
export function canUnitDeepStrike(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  if (ds.preGameTags?.some((t) => /^deep[\s_-]*strike$/i.test(t.trim()))) return true;
  if (ds.keywords.some((k) => k.toUpperCase() === 'DEEP STRIKE' || k.toUpperCase() === 'CRISIS')) {
    return true;
  }
  if (ds.abilities.some((a) => a.nameEn.toLowerCase().includes('deep strike'))) return true;
  return false;
}

/** 11E Core Rules 25.04: a small game may take one 3 DP detachment, as long as it is the only one. */
export function isSingle3DpAllowed(battleSize: BattleSizeId, selected: Pick<Detachment, 'dpCost'>[]): boolean {
  return (
    (battleSize === 'incursion' || battleSize === 'practice-500') &&
    selected.length === 1 &&
    selected[0].dpCost === 3
  );
}

/**
 * What tapping a detachment that is not selected yet does: it always goes in, and whatever no longer fits
 * beside it comes out (same exclusive tag first, then the oldest until the DP fit).
 */
export function pickDetachment(
  battleSize: BattleSizeId,
  selected: Detachment[],
  det: Detachment
): { ids: string[]; removed: Detachment[]; blockedZh?: string } {
  const limit = getBattleSizeRules(battleSize).dpLimit;
  if (det.dpCost > limit && !isSingle3DpAllowed(battleSize, [det])) {
    return {
      ids: selected.map((d) => d.id),
      removed: [],
      blockedZh: `要 ${det.dpCost} DP，這個規模只有 ${limit} DP`,
    };
  }
  let kept = selected.filter((d) => !(d.exclusiveTag && d.exclusiveTag === det.exclusiveTag));
  while (kept.length > 0 && kept.reduce((sum, d) => sum + d.dpCost, det.dpCost) > limit) kept = kept.slice(1);
  return { ids: [...kept.map((d) => d.id), det.id], removed: selected.filter((d) => !kept.includes(d)) };
}

/** "2/2 DP", or the reason why a lone 3 DP detachment is fine, instead of a "3/2" that looks like a mistake. */
export function describeDpUsage(
  battleSize: BattleSizeId,
  selected: Pick<Detachment, 'dpCost'>[],
  dpLimit: number
): string {
  const used = selected.reduce((sum, d) => sum + d.dpCost, 0);
  return used > dpLimit && isSingle3DpAllowed(battleSize, selected)
    ? '3 DP（小型對戰可以單選一個 3 DP）'
    : `${used}/${dpLimit} DP`;
}

/**
 * Generic 11th Edition Roster Evaluator & Validator.
 * Enforces universal 11e rules (points cap, DP budget, exclusiveTag mutual exclusion,
 * progressive repetitionTax, wargear extra points, copy limits by Battle Size, Warlord presence,
 * Epic Hero rules, Enhancement / [Upgrade] rules), then runs faction-specific validators[]
 * registered on FactionConfig.
 */
export function evaluateRoster(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  extraValidators?: FactionRosterValidator[]
): RosterSummary {
  const sizeRules = getBattleSizeRules(roster.battleSize);
  const unitMap = new Map<string, UnitDatasheet>(faction.units.map((u) => [u.id, u]));
  const selectedDetachments = getActiveDetachments(roster, faction);
  const enhMap = new Map<string, Enhancement>(
    faction.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );

  const dpUsed = selectedDetachments.reduce((sum, d) => sum + d.dpCost, 0);
  const issues: ValidationIssue[] = [];

  // 1. Detachment Points & ExclusiveTag mutual exclusion check
  if (selectedDetachments.length === 0) {
    issues.push({
      severity: 'warning',
      code: 'NO_DETACHMENT',
      messageZh: '尚未選擇任何分遣隊，請點選分遣隊分配 DP。',
    });
  }

  const incursionSingle3DpOk = isSingle3DpAllowed(roster.battleSize, selectedDetachments);

  if (dpUsed > sizeRules.dpLimit && !incursionSingle3DpOk) {
    issues.push({
      severity: 'error',
      code: 'DP_EXCEEDED',
      messageZh: `分遣隊點數超標 (${dpUsed}/${sizeRules.dpLimit} DP)！`,
    });
  }

  const tagCounts = new Map<string, string[]>();
  for (const det of selectedDetachments) {
    if (!det.exclusiveTag) continue;
    const arr = tagCounts.get(det.exclusiveTag) ?? [];
    arr.push(det.nameZh ?? det.nameEn);
    tagCounts.set(det.exclusiveTag, arr);
  }
  for (const [tag, names] of tagCounts.entries()) {
    if (names.length > 1) {
      issues.push({
        severity: 'error',
        code: 'DETACHMENT_TAG_CONFLICT',
        messageZh: `分遣隊互斥標籤 [${tag}] 衝突：不可同時選擇 ${names.join(' 與 ')}！`,
      });
    }
  }

  // 2. Unit pricing (with 11e progressive repetitionTax + wargearPoints), copy counts, enhancements & warlord
  const unitCopyTracker = new Map<string, number>();
  const enhCopyTracker = new Map<string, number>();
  const unitPricing: Record<string, ComputedUnitPricing> = {};

  let totalPoints = 0;
  let enhancementSlotsUsed = 0;
  let warlordCount = 0;

  const counts = {
    totalUnits: roster.units.length,
    characters: 0,
    battleline: 0,
    transports: 0,
    other: 0,
  };

  const activeEnhIds = new Set(selectedDetachments.flatMap((d) => d.enhancements.map((e) => e.id)));

  for (const ru of roster.units) {
    const ds = unitMap.get(ru.unitId);
    const copyIndex = (unitCopyTracker.get(ru.unitId) ?? 0) + 1;
    unitCopyTracker.set(ru.unitId, copyIndex);

    if (ru.isWarlord) warlordCount += 1;

    let basePoints = 0;
    let repetitionTax = 0;
    let wargearPoints = 0;
    let enhancementPoints = 0;

    if (ds) {
      const calc = calculateUnitBaseAndTax(ds, ru.modelCount, copyIndex);
      basePoints = calc.basePoints;
      repetitionTax = calc.repetitionTax;

      // Enforce per-unit weapon, wargear & token/drone restrictions and accumulate MFM wargear costs
      const resolvedLoadout = resolveUnitLoadout(ds, ru, faction.factionId);
      wargearPoints = resolvedLoadout.wargearPoints;
      for (const wIssue of resolvedLoadout.issues) {
        issues.push(wIssue);
      }

      if (ds.role === 'Character' || ds.role === 'Epic Hero') counts.characters += 1;
      else if (ds.role === 'Battleline') counts.battleline += 1;
      else if (ds.role === 'Dedicated Transport') counts.transports += 1;
      else counts.other += 1;
    }

    const legacyUpgradeId = (ru as RosterUnit & { upgradeId?: string }).upgradeId;
    if (legacyUpgradeId && ru.enhancementId) {
      issues.push({
        severity: 'error',
        code: 'UPGRADE_ENHANCEMENT_MUTEX',
        messageZh: `「${ds?.nameZh ?? ru.unitId}」違規（v1.7 FAQ）：同一單位不可同時裝配 [UPGRADE] 升級與一般強化 (Enhancement)！`,
      });
    }

    if (ru.enhancementId) {
      const enh = enhMap.get(ru.enhancementId);
      if (enh) {
        enhancementPoints = enh.points;
        const nextCount = (enhCopyTracker.get(enh.id) ?? 0) + 1;
        enhCopyTracker.set(enh.id, nextCount);

        if (!activeEnhIds.has(enh.id)) {
          issues.push({
            severity: 'error',
            code: 'ENHANCEMENT_INACTIVE_DETACHMENT',
            messageZh: `強化「${enh.nameZh ?? enh.nameEn}」所屬分遣隊未啟用。`,
          });
        }

        const isEpic =
          ds?.role === 'Epic Hero' ||
          Boolean(ds?.keywords.some((k) => k.toUpperCase() === 'EPIC HERO'));
        if (isEpic && ds && !enh.overridesCharacterRule) {
          issues.push({
            severity: 'error',
            code: 'EPIC_HERO_ENHANCEMENT',
            messageZh: `史詩英雄「${ds.nameZh ?? ds.nameEn}」不可裝備強化。`,
          });
        } else if (ds && !isUnitEligibleForEnhancement(ds, enh)) {
          issues.push({
            severity: 'error',
            code: 'ENHANCEMENT_ROLE_INVALID',
            messageZh: enh.isUpgrade
              ? `升級強化「${enh.nameZh ?? enh.nameEn}」不適用於「${ds.nameZh ?? ds.nameEn}」（限：${enh.restrictionZh ?? enh.restrictionEn ?? '指定單位'}）。`
              : isUnitEligibleForEnhancements(ds) && (enh.restrictionZh ?? enh.restrictionEn)
                ? `強化「${enh.nameZh ?? enh.nameEn}」不適用於「${ds.nameZh ?? ds.nameEn}」（${enh.restrictionZh ?? enh.restrictionEn}）。`
                : `強化「${enh.nameZh ?? enh.nameEn}」僅限具備 [角色] (CHARACTER) 關鍵字之非史詩英雄單位裝配。`,
          });
        }

        if (enh.isUpgrade) {
          // 11e Upgrade Enhancement: counts as 1 Enhancement slot even when applied to multiple units (up to maxCopies)
          if (nextCount === 1) enhancementSlotsUsed += 1;
          const cap = enh.maxCopies ?? 3;
          if (nextCount > cap) {
            issues.push({
              severity: 'error',
              code: 'UPGRADE_CAP_EXCEEDED',
              messageZh: `Upgrade 強化「${enh.nameZh ?? enh.nameEn}」超過上限 ${cap} 隊。`,
            });
          }
        } else {
          enhancementSlotsUsed += 1;
          if (nextCount > 1) {
            issues.push({
              severity: 'error',
              code: 'ENHANCEMENT_DUPLICATE',
              messageZh: `強化「${enh.nameZh ?? enh.nameEn}」不可重複裝配。`,
            });
          }
        }
      }
    }

    const totalUnitPts = basePoints + repetitionTax + wargearPoints + enhancementPoints;
    totalPoints += totalUnitPts;

    unitPricing[ru.instanceId] = {
      instanceId: ru.instanceId,
      basePoints,
      repetitionTax,
      wargearPoints,
      enhancementPoints,
      totalPoints: totalUnitPts,
      copyIndex,
    };
  }

  // 3. Copy limit enforcement (allowing faction detachments to grant Battleline via phaseCoach)
  const extraBattlelineIds = getExtraBattlelineIds(roster, faction);

  for (const [unitId, count] of unitCopyTracker.entries()) {
    const ds = unitMap.get(unitId);
    if (!ds) continue;
    const limit = getCopyLimit(ds, sizeRules, extraBattlelineIds);
    if (count > limit) {
      issues.push({
        severity: 'error',
        code: 'UNIT_COPY_EXCEEDED',
        messageZh: `「${ds.nameZh ?? ds.nameEn}」編入 ${count} 隊，超過 ${sizeRules.nameZh} 上限 (${limit} 隊)！`,
      });
    }
  }

  if (totalPoints > sizeRules.pointsLimit) {
    issues.push({
      severity: 'error',
      code: 'OVER_POINTS',
      messageZh: `總分超標 (${totalPoints}/${sizeRules.pointsLimit} pts)，超出 ${totalPoints - sizeRules.pointsLimit} pts！`,
    });
  }

  if (enhancementSlotsUsed > sizeRules.maxEnhancements) {
    issues.push({
      severity: 'error',
      code: 'ENHANCEMENT_SLOTS_EXCEEDED',
      messageZh: `強化名額超限 (${enhancementSlotsUsed}/${sizeRules.maxEnhancements})！`,
    });
  }

  if (roster.units.length > 0 && warlordCount === 0) {
    issues.push({
      severity: 'warning',
      code: 'NO_WARLORD',
      messageZh: '尚未指定戰帥 (Warlord)，請為一名角色勾選戰帥。',
    });
  } else if (warlordCount > 1) {
    issues.push({
      severity: 'error',
      code: 'MULTIPLE_WARLORDS',
      messageZh: `全軍只能指定 1 名戰帥（目前勾選 ${warlordCount} 名）。`,
    });
  }

  // 4. Faction-specific validators (e.g. T'au Farsight/Ethereal mutex, Custodes Shield Host & Anathema Psykana)
  // Callers often pass the same registered validators again; running them twice doubled every warning
  const validators = [
    ...new Set([...getFactionValidators(faction.factionId), ...(extraValidators ?? [])]),
  ];
  if (validators.length > 0) {
    const ctx = { roster, faction, unitMap, selectedDetachments };
    const factionIssues: ValidationIssue[] = [];
    for (const validator of validators) {
      factionIssues.push(...validator(ctx));
    }
    // Avoid showing duplicate red banners if a faction validator emits a dedicated Shield Host mutex error
    const hasCustomShieldHostErr = factionIssues.some(
      (fi) => fi.code === 'CUSTODES_SHIELD_HOST_CONFLICT'
    );
    if (hasCustomShieldHostErr) {
      for (let i = issues.length - 1; i >= 0; i -= 1) {
        if (
          issues[i].code === 'DETACHMENT_TAG_CONFLICT' &&
          issues[i].messageZh.includes('[Shield Host]')
        ) {
          issues.splice(i, 1);
        }
      }
    }
    issues.push(...factionIssues);
  }

  return {
    sizeRules,
    totalPoints,
    remainingPoints: sizeRules.pointsLimit - totalPoints,
    dpUsed,
    dpLimit: sizeRules.dpLimit,
    enhancementSlotsUsed,
    maxEnhancements: sizeRules.maxEnhancements,
    unitPricing,
    counts,
    issues,
    isValid: !issues.some((i) => i.severity === 'error'),
  };
}

function buildModelSelections(
  unit: UnitDatasheet,
  models: number,
  current: RosterUnit['modelSelections'] = []
): RosterUnit['modelSelections'] {
  const perModelOpts = unit.wargearOptions.filter((o) => o.scope === 'per-model');
  return Array.from({ length: models }, (_, idx) => {
    if (current[idx]) return current[idx];
    const choices: Record<string, string> = {};
    for (const opt of perModelOpts) choices[opt.id] = opt.defaultChoiceId;
    return {
      modelIndex: idx + 1,
      label:
        idx === 0 && models > 1
          ? unit.id.startsWith('tau-')
            ? `隊長 Shas'ui #1`
            : `隊長 #1`
          : `模型 #${idx + 1}`,
      choices,
    };
  });
}

/** Changes the squad size and keeps the wargear of the models that stay. */
export function resizeRosterUnit(ru: RosterUnit, unit: UnitDatasheet, models: number): RosterUnit {
  return { ...ru, modelCount: models, modelSelections: buildModelSelections(unit, models, ru.modelSelections) };
}

export function createDefaultRosterUnit(unit: UnitDatasheet): RosterUnit {
  const firstTier = unit.pointsTiers[0] ?? { models: 1, basePoints: 0 };
  const unitWideOpts = unit.wargearOptions.filter((o) => o.scope !== 'per-model');

  const unitWideChoices: Record<string, string> = {};
  for (const opt of unitWideOpts) unitWideChoices[opt.id] = opt.defaultChoiceId;

  const modelSelections = buildModelSelections(unit, firstTier.models);

  return {
    instanceId: `ru-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    unitId: unit.id,
    modelCount: firstTier.models,
    isWarlord: false,
    unitWideChoices,
    modelSelections,
    selectedDrones: [],
  };
}

/** 讓某一位當戰帥（或沒有人當）時，軍表還有幾個錯誤；「還沒指定戰帥」不算 */
function countErrorsWithWarlord(roster: ArmyRoster, faction: FactionBaselineData, instanceId: string | null): number {
  const units = roster.units.map((u) => ({ ...u, isWarlord: u.instanceId === instanceId }));
  return evaluateRoster({ ...roster, units }, faction).issues.filter(
    (i) => i.severity === 'error' && i.code !== 'NO_WARLORD'
  ).length;
}

/**
 * 替玩家挑戰帥：各陣營「誰不能當、誰一定要當」都在自己的驗證裡，這裡只比誰當了錯誤最少。
 * 沒有人能當就回傳 undefined，不硬塞一個會被說違規的。
 */
export function findWarlordCandidate(roster: ArmyRoster, faction: FactionBaselineData): string | undefined {
  const roles = new Map(faction.units.map((u) => [u.id, u.role]));
  let best: string | undefined;
  let fewest = countErrorsWithWarlord(roster, faction, null) + 1;
  for (const u of roster.units) {
    const role = roles.get(u.unitId);
    if (role !== 'Character' && role !== 'Epic Hero') continue;
    const errors = countErrorsWithWarlord(roster, faction, u.instanceId);
    if (errors < fewest) {
      best = u.instanceId;
      fewest = errors;
    }
  }
  return best;
}

/** 剛加進角色時用：沒有戰帥就挑一位；現在這位不能當、換人就沒事，才換。 */
export function pickWarlordAfterAdding(roster: ArmyRoster, faction: FactionBaselineData): string | undefined {
  const current = roster.units.find((u) => u.isWarlord)?.instanceId;
  const best = findWarlordCandidate(roster, faction);
  if (!current || !best) return current ?? best;
  return countErrorsWithWarlord(roster, faction, best) < countErrorsWithWarlord(roster, faction, current) ? best : current;
}
