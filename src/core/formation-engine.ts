import type {
  ActiveBattleState,
  ArmyRoster,
  Detachment,
  Enhancement,
  FactionBaselineData,
  LiveUnitState,
  TransportMultiSlotRule,
  UnitDatasheet,
  UnitOpeningFormation,
} from '../types/schema.ts';

export interface BodyguardAttachmentOption {
  bodyguard: LiveUnitState;
  displayName: string;
  canAttach: boolean;
  disabledReason?: string;
}

export interface TransportLoadState {
  transport: LiveUnitState;
  capacity: number;
  usedSlots: number;
  remainingSlots: number;
  passengerCount: number;
  summaryZh?: string;
}

export interface TransportEmbarkOption {
  transport: LiveUnitState;
  displayName: string;
  capacity: number;
  usedSlots: number;
  remainingSlots: number;
  neededSlots: number;
  canFit: boolean;
  disabledReason?: string;
}

export interface DeepStrikeCheckResult {
  eligible: boolean;
  sourceNoteZh?: string;
}

export interface FormationUpdateResult {
  units: LiveUnitState[];
  noticeZh?: string;
}

/**
 * Collects all uppercase keywords (datasheet keywords + factionKeywords) for matching.
 */
export function getUnitAllKeywords(ds?: UnitDatasheet): Set<string> {
  if (!ds) return new Set();
  return new Set(
    [...(ds.keywords ?? []), ...(ds.factionKeywords ?? [])].map((k) => k.trim().toUpperCase())
  );
}

/**
 * Returns true if the unit datasheet is an 11th Edition Support Character
 * (can co-attach alongside 1 regular Leader).
 */
export function isSupportCharacter(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  if (ds.isSupportLeader) return true;
  return ds.keywords.some((k) => k.trim().toUpperCase() === 'SUPPORT');
}

/**
 * Returns true if the unit datasheet is a Leader (Character / Epic Hero with non-empty leaderTargets).
 */
export function isLeaderDatasheet(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  const isChar =
    ds.role === 'Character' ||
    ds.role === 'Epic Hero' ||
    ds.keywords.some((k) => k.trim().toUpperCase() === 'CHARACTER');
  return isChar && (ds.leaderTargets?.length ?? 0) > 0;
}

/** True while a Leader or Support still has a living unit around it; afterwards it stands on its own. */
export function isLedUnitAlive(unit: LiveUnitState, allUnits: LiveUnitState[]): boolean {
  if (!unit.attachedToInstanceId) return false;
  const bodyguard = allUnits.find((u) => u.instanceId === unit.attachedToInstanceId);
  return Boolean(bodyguard && bodyguard.currentModels > 0 && bodyguard.deploymentStatus !== 'destroyed');
}

/**
 * Assigns `#1`, `#2`, ... suffixes when multiple unit instances share the same datasheet unitId.
 * A name that already carries its number is kept as it is.
 */
