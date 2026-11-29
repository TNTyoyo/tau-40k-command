import { calculateQuickAttack11e } from '../../core/math-engine.ts';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import type {
  ActiveBattleState,
  ArmyRoster,
  FactionBaselineData,
  FtggSpottedTarget,
  LiveUnitState,
  SpottedTargetProfile,
  UnitDatasheet,
  WeaponProfile,
} from '../../types/schema.ts';
import { synthesizeUnitWithDrones } from './drone-engine.ts';

export interface TargetPreset {
  id: string;
  labelZh: string;
  defaultName: string;
  profile: SpottedTargetProfile;
}

export const FTGG_TARGET_PRESETS: TargetPreset[] = [
  {
    id: 'marine-infantry',
    labelZh: '星際戰士步兵 (T4 Sv3+ 2W×5)',
    defaultName: '星際戰士步兵小隊',
    profile: { toughness: 4, save: 3, wounds: 2, models: 5, hasCover: true },
  },
  {
    id: 'terminator-elite',
    labelZh: '終結者菁英 (T5 Sv2+/4++ 3W×5)',
    defaultName: '終結者小隊',
    profile: { toughness: 5, save: 2, invuln: 4, wounds: 3, models: 5, hasCover: true },
  },
  {
    id: 'light-vehicle',
    labelZh: '輕裝甲載具 (T9 Sv3+ 10W)',
    defaultName: '敵方裝甲運輸車',
    profile: { toughness: 9, save: 3, wounds: 10, models: 1, hasCover: false },
  },
  {
    id: 'heavy-tank',
    labelZh: '重裝甲戰車/無畏 (T12 Sv2+/5++ 16W)',
    defaultName: '敵方重型戰車',
    profile: { toughness: 12, save: 2, invuln: 5, wounds: 16, models: 1, hasCover: false },
  },
];

export const DEFAULT_TARGET_PROFILE: SpottedTargetProfile = FTGG_TARGET_PRESETS[0].profile;

export interface ObserverCandidate {
  unit: LiveUnitState;
  datasheet?: UnitDatasheet;
  eligible: boolean;
  blockedReasons: string[];
  hasMarkerlight: boolean;
  isStealthForwardObserver: boolean;
  isPathfinderTargetUploaded: boolean;
  alreadyObservedThisPhase: boolean;
}

export interface GuidedUnitComparison {
  unit: LiveUnitState;
  isSelfTargetUploaded: boolean;
  weaponSummary: string;
  unmarkedHitRatePct: number;
  guidedHitRatePct: number;
  unmarkedDamage: number;
  guidedDamage: number;
  damageDelta: number;
  damageGainPct: number;
  unmarkedKills: number;
  guidedKills: number;
  activeBuffLabels: string[];
}

/**
 * Checks whether a T'au Empire datasheet carries the "For the Greater Good" army rule.
 * Auxiliaries (KROOT / VESPID), Fortifications, and solo Ethereals do not carry FTGG.
 */
export function hasFtggArmyRule(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  if (ds.isFortification) return false;
  const upperKws = ds.keywords.map((k) => k.toUpperCase());
  if (upperKws.includes('AUXILIARY') || upperKws.includes('KROOT') || upperKws.includes('VESPID')) {
    return false;
  }
  if (upperKws.includes('ETHEREAL')) return false;
  return true;
}

/**
 * Evaluates every top-level friendly unit for Observer eligibility during the Shooting phase.
 * Enforces: not yet selected to shoot, eligible to shoot (on board, not embarked, not actioned),
 * not Fortification, not Battle-shocked, has FTGG, and not already an Observer this phase.
 */
