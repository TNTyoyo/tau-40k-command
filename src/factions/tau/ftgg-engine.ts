import { isLedUnitAlive } from '../../core/formation-engine.ts';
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
    labelZh: '星際戰士步兵 (T5 Sv3+ 2W×5)',
    defaultName: '星際戰士步兵小隊',
    profile: { toughness: 5, save: 3, wounds: 2, models: 5, hasCover: true },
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
  displayNameZh: string;
  attachedLeaderNames: string[];
  datasheet?: UnitDatasheet;
  eligible: boolean;
  blockedReasons: string[];
  hasMarkerlight: boolean;
  isDedicatedTransport: boolean;
  isStealthForwardObserver: boolean;
  isPathfinderTargetUploaded: boolean;
  alreadyObservedThisPhase: boolean;
}

export interface GuidedWeaponDisplay {
  weapon: WeaponProfile;
  count: number;
  baseBs: string;
  guidedBs: string;
  isAltProfile: boolean;
  ownerLabel?: string;
}

export interface GuidedUnitComparison {
  unit: LiveUnitState;
  displayNameZh: string;
  attachedLeaderNames: string[];
  isSelfTargetUploaded: boolean;
  bsSummaryZh: string;
  rangedWeapons: GuidedWeaponDisplay[];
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

export function improveBallisticSkill(skill: string): string {
  const trimmed = skill.trim();
  if (!trimmed || trimmed.toUpperCase() === 'N/A') return '自動';
  const m = trimmed.match(/^(\d)\+$/);
  if (!m) return trimmed;
  const base = parseInt(m[1], 10);
  return `${Math.max(2, base - 1)}+`;
}

/**
 * Assigns stable #1, #2 suffixes whenever 2+ top-level units share the same nameZh.
 */
export function buildNumberedUnitNameMap(topLevelUnits: LiveUnitState[]): Map<string, string> {
  const totals = new Map<string, number>();
  for (const lu of topLevelUnits) {
    totals.set(lu.nameZh, (totals.get(lu.nameZh) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  const map = new Map<string, string>();
  for (const lu of topLevelUnits) {
    const total = totals.get(lu.nameZh) ?? 1;
    if (total >= 2) {
      const idx = (seen.get(lu.nameZh) ?? 0) + 1;
      seen.set(lu.nameZh, idx);
      map.set(lu.instanceId, `${lu.nameZh} #${idx}`);
    } else {
      map.set(lu.instanceId, lu.nameZh);
    }
  }
  return map;
}

function getWeaponBaseStem(nameEn: string): string | null {
  const dashIdx = nameEn.indexOf(' - ');
  if (dashIdx > 0) return nameEn.slice(0, dashIdx).trim().toLowerCase();
  const parenMatch = nameEn.match(/^(.+?)\s*\((standard|overcharge|supercharge|focused|dispersed|emp|fusion)\)$/i);
  if (parenMatch) return parenMatch[1].trim().toLowerCase();
  return null;
}

function annotateAltProfiles(
  weapons: { weapon: WeaponProfile; count: number; ownerLabel?: string }[]
): GuidedWeaponDisplay[] {
  const stemCounts = new Map<string, number>();
  for (const item of weapons) {
    const stem = getWeaponBaseStem(item.weapon.nameEn);
    if (stem) {
      const key = `${item.ownerLabel ?? ''}::${stem}`;
      stemCounts.set(key, (stemCounts.get(key) ?? 0) + 1);
    }
  }

  return weapons.map(({ weapon, count, ownerLabel }) => {
    const stem = getWeaponBaseStem(weapon.nameEn);
    const isAltProfile = Boolean(
      stem && (stemCounts.get(`${ownerLabel ?? ''}::${stem}`) ?? 0) >= 2
    );
    const isTorrent =
      weapon.skill.trim().toUpperCase() === 'N/A' ||
      weapon.keywords.some((k) => k.toUpperCase() === 'TORRENT');
    const baseBs = isTorrent ? '自動' : weapon.skill;
    const guidedBs = isTorrent ? '自動' : improveBallisticSkill(weapon.skill);
    return {
      weapon,
      count,
      baseBs,
      guidedBs,
      isAltProfile,
      ownerLabel,
    };
  });
}

function summarizeBsShift(weapons: GuidedWeaponDisplay[]): string {
  const nonAuto = weapons.filter((w) => w.baseBs !== '自動' && /^\d\+$/.test(w.baseBs));
  if (nonAuto.length === 0) return '自動命中';
  const uniquePairs = Array.from(
    new Set(nonAuto.map((w) => `${w.baseBs}→${w.guidedBs}`))
  );
  if (uniquePairs.length === 1) {
    const [base, guided] = uniquePairs[0].split('→');
    return `BS ${base} → ${guided}`;
  }
  const primary = nonAuto[0];
  return `BS ${primary.baseBs} → ${primary.guidedBs}`;
}

/**
 * Checks whether a T'au Empire datasheet carries the "For the Greater Good" army rule.
 * Auxiliaries (KROOT / VESPID) and Fortifications do not carry FTGG; Ethereals DO have FTGG in 11e
 * (though a standalone Ethereal without a Gun Drone lacks ranged weapons and is blocked from observing).
 */
export function hasFtggArmyRule(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  if (ds.isFortification) return false;
  const upperKws = ds.keywords.map((k) => k.toUpperCase());
  if (upperKws.includes('AUXILIARY') || upperKws.includes('KROOT') || upperKws.includes('VESPID')) {
    return false;
  }
  return true;
}

/** FTGG bonus for one attack on a unit that was marked from the opponent's army list; null when there is none. */
export function getGuideForShot(
  battle: ActiveBattleState,
  attacker: LiveUnitState | undefined,
  attackerDatasheet: UnitDatasheet | undefined,
  targetInstanceId: string
): { ignoresCover: boolean } | null {
  const spots = battle.ftgg.spottedTargets;
  const spot = spots.find((s) => s.enemyInstanceId === targetInstanceId);
  if (!attacker || !spot || !hasFtggArmyRule(attackerDatasheet)) return null;
  const unitId = isLedUnitAlive(attacker, battle.liveUnits) ? attacker.attachedToInstanceId : attacker.instanceId;
  if (!spots.some((s) => s.observerInstanceId === unitId)) return { ignoresCover: spot.hasMarkerlight };
  // Observer units are not Guided, except Pathfinders shooting the unit they marked (Target Uploaded)
  return spot.observerInstanceId === unitId && spot.isPathfinderSelfUpload ? { ignoresCover: true } : null;
}

/**
 * Evaluates every top-level friendly unit (with attached Leaders merged into a single entry)
 * for Observer eligibility during the Shooting phase.
 * Uses a STATIC priority sort (independent of alreadyObservedThisPhase / hasShot) so clicking
 * an Observer button never causes buttons to jump/reorder!
 */
export function evaluateObserverCandidates(
  battle: ActiveBattleState,
  roster: ArmyRoster,
  faction: FactionBaselineData
): ObserverCandidate[] {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const rosterUnitMap = new Map(roster.units.map((ru) => [ru.instanceId, ru]));
  const alreadyObservedIds = new Set(battle.ftgg.spottedTargets.map((s) => s.observerInstanceId));

  // Group attached Leaders onto their Bodyguard unit so they appear as a single merged entry
  const attachedByBodyguard = new Map<string, LiveUnitState[]>();
  for (const lu of battle.liveUnits) {
    if (lu.attachedToInstanceId && lu.deploymentStatus !== 'destroyed') {
      const list = attachedByBodyguard.get(lu.attachedToInstanceId) ?? [];
      list.push(lu);
      attachedByBodyguard.set(lu.attachedToInstanceId, list);
    }
  }

  const topLevelUnits = battle.liveUnits.filter((lu) => !isLedUnitAlive(lu, battle.liveUnits));
  const numberedNameMap = buildNumberedUnitNameMap(topLevelUnits);

  const candidates = topLevelUnits.map((lu, originalIndex) => {
    const ds = unitMap.get(lu.unitId);
    const ru = rosterUnitMap.get(lu.instanceId);
    const attachedLeaders = attachedByBodyguard.get(lu.instanceId) ?? [];
    const attachedLeaderNames = attachedLeaders.map((l) => l.nameZh);
    const baseName = numberedNameMap.get(lu.instanceId) ?? lu.nameZh;
    const displayNameZh =
      attachedLeaderNames.length > 0
        ? `${baseName} ＋ ${attachedLeaderNames.join('、')}`
        : baseName;

    const synth = ds ? synthesizeUnitWithDrones(ds, ru?.selectedDrones ?? [], lu.maxModels) : null;
    let hasMarkerlight = synth?.effectiveKeywords.includes('MARKERLIGHT') ?? false;
    let hasAnyRangedWeapon = (synth?.mergedRangedWeapons.length ?? ds?.rangedWeapons.length ?? 0) > 0;

    // Inherit MARKERLIGHT and ranged eligibility from attached Leaders (e.g., Coldstar/Fireblade drones)
    for (const leader of attachedLeaders) {
      const lDs = unitMap.get(leader.unitId);
      const lRu = rosterUnitMap.get(leader.instanceId);
      if (!lDs) continue;
      const lSynth = synthesizeUnitWithDrones(lDs, lRu?.selectedDrones ?? [], leader.maxModels);
      if (lSynth.effectiveKeywords.includes('MARKERLIGHT')) hasMarkerlight = true;
      if (lSynth.mergedRangedWeapons.length > 0 || lDs.rangedWeapons.length > 0) {
        hasAnyRangedWeapon = true;
      }
    }

    const upperKws = ds?.keywords.map((k) => k.toUpperCase()) ?? [];
    const isEthereal = upperKws.includes('ETHEREAL');
    const isDedicatedTransport =
      ds?.role === 'Dedicated Transport' || upperKws.includes('DEDICATED TRANSPORT');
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
      blockedReasons.push('無「為了上上善道」規則（例：克魯特／胡蜂盟軍）');
    }
    if (!hasAnyRangedWeapon && hasFtggArmyRule(ds)) {
      blockedReasons.push(
        isEthereal
          ? '以太未配載遠程武器／槍機，無射擊觀測資格'
          : '未裝備遠程武器，無射擊觀測資格'
      );
    }
    if (alreadyObservedThisPhase) {
      blockedReasons.push('本階段已標記過目標');
    }

    return {
      originalIndex,
      candidate: {
        unit: lu,
        displayNameZh,
        attachedLeaderNames,
        datasheet: ds,
        eligible: blockedReasons.length === 0,
        blockedReasons,
        hasMarkerlight,
        isDedicatedTransport,
        isStealthForwardObserver,
        isPathfinderTargetUploaded,
        alreadyObservedThisPhase,
      } satisfies ObserverCandidate,
    };
  });

  // Static intrinsic priority sort ONLY (never depends on alreadyObservedThisPhase / hasShot -> zero button jumping!)
  return candidates
    .sort((a, b) => {
      const staticScore = (c: ObserverCandidate) => {
        if (!hasFtggArmyRule(c.datasheet)) return -100;
        let s = 0;
        if (c.isStealthForwardObserver) s += 50;
        if (c.isPathfinderTargetUploaded) s += 45;
        if (c.hasMarkerlight) s += 30;
        if (c.isDedicatedTransport) s -= 15;
        return s;
      };
      const diff = staticScore(b.candidate) - staticScore(a.candidate);
      return diff !== 0 ? diff : a.originalIndex - b.originalIndex;
    })
    .map((entry) => entry.candidate);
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
  roster: ArmyRoster,
  ownerLabel?: string
): { weapon: WeaponProfile; count: number; ownerLabel?: string }[] {
  const ru = roster.units.find((u) => u.instanceId === liveUnit.instanceId);
  if (ru) {
    const loadout = resolveUnitLoadout(ds, ru, roster.factionId);
    if (loadout.rangedWeapons.length > 0) {
      const ratio = liveUnit.maxModels > 0 ? liveUnit.currentModels / liveUnit.maxModels : 1;
      return loadout.rangedWeapons.map((entry) => ({
        weapon: entry.weapon,
        count: Math.max(1, Math.round(entry.equippedCount * ratio)),
        ownerLabel,
      }));
    }
  }
  if (ds.rangedWeapons.length > 0) {
    return [{ weapon: ds.rangedWeapons[0], count: Math.max(1, liveUnit.currentModels), ownerLabel }];
  }
  return [];
}

/**
 * Lists all eligible Guided units for a Spotted Target in stable roster order,
 * with numbered display names, tabletop BS thresholds, inline ranged weapon profiles,
 * and Stealth Forward Observers / Pathfinder Target Uploaded bonuses.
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

  const attachedByBodyguard = new Map<string, LiveUnitState[]>();
  for (const lu of battle.liveUnits) {
    if (lu.attachedToInstanceId && lu.deploymentStatus !== 'destroyed') {
      const list = attachedByBodyguard.get(lu.attachedToInstanceId) ?? [];
      list.push(lu);
      attachedByBodyguard.set(lu.attachedToInstanceId, list);
    }
  }

  const topLevelUnits = battle.liveUnits.filter((lu) => !isLedUnitAlive(lu, battle.liveUnits));
  const numberedNameMap = buildNumberedUnitNameMap(topLevelUnits);
  const comparisons: GuidedUnitComparison[] = [];

  for (const lu of topLevelUnits) {
    if (lu.deploymentStatus !== 'board' || lu.currentModels <= 0) continue;
    if (lu.embarkedInInstanceId) continue;
    const ds = unitMap.get(lu.unitId);
    if (!ds || !hasFtggArmyRule(ds)) continue;

    const attachedLeaders = attachedByBodyguard.get(lu.instanceId) ?? [];
    const attachedLeaderNames = attachedLeaders.map((l) => l.nameZh);
    const baseName = numberedNameMap.get(lu.instanceId) ?? lu.nameZh;
    const displayNameZh =
      attachedLeaderNames.length > 0
        ? `${baseName} ＋ ${attachedLeaderNames.join('、')}`
        : baseName;

    const isObserverSelf = lu.instanceId === spot.observerInstanceId;
    const isSelfTargetUploaded =
      isObserverSelf && (spot.isPathfinderSelfUpload || spot.observerUnitId === 'tau-pathfinders' || lu.unitId === 'tau-pathfinders');

    // Non-Pathfinder observers are excluded from Guided list; Pathfinders qualify via Target Uploaded
    if (isObserverSelf && !isSelfTargetUploaded) continue;

    const weapons = [...getEffectiveRangedWeapons(ds, lu, roster)];
    for (const leader of attachedLeaders) {
      const lDs = unitMap.get(leader.unitId);
      if (lDs) {
        weapons.push(...getEffectiveRangedWeapons(lDs, leader, roster, leader.nameZh));
      }
    }
    if (weapons.length === 0) continue;

    const annotatedWeapons = annotateAltProfiles(weapons);
    const bsSummaryZh = summarizeBsShift(annotatedWeapons);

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
      displayNameZh,
      attachedLeaderNames,
      isSelfTargetUploaded,
      bsSummaryZh,
      rangedWeapons: annotatedWeapons,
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

  // Keep deterministic roster order so Step ② unit buttons never jump when toggling shots
  return comparisons;
}