export function buildInstanceDisplayLabels(liveUnits: LiveUnitState[]): Map<string, string> {
  const totals = new Map<string, number>();
  for (const u of liveUnits) {
    totals.set(u.unitId, (totals.get(u.unitId) ?? 0) + 1);
  }
  const seen = new Map<string, number>();
  const labels = new Map<string, string>();
  for (const u of liveUnits) {
    const count = totals.get(u.unitId) ?? 1;
    if (count > 1) {
      const idx = (seen.get(u.unitId) ?? 0) + 1;
      seen.set(u.unitId, idx);
      labels.set(u.instanceId, / #\d+$/.test(u.nameZh) ? u.nameZh : `${u.nameZh} #${idx}`);
    } else {
      labels.set(u.instanceId, u.nameZh);
    }
  }
  return labels;
}

/** Writes the `#1`, `#2` numbers into the unit names, so every battle screen and log tells copies apart. */
export function withUnitNumbers(liveUnits: LiveUnitState[]): LiveUnitState[] {
  const labels = buildInstanceDisplayLabels(liveUnits);
  return liveUnits.map((u) => ({ ...u, nameZh: labels.get(u.instanceId) ?? u.nameZh }));
}

/** Numbers both armies of a battle that was saved before copies carried their number. */
export function numberBattleUnits(battle: ActiveBattleState): ActiveBattleState {
  const { players } = battle;
  return {
    ...battle,
    liveUnits: withUnitNumbers(battle.liveUnits),
    ...(players
      ? {
          players: {
            A: { ...players.A, liveUnits: withUnitNumbers(players.A.liveUnits) },
            B: { ...players.B, liveUnits: withUnitNumbers(players.B.liveUnits) },
          },
        }
      : {}),
  };
}

/**
 * Returns the Bodyguard plus all Leaders currently attached to it (or `[unit]` if standalone).
 */
export function getAttachedUnitGroup(
  topLevelUnit: LiveUnitState,
  allUnits: LiveUnitState[]
): LiveUnitState[] {
  const attachedLeaders = allUnits.filter(
    (u) => u.attachedToInstanceId === topLevelUnit.instanceId && u.instanceId !== topLevelUnit.instanceId
  );
  return [topLevelUnit, ...attachedLeaders];
}

/**
 * 指揮階段要不要測戰鬥震懾：剩一半「或以下」就要測（官方核心規則 01.02.01、01.02.04、08.03）。
 * 有領袖的合編單位合起來算一隊；護衛全滅後，剩下的領袖仍照整隊的起始人數算。
 */
export function isAtOrBelowHalfStrength(unit: LiveUnitState, allUnits: LiveUnitState[]): boolean {
  if (unit.deploymentStatus === 'destroyed' || unit.currentModels <= 0) return false;
  const root = allUnits.find((u) => u.instanceId === unit.attachedToInstanceId) ?? unit;
  const group = getAttachedUnitGroup(root, allUnits);
  const start = group.reduce((n, u) => n + u.maxModels, 0);
  if (start === 1) return unit.currentModelWounds <= unit.woundsPerModel / 2;
  return group.reduce((n, u) => n + (u.deploymentStatus === 'destroyed' ? 0 : u.currentModels), 0) <= start / 2;
}

/** 這個指揮階段要擲震懾的部隊：剩一半以下，或還在震懾中；預備隊也要測，合編單位只列一次。 */
export function getBattleShockTests(units: LiveUnitState[]): LiveUnitState[] {
  return units.filter(
    (u) =>
      u.deploymentStatus !== 'destroyed' &&
      u.currentModels > 0 &&
      !isLedUnitAlive(u, units) &&
      (u.isBattleShocked || isAtOrBelowHalfStrength(u, units))
  );
}

/**
 * Evaluates all Bodyguard units in the roster that match a Leader's 11e `leaderTargets`,
 * enforcing 11e anti-duplicate attachment rules (1 Leader + 1 Support, plus explicit dualLeaderRule exceptions).
 */
export function getEligibleBodyguardOptions(
  leader: LiveUnitState,
  allUnits: LiveUnitState[],
  unitMap: Map<string, UnitDatasheet>,
  displayLabels?: Map<string, string>
): BodyguardAttachmentOption[] {
  const leaderDs = unitMap.get(leader.unitId);
  if (!isLeaderDatasheet(leaderDs) || !leaderDs?.leaderTargets?.length) {
    return [];
  }

  const labels = displayLabels ?? buildInstanceDisplayLabels(allUnits);
  const targetSet = new Set(leaderDs.leaderTargets);
  const leaderIsSupport = isSupportCharacter(leaderDs);
  const leaderKws = getUnitAllKeywords(leaderDs);

  const candidates = allUnits.filter(
    (u) =>
      u.instanceId !== leader.instanceId &&
      u.role !== 'Character' &&
      u.role !== 'Epic Hero' &&
      targetSet.has(u.unitId)
  );

  return candidates.map((bg) => {
    const bgDs = unitMap.get(bg.unitId);
    const bgDisplay = labels.get(bg.instanceId) ?? bg.nameZh;

    // Leaders OTHER than the current one already attached to this bodyguard
    const otherAttached = allUnits.filter(
      (u) => u.attachedToInstanceId === bg.instanceId && u.instanceId !== leader.instanceId
    );
    const otherSupports = otherAttached.filter((u) => isSupportCharacter(unitMap.get(u.unitId)));
    const otherRegulars = otherAttached.filter((u) => !isSupportCharacter(unitMap.get(u.unitId)));

    if (leaderIsSupport) {
      if (otherSupports.length > 0) {
        const existingName = labels.get(otherSupports[0].instanceId) ?? otherSupports[0].nameZh;
        return {
          bodyguard: bg,
          displayName: bgDisplay,
          canAttach: false,
          disabledReason: `已有支援角色（${existingName}）`,
        };
      }
      return { bodyguard: bg, displayName: bgDisplay, canAttach: true };
    }

    // Regular Leader slot check
    const dualRule = bgDs?.dualLeaderRule;
    let maxRegularLeaders = 1;
    if (dualRule && bg.maxModels >= dualRule.minModels) {
      maxRegularLeaders = dualRule.maxRegularLeaders;
    }

    if (otherRegulars.length >= maxRegularLeaders) {
      const existingNames = otherRegulars
        .map((u) => labels.get(u.instanceId) ?? u.nameZh)
        .join('＋');
      return {
        bodyguard: bg,
        displayName: bgDisplay,
        canAttach: false,
        disabledReason: `已有領袖（${existingNames}）`,
      };
    }

    // Dual-leader extra constraints (only when adding a 2nd regular leader)
    if (otherRegulars.length > 0 && dualRule && bg.maxModels >= dualRule.minModels) {
      if (dualRule.requiresDistinctUnitIds && otherRegulars.some((u) => u.unitId === leader.unitId)) {
        return {
          bodyguard: bg,
          displayName: bgDisplay,
          canAttach: false,
          disabledReason: '不可重複附掛同名領袖',
        };
      }
      if (dualRule.requiredKeyword) {
        const reqKw = dualRule.requiredKeyword.toUpperCase();
        const allHaveReq =
          leaderKws.has(reqKw) &&
          otherRegulars.every((u) => getUnitAllKeywords(unitMap.get(u.unitId)).has(reqKw));
        if (!allHaveReq) {
          return {
            bodyguard: bg,
            displayName: bgDisplay,
            canAttach: false,
            disabledReason: `雙領袖須皆具 ${dualRule.requiredKeyword}`,
          };
        }
      }
      if (dualRule.requiresAtLeastOneKeyword) {
        const reqKw = dualRule.requiresAtLeastOneKeyword.toUpperCase();
        const hasReq =
          leaderKws.has(reqKw) ||
          otherRegulars.some((u) => getUnitAllKeywords(unitMap.get(u.unitId)).has(reqKw));
        if (!hasReq) {
          return {
            bodyguard: bg,
            displayName: bgDisplay,
            canAttach: false,
            disabledReason: `20 模雙領袖須含 1 名 ${dualRule.requiresAtLeastOneKeyword}`,
          };
        }
      }
    }

    return { bodyguard: bg, displayName: bgDisplay, canAttach: true };
  });
}

/**
 * Returns effective transport capacity (accounting for model-count overrides such as Tidewall Shieldline Defence Platform).
 */
export function getTransportCapacity(transport: LiveUnitState, transportDs?: UnitDatasheet): number {
  if (!transportDs) return 0;
  const rules = transportDs.transportRules;
  if (rules) {
    const override = rules.capacityByModelCount?.[transport.maxModels];
    return override ?? rules.capacity;
  }
  return transportDs.transportCapacity ?? 0;
}

function findMatchingMultiSlotRule(
  unit: LiveUnitState,
  unitDs: UnitDatasheet | undefined,
  transportDs: UnitDatasheet | undefined
): TransportMultiSlotRule | undefined {
  const rules = transportDs?.transportRules?.multiSlotRules;
  if (!rules?.length || !unitDs) return undefined;
  const kws = getUnitAllKeywords(unitDs);
  let best: TransportMultiSlotRule | undefined;
  for (const r of rules) {
    const matchesUnit = Boolean(r.unitId && r.unitId === unit.unitId);
    const matchesKw = Boolean(r.keyword && kws.has(r.keyword.toUpperCase()));
    if (matchesUnit || matchesKw) {
      if (!best || r.slotsPerModel > best.slotsPerModel) {
        best = r;
      }
    }
  }
  return best;
}

/**
 * Returns how many transport slots a single LiveUnitState occupies inside a given Transport.
 */
export function getUnitSlotsInTransport(
  unit: LiveUnitState,
  unitDs: UnitDatasheet | undefined,
  transportDs: UnitDatasheet | undefined
): number {
  const multi = findMatchingMultiSlotRule(unit, unitDs, transportDs);
  const perModel = multi?.slotsPerModel ?? 1;
  return unit.maxModels * perModel;
}

/**
 * Checks whether a single unit satisfies a transport's 11e allowed/excluded keyword & unitId rules.
 */
export function canSingleUnitEmbarkInTransport(
  unit: LiveUnitState,
  unitDs: UnitDatasheet | undefined,
  transport: LiveUnitState,
  transportDs: UnitDatasheet | undefined
): boolean {
  if (!unitDs || !transportDs) return false;
  if (unit.instanceId === transport.instanceId) return false;
  const capacity = getTransportCapacity(transport, transportDs);
  if (capacity <= 0) return false;

  const passengerKws = getUnitAllKeywords(unitDs);
  // Transports & Fortifications cannot embark inside another Transport
  if (passengerKws.has('TRANSPORT') || passengerKws.has('FORTIFICATION')) {
    return false;
  }

  const rules = transportDs.transportRules;
  if (!rules) {
    // Fallback if a custom datasheet lacks transportRules: INFANTRY only
    return passengerKws.has('INFANTRY');
  }

  if (rules.excludedUnitIds?.includes(unit.unitId)) {
    return false;
  }
  if (rules.excludedKeywords?.some((kw) => passengerKws.has(kw.trim().toUpperCase()))) {
    return false;
  }
  return rules.allowedKeywords.some((group) =>
    group.every((req) => passengerKws.has(req.trim().toUpperCase()))
  );
}

/**
 * Computes current load progress for a Transport across all embarked units.
 */
export function getTransportLoadState(
  transport: LiveUnitState,
  allUnits: LiveUnitState[],
  unitMap: Map<string, UnitDatasheet>
): TransportLoadState {
  const transportDs = unitMap.get(transport.unitId);
  const capacity = getTransportCapacity(transport, transportDs);
  const embarkedUnits = allUnits.filter(
    (u) => u.embarkedInInstanceId === transport.instanceId && u.deploymentStatus === 'board'
  );
  const usedSlots = embarkedUnits.reduce(
    (sum, u) => sum + getUnitSlotsInTransport(u, unitMap.get(u.unitId), transportDs),
    0
  );
  return {
    transport,
    capacity,
    usedSlots,
    remainingSlots: Math.max(0, capacity - usedSlots),
    passengerCount: embarkedUnits.filter((u) => !u.attachedToInstanceId).length,
    summaryZh: transportDs?.transportRules?.summaryZh,
  };
}

/**
 * Returns ONLY transports that the unit (together with all its attached Leaders) is legally eligible
 * to embark in by keyword rules, along with live capacity/fit status so overflowing options can be disabled.
 * If this returns `[]`, the UI should hide the embark dropdown completely!
 */
export function getTransportOptionsForUnit(
  topLevelUnit: LiveUnitState,
  allUnits: LiveUnitState[],
  unitMap: Map<string, UnitDatasheet>,
  displayLabels?: Map<string, string>
): TransportEmbarkOption[] {
  // Attached Leaders follow their Bodyguard automatically; no separate embark selector
  if (topLevelUnit.attachedToInstanceId) return [];

  const labels = displayLabels ?? buildInstanceDisplayLabels(allUnits);
  const group = getAttachedUnitGroup(topLevelUnit, allUnits);
  const groupIds = new Set(group.map((u) => u.instanceId));

  const boardTransports = allUnits.filter(
    (u) =>
      u.instanceId !== topLevelUnit.instanceId &&
      u.deploymentStatus === 'board' &&
      getTransportCapacity(u, unitMap.get(u.unitId)) > 0
  );

  const options: TransportEmbarkOption[] = [];

  for (const tr of boardTransports) {
    const trDs = unitMap.get(tr.unitId);
    // Every member of the attached unit (Bodyguard + attached Leaders) must satisfy keyword rules
    const allEligible = group.every((m) =>
      canSingleUnitEmbarkInTransport(m, unitMap.get(m.unitId), tr, trDs)
    );
    if (!allEligible) continue;

    const capacity = getTransportCapacity(tr, trDs);
    const neededSlots = group.reduce(
      (sum, m) => sum + getUnitSlotsInTransport(m, unitMap.get(m.unitId), trDs),
      0
    );

    const otherEmbarked = allUnits.filter(
      (u) =>
        u.embarkedInInstanceId === tr.instanceId &&
        u.deploymentStatus === 'board' &&
        !groupIds.has(u.instanceId)
    );
    const usedByOthers = otherEmbarked.reduce(
      (sum, u) => sum + getUnitSlotsInTransport(u, unitMap.get(u.unitId), trDs),
      0
    );
    const totalCurrentlyUsed =
      usedByOthers + (topLevelUnit.embarkedInInstanceId === tr.instanceId ? neededSlots : 0);
    const remainingSlots = Math.max(0, capacity - usedByOthers);

    // Check maxUnits constraints on multiSlotRules (e.g., Orion max 1 DREADNOUGHT)
    let maxUnitBlockedReason: string | undefined;
    for (const m of group) {
      const rule = findMatchingMultiSlotRule(m, unitMap.get(m.unitId), trDs);
      if (rule?.maxUnits) {
        const existingMatching = otherEmbarked.filter((o) => {
          const oRule = findMatchingMultiSlotRule(o, unitMap.get(o.unitId), trDs);
          return oRule && oRule.keyword === rule.keyword && oRule.unitId === rule.unitId;
        }).length;
        if (existingMatching >= rule.maxUnits) {
          maxUnitBlockedReason = `已達上限（${rule.labelZh ?? `限 ${rule.maxUnits} 隊`}）`;
          break;
        }
      }
    }

    const canFit = !maxUnitBlockedReason && neededSlots <= remainingSlots;
    const disabledReason =
      maxUnitBlockedReason ??
      (!canFit ? `容量不足（需 ${neededSlots} 格，剩 ${remainingSlots} 格）` : undefined);

    options.push({
      transport: tr,
      displayName: labels.get(tr.instanceId) ?? tr.nameZh,
      capacity,
      usedSlots: totalCurrentlyUsed,
      remainingSlots,
      neededSlots,
      canFit,
      disabledReason,
    });
  }

  return options;
}

/**
 * Checks whether a single datasheet inherently has the Deep Strike core ability.
 * Deliberately ignores unrelated abilities that merely mention "Deep Strike" in body text (e.g. Orca Dropship).
 */
export function hasIntrinsicDeepStrike(ds?: UnitDatasheet): boolean {
  if (!ds) return false;
  if (ds.preGameTags?.some((t) => /^deep[\s_-]*strike$/i.test(t.trim()))) return true;
  if (ds.keywords.some((k) => k.trim().toUpperCase() === 'DEEP STRIKE')) return true;
  if (ds.abilities.some((a) => a.nameEn.toLowerCase().includes('deep strike'))) return true;
  return false;
}

function buildEnhancementMap(faction?: FactionBaselineData): Map<string, Enhancement> {
  const map = new Map<string, Enhancement>();
  if (!faction) return map;
  for (const det of faction.detachments) {
    for (const enh of det.enhancements ?? []) {
      map.set(enh.id, enh);
    }
  }
  return map;
}

function getLiveUnitEnhancement(
  unit: LiveUnitState,
  enhMap: Map<string, Enhancement>,
  roster?: ArmyRoster | null
): Enhancement | undefined {
  const enhId =
    unit.enhancementId ?? roster?.units.find((ru) => ru.instanceId === unit.instanceId)?.enhancementId;
  return enhId ? enhMap.get(enhId) : undefined;
}

function doesEnhancementGrantUnitDeepStrike(enh?: Enhancement): boolean {
  if (!enh) return false;
  if (enh.grantsUnitDeepStrike) return true;
  return /models in the bearer's.*unit have.*deep strike/i.test(enh.textEn ?? '');
}

/** Selected detachments whose rule gives Deep Strike to some datasheets. */
export function getDeepStrikeDetachments(faction?: FactionBaselineData, roster?: ArmyRoster | null): Detachment[] {
  const picked = roster?.selectedDetachmentIds ?? [];
  return (faction?.detachments ?? []).filter((d) => d.grantsDeepStrikeToUnitIds && picked.includes(d.id));
}

/**
 * Evaluates whether a top-level unit (including all attached Leaders and equipped Enhancements)
 * is legally eligible to deploy via Deep Strike in 11th Edition.
 */
export function evaluateDeepStrikeEligibility(
  unit: LiveUnitState,
  allUnits: LiveUnitState[],
  unitMap: Map<string, UnitDatasheet>,
  faction?: FactionBaselineData,
  roster?: ArmyRoster | null
): DeepStrikeCheckResult {
  const enhMap = buildEnhancementMap(faction);
  const group = unit.attachedToInstanceId ? [unit] : getAttachedUnitGroup(unit, allUnits);

  // 1. Check if any member in the attached group carries an Enhancement granting Deep Strike to the unit (e.g. Tellyporta Boss)
  for (const m of group) {
    const enh = getLiveUnitEnhancement(m, enhMap, roster);
    if (doesEnhancementGrantUnitDeepStrike(enh)) {
      const ds = unitMap.get(unit.unitId);
      // Tellyporta Boss specifies non-VEHICLE unit
      if (enh?.id === 'enh-ork-tellyporta-boss' && ds?.keywords.includes('VEHICLE')) {
        continue;
      }
      return {
        eligible: true,
        sourceNoteZh: `強化賦予深打（${enh?.nameZh ?? enh?.nameEn}）`,
      };
    }
  }

  // 2. Check army-wide enhancement granting Deep Strike to specific datasheets (e.g. T'au Student of Kauyon -> Kroot)
  if (roster) {
    for (const ru of roster.units) {
      const enh = ru.enhancementId ? enhMap.get(ru.enhancementId) : undefined;
      if (enh?.grantsDeepStrikeToUnitIds?.includes(unit.unitId)) {
        return {
          eligible: true,
          sourceNoteZh: `強化賦予深打（${enh.nameZh ?? enh.nameEn}）`,
        };
      }
    }
  }

  // 3. Otherwise EVERY unit in the attached group must individually possess Deep Strike
  // (on its own datasheet, or granted by a selected detachment's rule)
  const grantingDetachments = getDeepStrikeDetachments(faction, roster);
  const sources = group.map((m) =>
    hasIntrinsicDeepStrike(unitMap.get(m.unitId))
      ? 'own'
      : grantingDetachments.find((d) => d.grantsDeepStrikeToUnitIds!.includes(m.unitId))
  );
  if (sources.every(Boolean)) {
    const det = sources.find((s) => s !== 'own') as Detachment | undefined;
    return det
      ? { eligible: true, sourceNoteZh: `分遣隊賦予深打（${det.nameZh ?? det.nameEn}）` }
      : { eligible: true };
  }

  return { eligible: false };
}

/**
 * Applies a Leader attachment/detachment change while enforcing:
 * - Strict 11e leaderTargets + anti-duplicate rules
 * - Automatic Leader -> Bodyguard deploymentStatus & embarkation sync
 * - Automatic transport capacity / eligibility safety check
 * - Automatic Deep Strike validity safety check
 */
export function applyLeaderAttachmentChange(
  allUnits: LiveUnitState[],
  leaderInstanceId: string,
  targetBodyguardInstanceId: string | undefined,
  unitMap: Map<string, UnitDatasheet>,
  faction?: FactionBaselineData,
  roster?: ArmyRoster | null
): FormationUpdateResult {
  const leader = allUnits.find((u) => u.instanceId === leaderInstanceId);
  if (!leader) return { units: allUnits };

  const previousBodyguardId = leader.attachedToInstanceId;
  const notices: string[] = [];

  // Validate attachment if attaching to a bodyguard
  if (targetBodyguardInstanceId) {
    const options = getEligibleBodyguardOptions(leader, allUnits, unitMap);
    const chosen = options.find((o) => o.bodyguard.instanceId === targetBodyguardInstanceId);
    if (!chosen || !chosen.canAttach) {
      return {
        units: allUnits,
        noticeZh: chosen?.disabledReason ?? '此小隊不符合該領袖的 11 版可附掛名單',
      };
    }
  }

  let next = allUnits.map((u) => {
    if (u.instanceId !== leaderInstanceId) return u;
    if (!targetBodyguardInstanceId) {
      // Detaching -> independent unit on board (keep strategic-reserves, or deep-strike only if leader itself has Deep Strike)
      const soloDs = evaluateDeepStrikeEligibility(
        { ...u, attachedToInstanceId: undefined, embarkedInInstanceId: undefined },
        allUnits,
        unitMap,
        faction,
        roster
      );
      const nextStatus =
        u.deploymentStatus === 'deep-strike' && !soloDs.eligible ? 'board' : u.deploymentStatus;
      return {
        ...u,
        attachedToInstanceId: undefined,
        embarkedInInstanceId: undefined,
        deploymentStatus: nextStatus,
      };
    }

    const bg = allUnits.find((b) => b.instanceId === targetBodyguardInstanceId)!;
    return {
      ...u,
      attachedToInstanceId: bg.instanceId,
      deploymentStatus: bg.deploymentStatus,
      embarkedInInstanceId: bg.embarkedInInstanceId,
    };
  });

  // If detaching from a previous bodyguard, check if that former bodyguard lost enhancement-granted Deep Strike
  if (previousBodyguardId && previousBodyguardId !== targetBodyguardInstanceId) {
    const prevBg = next.find((u) => u.instanceId === previousBodyguardId);
    if (prevBg && prevBg.deploymentStatus === 'deep-strike') {
      const dsCheck = evaluateDeepStrikeEligibility(prevBg, next, unitMap, faction, roster);
      if (!dsCheck.eligible) {
        const groupIds = new Set(getAttachedUnitGroup(prevBg, next).map((u) => u.instanceId));
        next = next.map((u) =>
          groupIds.has(u.instanceId) ? { ...u, deploymentStatus: 'board' } : u
        );
        notices.push(`「${prevBg.nameZh}」因領袖解除附掛而不再具備深打資格，已自動改回場上部署`);
      }
    }
  }

  // If attaching to a bodyguard, validate combined group's transport & Deep Strike eligibility
  if (targetBodyguardInstanceId) {
    const bg = next.find((u) => u.instanceId === targetBodyguardInstanceId)!;
    const groupIds = new Set(getAttachedUnitGroup(bg, next).map((u) => u.instanceId));

    if (bg.embarkedInInstanceId) {
      const opts = getTransportOptionsForUnit(bg, next, unitMap);
      const currentTrOpt = opts.find((o) => o.transport.instanceId === bg.embarkedInInstanceId);
      if (!currentTrOpt || !currentTrOpt.canFit) {
        next = next.map((u) =>
          groupIds.has(u.instanceId) ? { ...u, embarkedInInstanceId: undefined } : u
        );
        notices.push(
          currentTrOpt?.disabledReason
            ? `附掛後「${bg.nameZh}」${currentTrOpt.disabledReason}，已自動改回徒步部署`
            : `領袖「${leader.nameZh}」不符合原運輸車搭載資格，已將該合編單位自動改回徒步部署`
        );
      }
    }

    if (bg.deploymentStatus === 'deep-strike') {
      const dsCheck = evaluateDeepStrikeEligibility(bg, next, unitMap, faction, roster);
      if (!dsCheck.eligible) {
        next = next.map((u) =>
          groupIds.has(u.instanceId) ? { ...u, deploymentStatus: 'board' } : u
        );
        notices.push(
          `領袖「${leader.nameZh}」不具備深打能力，已將「${bg.nameZh}」合編單位自動改回場上部署`
        );
      }
    }
  }

  return {
    units: next,
    noticeZh: notices.length > 0 ? notices.join('；') : undefined,
  };
}

/**
 * Updates deploymentStatus on a top-level unit AND automatically syncs all attached Leaders.
 * Also guards against illegal Deep Strike and disembarks passengers if a Transport leaves the board.
 */
export function applyUnitDeploymentStatusChange(
  allUnits: LiveUnitState[],
  instanceId: string,
  nextStatus: 'board' | 'strategic-reserves' | 'deep-strike',
  unitMap: Map<string, UnitDatasheet>,
  faction?: FactionBaselineData,
  roster?: ArmyRoster | null
): FormationUpdateResult {
  const target = allUnits.find((u) => u.instanceId === instanceId);
  if (!target || target.attachedToInstanceId) return { units: allUnits };

  if (nextStatus === 'deep-strike') {
    const dsCheck = evaluateDeepStrikeEligibility(target, allUnits, unitMap, faction, roster);
    if (!dsCheck.eligible) {
      return {
        units: allUnits,
        noticeZh: `「${target.nameZh}」不具備深打 (Deep Strike) 能力`,
      };
    }
  }

  const groupIds = new Set(getAttachedUnitGroup(target, allUnits).map((u) => u.instanceId));
  let disembarkedCount = 0;

  const next = allUnits.map((u) => {
    if (groupIds.has(u.instanceId)) {
      return {
        ...u,
        deploymentStatus: nextStatus,
        ...(nextStatus !== 'board' ? { embarkedInInstanceId: undefined } : {}),
      };
    }
    // If this unit is a Transport moving off-board, disembark its passengers cleanly
    if (nextStatus !== 'board' && u.embarkedInInstanceId === instanceId) {
      disembarkedCount += 1;
      return { ...u, embarkedInInstanceId: undefined };
    }
    return u;
  });

  return {
    units: next,
    noticeZh:
      disembarkedCount > 0
        ? `「${target.nameZh}」移入預備隊，車內單位已自動改回徒步部署`
        : undefined,
  };
}

/**
 * Embarks or disembarks a top-level unit (plus all its attached Leaders) with strict
 * 11e transport keyword & capacity enforcement.
 */
export function applyUnitEmbarkChange(
  allUnits: LiveUnitState[],
  instanceId: string,
  transportInstanceId: string | undefined,
  unitMap: Map<string, UnitDatasheet>
): FormationUpdateResult {
  const target = allUnits.find((u) => u.instanceId === instanceId);
  if (!target || target.attachedToInstanceId) return { units: allUnits };

  const groupIds = new Set(getAttachedUnitGroup(target, allUnits).map((u) => u.instanceId));

  if (!transportInstanceId) {
    return {
      units: allUnits.map((u) =>
        groupIds.has(u.instanceId) ? { ...u, embarkedInInstanceId: undefined } : u
      ),
    };
  }

  const options = getTransportOptionsForUnit(target, allUnits, unitMap);
  const chosen = options.find((o) => o.transport.instanceId === transportInstanceId);
  if (!chosen || !chosen.canFit) {
    return {
      units: allUnits,
      noticeZh: chosen?.disabledReason ?? '此單位不符合該運輸載具的 11 版搭載資格',
    };
  }

  return {
    units: allUnits.map((u) =>
      groupIds.has(u.instanceId)
        ? { ...u, deploymentStatus: 'board', embarkedInInstanceId: transportInstanceId }
        : u
    ),
  };
}

/** Step 4 of the setup wizard: who leads whom, who rides in what, who starts off the table. */
export function captureOpeningFormation(units: LiveUnitState[]): UnitOpeningFormation[] {
  return units.map((u) => ({
    id: u.instanceId,
    ...(u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
      ? { reserve: u.deploymentStatus }
      : {}),
    ...(u.embarkedInInstanceId ? { transportId: u.embarkedInInstanceId } : {}),
    ...(u.attachedToInstanceId ? { leadsId: u.attachedToInstanceId } : {}),
  }));
}

/** Units the formation does not know (added to the list since) keep their default start. */
export function applyOpeningFormation(
  units: LiveUnitState[],
  formation: UnitOpeningFormation[] | undefined
): LiveUnitState[] {
  if (!formation) return units;
  const ids = new Set(units.map((u) => u.instanceId));
  const byId = new Map(formation.map((f) => [f.id, f]));
  const known = (id?: string) => (id && ids.has(id) ? id : undefined);
  return units.map((u) => {
    const f = byId.get(u.instanceId);
    if (!f) return u;
    return {
      ...u,
      deploymentStatus: f.reserve ?? 'board',
      embarkedInInstanceId: known(f.transportId),
      attachedToInstanceId: known(f.leadsId),
    };
  });
}