export function evaluateObserverCandidates(
  battle: ActiveBattleState,
  roster: ArmyRoster,
  faction: FactionBaselineData
): ObserverCandidate[] {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const rosterUnitMap = new Map(roster.units.map((ru) => [ru.instanceId, ru]));
  const alreadyObservedIds = new Set(battle.ftgg.spottedTargets.map((s) => s.observerInstanceId));

  return battle.liveUnits
    .filter((lu) => !lu.attachedToInstanceId)
    .map((lu) => {
      const ds = unitMap.get(lu.unitId);
      const ru = rosterUnitMap.get(lu.instanceId);
      const synth = ds ? synthesizeUnitWithDrones(ds, ru?.selectedDrones ?? []) : null;
      const hasMarkerlight = synth?.effectiveKeywords.includes('MARKERLIGHT') ?? false;
      const isStealthForwardObserver = lu.unitId === 'tau-stealth';
      const isPathfinderTargetUploaded = lu.unitId === 'tau-pathfinders';
      const alreadyObservedThisPhase = alreadyObservedIds.has(lu.instanceId);

      const blockedReasons: string[] = [];
      if (lu.deploymentStatus === 'destroyed' || lu.currentModels <= 0) {
        blockedReasons.push('已陣亡');
      } else if (lu.deploymentStatus !== 'board') {
        blockedReasons.push('仍在預備隊／深打中，未在場上');
      }
      if (lu.embarkedInInstanceId) {
        blockedReasons.push('仍在運輸載具內，無射擊資格');
      }
      if (lu.isFortification || ds?.isFortification) {
        blockedReasons.push('要塞（Fortification）不可擔任觀測單位');
      }
      if (lu.isBattleShocked) {
        blockedReasons.push('處於戰慄（Battle-shocked）狀態，禁止擔任觀測單位');
      }
      if (lu.hasShot) {
        blockedReasons.push('本階段已被選去射擊，禁止再擔任觀測單位');
      }
      if (lu.hasPerformedAction) {
        blockedReasons.push('本階段已執行動作，無射擊資格');
      }
      if (!hasFtggArmyRule(ds)) {
        blockedReasons.push('無「為了更偉大的福祉」規則（例：克魯特／胡蜂盟軍）');
      }
      if (alreadyObservedThisPhase) {
        blockedReasons.push('本階段已標記過目標');
      }

      return {
        unit: lu,
        datasheet: ds,
        eligible: blockedReasons.length === 0,
        blockedReasons,
        hasMarkerlight,
        isStealthForwardObserver,
        isPathfinderTargetUploaded,
        alreadyObservedThisPhase,
      };
    });
}

/**
 * Validates step 1 + step 2 before creating a Spotted Target.
 * Rejects ineligible observers, invisible targets, empty names, and duplicate spotted enemies.
 */
export function validateSpottedTargetInput(
  battle: ActiveBattleState,
  candidate: ObserverCandidate | undefined,
  enemyName: string,
  targetVisible: boolean
): { ok: true } | { ok: false; error: string } {
  if (!candidate) {
    return { ok: false, error: '請先手動選擇一個觀測單位（系統不會自動代選）' };
  }
  if (!candidate.eligible) {
    return {
      ok: false,
      error: `「${candidate.unit.nameZh}」無法擔任觀測單位：${candidate.blockedReasons.join('；')}`,
    };
  }
  const cleanName = enemyName.trim();
  if (!cleanName) {
    return { ok: false, error: '請輸入或選擇被標定的敵方單位名稱' };
  }
  if (!targetVisible) {
    return { ok: false, error: '被標定目標必須對觀測單位可見（請確認視線後勾選可見）' };
  }
  const normalized = cleanName.toLowerCase();
  const duplicate = battle.ftgg.spottedTargets.find(
    (s) => s.enemyName.trim().toLowerCase() === normalized
  );
  if (duplicate) {
    return {
      ok: false,
      error: `「${cleanName}」本階段已被 ${duplicate.observerNameZh} 標記過（每個敵方單位每階段只能被標記一次）`,
    };
  }
  return { ok: true };
}

function getEffectiveRangedWeapons(
  ds: UnitDatasheet,
  liveUnit: LiveUnitState,
  roster: ArmyRoster
): { weapon: WeaponProfile; count: number }[] {
  const ru = roster.units.find((u) => u.instanceId === liveUnit.instanceId);
  if (ru) {
    const loadout = resolveUnitLoadout(ds, ru);
    if (loadout.rangedWeapons.length > 0) {
      const ratio = liveUnit.maxModels > 0 ? liveUnit.currentModels / liveUnit.maxModels : 1;
      return loadout.rangedWeapons.map((entry) => ({
        weapon: entry.weapon,
        count: Math.max(1, Math.round(entry.equippedCount * ratio)),
      }));
    }
  }
  if (ds.rangedWeapons.length > 0) {
    return [{ weapon: ds.rangedWeapons[0], count: Math.max(1, liveUnit.currentModels) }];
  }
  return [];
}

/**
 * Step 3: Lists all eligible Guided units for a Spotted Target and computes
 * expected damage & hit rate BEFORE vs AFTER marking.
 * Includes Stealth Battlesuits (Forward Observers reroll 1s to hit & wound)
 * and Pathfinders (Target Uploaded: self-guided BS +1 and [IGNORES COVER]).
 */
export function evaluateGuidedUnitComparisons(
  battle: ActiveBattleState,
  roster: ArmyRoster,
  faction: FactionBaselineData,
  spot: FtggSpottedTarget
): GuidedUnitComparison[] {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const target = spot.targetProfile ?? DEFAULT_TARGET_PROFILE;

  const montkaActive = battle.selectedDetachmentIds.includes('tau-montka') && battle.round <= 3;
  const kauyonActive = battle.selectedDetachmentIds.includes('tau-kauyon') && battle.round >= 3;

  const extraGuidedKeywords: string[] = [];
  if (montkaActive) extraGuidedKeywords.push('LETHAL HITS');
  if (kauyonActive) extraGuidedKeywords.push('SUSTAINED HITS 1');

  const comparisons: GuidedUnitComparison[] = [];

  for (const lu of battle.liveUnits) {
    if (lu.attachedToInstanceId) continue;
    if (lu.deploymentStatus !== 'board' || lu.currentModels <= 0) continue;
    if (lu.embarkedInInstanceId) continue;
    const ds = unitMap.get(lu.unitId);
    if (!ds || !hasFtggArmyRule(ds)) continue;

    const isObserverSelf = lu.instanceId === spot.observerInstanceId;
    const isSelfTargetUploaded =
      isObserverSelf && (spot.isPathfinderSelfUpload || spot.observerUnitId === 'tau-pathfinders' || lu.unitId === 'tau-pathfinders');

    // Non-Pathfinder observers are excluded from Guided list; Pathfinders qualify via Target Uploaded
    if (isObserverSelf && !isSelfTargetUploaded) continue;

    const weapons = getEffectiveRangedWeapons(ds, lu, roster);
    if (weapons.length === 0) continue;

    let unmarkedDmg = 0;
    let guidedDmg = 0;
    let unmarkedKills = 0;
    let guidedKills = 0;
    let totalAtk = 0;
    let weightedUnmarkedHit = 0;
    let weightedGuidedHit = 0;

    const applyStealthReroll = !isSelfTargetUploaded && Boolean(spot.grantsRerollOnes);
    const applyMarkerlight = Boolean(spot.hasMarkerlight) || isSelfTargetUploaded;

    for (const { weapon, count } of weapons) {
      const baseInput = {
        weapon,
        weaponCount: count,
        targetToughness: target.toughness,
        targetSave: target.save,
        targetInvuln: target.invuln,
        targetWounds: target.wounds,
        targetModels: target.models,
        hasCover: target.hasCover,
        withinHalfRange: false,
        moved3OrLess: false,
      };

      const unmarked = calculateQuickAttack11e({
        ...baseInput,
        isGuided: false,
        observerHasMarkerlight: false,
        rerollHits: 'none',
        rerollWounds: 'none',
      });

      const guided = calculateQuickAttack11e({
        ...baseInput,
        isGuided: true,
        observerHasMarkerlight: applyMarkerlight,
        rerollHits: applyStealthReroll ? 'ones' : 'none',
        rerollWounds: applyStealthReroll ? 'ones' : 'none',
        extraKeywords: extraGuidedKeywords,
      });

      unmarkedDmg += unmarked.expectedDamage;
      guidedDmg += guided.expectedDamage;
      unmarkedKills += unmarked.expectedKills;
      guidedKills += guided.expectedKills;
      totalAtk += unmarked.expectedAttacks;
      weightedUnmarkedHit += unmarked.hitRatePct * unmarked.expectedAttacks;
      weightedGuidedHit += guided.hitRatePct * guided.expectedAttacks;
    }

    const unmarkedHitRatePct = totalAtk > 0 ? Number((weightedUnmarkedHit / totalAtk).toFixed(1)) : 0;
    const guidedHitRatePct = totalAtk > 0 ? Number((weightedGuidedHit / totalAtk).toFixed(1)) : 0;
    const damageDelta = Number((guidedDmg - unmarkedDmg).toFixed(2));
    const damageGainPct =
      unmarkedDmg > 0 ? Math.round(((guidedDmg - unmarkedDmg) / unmarkedDmg) * 100) : 0;

    const activeBuffLabels: string[] = [];
    if (isSelfTargetUploaded) {
      activeBuffLabels.push('目標已上傳：BS 改善 1');
      activeBuffLabels.push('[無視掩體]');
    } else {
      activeBuffLabels.push('引導：BS 改善 1');
      if (applyMarkerlight) activeBuffLabels.push('標記光：[無視掩體]');
      if (applyStealthReroll) activeBuffLabels.push('前線觀測：重擲命中/致傷 1');
    }
    if (montkaActive) activeBuffLabels.push('蒙特卡：[致命命中]');
    if (kauyonActive) activeBuffLabels.push('考雍：[連擊 1]');

    comparisons.push({
      unit: lu,
      isSelfTargetUploaded,
      weaponSummary: weapons
        .slice(0, 2)
        .map((w) => `${w.weapon.nameZh ?? w.weapon.nameEn}×${w.count}`)
        .join(' ＋ ') + (weapons.length > 2 ? ` 等${weapons.length}種` : ''),
      unmarkedHitRatePct,
      guidedHitRatePct,
      unmarkedDamage: Number(unmarkedDmg.toFixed(2)),
      guidedDamage: Number(guidedDmg.toFixed(2)),
      damageDelta,
      damageGainPct,
      unmarkedKills: Number(Math.min(target.models, unmarkedKills).toFixed(2)),
      guidedKills: Number(Math.min(target.models, guidedKills).toFixed(2)),
      activeBuffLabels,
    });
  }

  return comparisons.sort((a, b) => b.damageDelta - a.damageDelta);
}
