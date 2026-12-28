import { LessonLink } from '../Learn/LessonLink.tsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { describeEstimateZh, estimateLosses, getDamageDistribution } from '../../core/damage-estimate.ts';
import { getFeelNoPain, removeIgnoredWounds } from '../../core/feel-no-pain.ts';
import { ArrowLeft, ArrowRight, CheckCircle2, Crosshair, Swords, X } from 'lucide-react';
import { applyEnhancementStats, findEnhancement } from '../../core/enhancement-stats.ts';
import { getRollReminders } from '../../core/roll-reminders.ts';
import { applyAttacksToGroup } from '../../core/battle-engine.ts';
import { buildDiceCoachPlan, getDamageRange, scaleWeaponCountToSurvivors, TARGET_PRESETS, type DiceCoachInput } from '../../core/dice-coach.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { getAttachedUnitGroup, isLedUnitAlive } from '../../core/formation-engine.ts';
import { KeywordPill, RuleText, TermLink } from '../../core/glossary-parser.tsx';
import { hasUnverifiedStats, UNVERIFIED_UNIT_NOTE_ZH } from '../../core/pending-data.ts';
import { getOpponentLiveUnits } from '../../core/quick-targets.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { addResolvedWeapon, countUnresolvedWeapons, getDefaultWeaponId, getFightableWeapons, getResolvedIds, getShootableWeapons, isPistol, mustPickOneMelee } from '../../core/weapon-marks.ts';
import { getGuideForShot } from '../../factions/tau/ftgg-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, FactionBaselineData, LiveUnitState } from '../../types/schema.ts';
import { CommandRerollHint } from './CommandRerollHint.tsx';
import { WeaponNotes, WeaponStatRow } from '../common/WeaponStatRow.tsx';

interface DiceStepCoachSheetProps {
  isOpen: boolean;
  mode: 'ranged' | 'melee';
  battle: ActiveBattleState;
  roster: ArmyRoster;
  faction: FactionBaselineData;
  onClose: () => void;
  /** Unit the player tapped in the phase list; otherwise the next one that has not acted */
  initialUnitId?: string;
  /** Called when an attack is fully resolved, or when the player marks the unit by hand */
  onMarkActed?: (instanceId: string, acted: boolean) => void;
  /** One entry per unsaved attack; excess damage does not spill over between models. */
  onApplyDamageToOpponent?: (oppInstanceId: string, damagePerAttack: number[], otherWeaponsLeft: number) => void;
}

/** Units that can attack this phase, the ones that already did last. Falls back to everyone when nobody is armed. */
export function getAttackingUnits(
  battle: ActiveBattleState,
  roster: ArmyRoster,
  faction: FactionBaselineData,
  mode: 'ranged' | 'melee'
): LiveUnitState[] {
  const alive = battle.liveUnits.filter((lu) => lu.deploymentStatus === 'board' && lu.currentModels > 0);
  const armed = alive.filter((lu) => {
    const ds = faction.units.find((u) => u.id === lu.unitId);
    if (!ds) return false;
    const ru = roster.units.find((u) => u.instanceId === lu.instanceId);
    const loadout = ru ? resolveUnitLoadout(ds, ru, faction.factionId) : ds;
    return (mode === 'melee' ? loadout.meleeWeapons : loadout.rangedWeapons).length > 0;
  });
  return armed.length > 0 ? armed : alive;
}

const isBigUnit = (faction: FactionBaselineData, unitId: string | undefined) =>
  Boolean(
    faction.units.find((u) => u.id === unitId)?.keywords.some((k) => /^(MONSTER|VEHICLE)$/i.test(k))
  );

/** The unit's weapons for this phase, with how many of each are still carried. */
function getCoachWeapons(
  liveUnit: LiveUnitState | undefined,
  roster: ArmyRoster,
  faction: FactionBaselineData,
  mode: 'ranged' | 'melee'
) {
  const datasheet = liveUnit ? faction.units.find((u) => u.id === liveUnit.unitId) : undefined;
  if (!datasheet) return [];
  const rosterUnit = roster.units.find((ru) => ru.instanceId === liveUnit?.instanceId);
  if (rosterUnit) {
    const resolved = resolveUnitLoadout(datasheet, rosterUnit, faction.factionId);
    const list = mode === 'melee' ? resolved.meleeWeapons : resolved.rangedWeapons;
    if (list.length > 0) {
      return list.map((e) => ({
        profile: e.weapon,
        count: scaleWeaponCountToSurvivors(
          e.equippedCount,
          rosterUnit.modelCount,
          liveUnit?.currentModels ?? rosterUnit.modelCount
        ),
      }));
    }
  }
  const rawList = mode === 'melee' ? datasheet.meleeWeapons : datasheet.rangedWeapons;
  return rawList.map((profile) => ({
    profile,
    count: Math.max(1, liveUnit?.currentModels ?? 1),
  }));
}

/** 射擊打了一部分時還剩幾把；一把都沒結算過（含手動標記）回傳 0。 */
export function getShotWeaponsLeft(
  liveUnit: LiveUnitState,
  roster: ArmyRoster,
  faction: FactionBaselineData
): number {
  if (!liveUnit.resolvedWeaponIds?.length) return 0;
  const weapons = getCoachWeapons(liveUnit, roster, faction, 'ranged').map((w) => ({ ...w.profile, count: w.count }));
  return countUnresolvedWeapons(
    getShootableWeapons(weapons, liveUnit.resolvedWeaponIds, {
      models: liveUnit.currentModels,
      isBig: isBigUnit(faction, liveUnit.unitId),
    }),
    liveUnit.resolvedWeaponIds
  );
}

/** 「剩下的不打了」：把這隊所有槍都記成打完。 */
export function getAllShotWeaponIds(
  liveUnit: LiveUnitState,
  roster: ArmyRoster,
  faction: FactionBaselineData
): string[] {
  return getCoachWeapons(liveUnit, roster, faction, 'ranged').map((w) => w.profile.id);
}

export const DiceStepCoachSheet: React.FC<DiceStepCoachSheetProps> = ({
  isOpen,
  mode,
  battle,
  roster,
  faction,
  initialUnitId,
  onClose,
  onMarkActed,
  onApplyDamageToOpponent,
}) => {
  const asOneStep = useAppStore((s) => s.asOneStep);
  const updateLiveUnit = useAppStore((s) => s.updateLiveUnit);
  const unitMap = useMemo(() => new Map(faction.units.map((u) => [u.id, u])), [faction.units]);

  // Units without a weapon for this phase are left out, so the card never opens on a dead end
  const aliveUnits = useMemo(
    () => getAttackingUnits(battle, roster, faction, mode),
    [battle, roster, faction, mode]
  );
  const actedKey = mode === 'melee' ? 'hasFought' : 'hasShot';
  const actedLabel = mode === 'melee' ? '已近戰' : '已射擊';

  const firstWaiting = aliveUnits.find((u) => !u[actedKey]) ?? aliveUnits[0];

  const [selectedUnitId, setSelectedUnitId] = useState<string>(firstWaiting?.instanceId ?? '');
  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');
  const [targetPresetId, setTargetPresetId] = useState<string>('space-marine');
  const [selectedOppId, setSelectedOppId] = useState<string>('');
  const [hasCover, setHasCover] = useState<boolean>(mode === 'ranged');
  const [targetHasStealth, setTargetHasStealth] = useState<boolean>(false);
  const [withinHalfRange, setWithinHalfRange] = useState<boolean>(false);
  const [moved3OrLess, setMoved3OrLess] = useState<boolean>(true);
  const [isGuided, setIsGuided] = useState<boolean>(false);
  const [observerHasMarkerlight, setObserverHasMarkerlight] = useState<boolean>(false);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [rollAgain, setRollAgain] = useState<boolean>(false);
  const stepsRef = useRef<HTMLDivElement>(null);
  const modifiersRef = useRef<HTMLDivElement>(null);
  // 同一個目標這回合記得玩家的選擇，不用每次攻擊都重點一次
  const coverByTarget = useRef(new Map<string, boolean>());
  const coverKey = (targetId: string) => `${battle.id}-${battle.round}-${battle.activeTurn}-${targetId}`;
  const coverFor = (targetId: string) => mode === 'ranged' && (coverByTarget.current.get(coverKey(targetId)) ?? true);

  // Later steps only need the dice part; the unit and target pickers above are already done
  useEffect(() => {
    if (stepIdx > 0) stepsRef.current?.scrollIntoView({ block: 'start' });
  }, [stepIdx]);
  // Once the target is picked, bring the switches and the whole first step (with its − / +) on screen
  useEffect(() => {
    if (selectedOppId) modifiersRef.current?.scrollIntoView({ block: 'start' });
  }, [selectedOppId]);

  // Player-entered actual dice results carried between steps
  const [actualHits, setActualHits] = useState<number | null>(null);
  const [actualWounds, setActualWounds] = useState<number | null>(null);
  const [actualFailedSaves, setActualFailedSaves] = useState<number | null>(null);
  const [damageRolls, setDamageRolls] = useState<Record<number, number>>({});
  const [ignoredWounds, setIgnoredWounds] = useState<number>(0);

  const defaultWeaponIdFor = (unit: LiveUnitState | undefined) =>
    getDefaultWeaponId(
      mode,
      // 單一模型（載具、角色）照資料順序，免得兩把副武器蓋過主砲
      getCoachWeapons(unit, roster, faction, mode).map((w) => ({
        ...w.profile,
        count: (unit?.currentModels ?? 1) > 1 ? w.count : 1,
      })),
      unit?.resolvedWeaponIds
    );

  const resetRolls = () => {
    // 換單位、武器或目標，距離就不同了
    setWithinHalfRange(false);
    setActualHits(null);
    setActualWounds(null);
    setActualFailedSaves(null);
    setDamageRolls({});
    setIgnoredWounds(0);
    setStepIdx(0);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setStepIdx(0);
      setRollAgain(false);
      setHasCover(coverFor(selectedOppId));
      setWithinHalfRange(false);
      setMoved3OrLess(true);
      setActualHits(null);
      setActualWounds(null);
      setActualFailedSaves(null);
      setDamageRolls({});
      setIgnoredWounds(0);
    }
  }, [isOpen, mode, selectedUnitId]);

  // Each time the card opens, start from the tapped unit or the next one that has not acted yet
  useEffect(() => {
    if (!isOpen) return;
    setSelectedUnitId(initialUnitId ?? firstWaiting?.instanceId ?? '');
    setSelectedWeaponId(
      defaultWeaponIdFor(aliveUnits.find((lu) => lu.instanceId === initialUnitId) ?? firstWaiting)
    );
    // Only on open: marking a unit reorders the list and must not change the selection mid-roll
  }, [isOpen, mode, initialUnitId]);

  const selectedLiveUnit =
    aliveUnits.find((lu) => lu.instanceId === selectedUnitId) ?? aliveUnits[0];
  const selectedRosterUnit = roster.units.find(
    (ru) => ru.instanceId === selectedLiveUnit?.instanceId
  );
  const selectedDatasheet = selectedLiveUnit
    ? unitMap.get(selectedLiveUnit.unitId)
    : undefined;

  const availableWeapons = useMemo(
    () => getCoachWeapons(selectedLiveUnit, roster, faction, mode),
    [selectedLiveUnit, roster, faction, mode]
  );

  const activeWeaponEntry =
    availableWeapons.find((w) => w.profile.id === selectedWeaponId) ?? availableWeapons[0];

  const isTau = battle.factionId === 'tau';
  const armyRulesOn = getTeachingStages(battle).armyRules;
  const targetPreset =
    TARGET_PRESETS.find((p) => p.id === targetPresetId) ?? TARGET_PRESETS[1];

  // The target list is always the OTHER player's army, whoever is currently attacking
  const oppSlot = battle.players?.[(battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A'];
  const oppArmy = getOpponentLiveUnits(battle);
  // A Leader is part of the unit it leads, so it is no target of its own unless the weapon has [PRECISION] (24.28)
  const isPrecise = Boolean(
    activeWeaponEntry?.profile.keywords.some((k) => k.toUpperCase().startsWith('PRECISION'))
  );
  const oppUnits = oppArmy.filter(
    (o) =>
      o.currentModels > 0 &&
      o.deploymentStatus !== 'destroyed' &&
      (isPrecise || !isLedUnitAlive(o, oppArmy))
  );
  const targetGroupOf = (o: LiveUnitState) =>
    getAttachedUnitGroup(o, oppArmy).filter((u) => u.currentModels > 0 && u.deploymentStatus !== 'destroyed');
  const selectedOpp = oppUnits.find((o) => o.instanceId === selectedOppId);
  const oppTarget = useMemo(() => {
    if (!selectedOpp) return null;
    const quick = selectedOpp.quickTarget;
    if (quick) {
      return {
        toughness: quick.toughness,
        save: parseInt(quick.save, 10) || 7,
        invuln: quick.invuln ? parseInt(quick.invuln, 10) || undefined : undefined,
        wounds: selectedOpp.woundsPerModel,
        feelNoPain: null,
        stealth: false,
      };
    }
    if (!oppSlot) return null;
    const { baseline } = getFactionConfig(oppSlot.factionId);
    const ds = baseline.units.find((u) => u.id === selectedOpp.unitId);
    if (!ds) return null;
    const ru = oppSlot.rosterSnapshot.units.find((u) => u.instanceId === selectedOpp.instanceId);
    const loadout = ru ? resolveUnitLoadout(ds, ru, oppSlot.factionId) : null;
    // 部分單位的無敵豁免只對遠程或近戰有效；若由裝備另行賦予則以裝備為準
    const byMode = mode === 'melee' ? ds.stats.invulnMelee : ds.stats.invulnRanged;
    const baseInvuln = loadout?.effectiveInvuln ?? ds.stats.invuln;
    const invulnLabel = byMode && baseInvuln === ds.stats.invuln ? byMode : baseInvuln;
    const stats = applyEnhancementStats(
      { m: ds.stats.m, w: selectedOpp.woundsPerModel, invuln: invulnLabel },
      ds.stats,
      findEnhancement(baseline, selectedOpp.enhancementId)
    );
    const fnp = Math.min(getFeelNoPain(ds) ?? 7, stats.fnp ?? 7);
    return {
      toughness: stats.t,
      save: parseInt(stats.sv, 10) || 7,
      invuln: stats.invuln ? parseInt(stats.invuln, 10) || undefined : undefined,
      wounds: selectedOpp.woundsPerModel,
      feelNoPain: fnp < 7 ? fnp : null,
      stealth: (loadout?.effectiveKeywords ?? ds.keywords).some((k) => k.toUpperCase() === 'STEALTH'),
    };
  }, [oppSlot, selectedOpp, mode]);
  const effectiveTarget = {
    toughness: oppTarget?.toughness ?? targetPreset.toughness,
    save: oppTarget?.save ?? targetPreset.save,
    invuln: oppTarget ? oppTarget.invuln : targetPreset.invuln,
    wounds: oppTarget?.wounds ?? targetPreset.wounds,
    models: selectedOpp
      ? targetGroupOf(selectedOpp).reduce((n, u) => n + u.currentModels, 0)
      : targetPreset.models,
  };

  // Units with the STEALTH keyword start with the toggle on; the player can still change it
  useEffect(() => {
    setTargetHasStealth(Boolean(oppTarget?.stealth));
  }, [oppTarget?.stealth, selectedOppId]);

  // A target marked before shooting brings its FTGG bonus along; the player can still change it
  const guide =
    isTau && mode === 'ranged'
      ? getGuideForShot(battle, selectedLiveUnit, selectedDatasheet, selectedOppId)
      : null;
  const isGuidedShot = guide !== null;
  const guideIgnoresCover = Boolean(guide?.ignoresCover);
  useEffect(() => {
    setIsGuided(isGuidedShot);
    setObserverHasMarkerlight(guideIgnoresCover);
  }, [isOpen, selectedOppId, selectedLiveUnit?.instanceId, isGuidedShot, guideIgnoresCover]);

  const planInput = useMemo<DiceCoachInput | null>(() => {
    if (!activeWeaponEntry) return null;
    return {
      weapon: activeWeaponEntry.profile,
      weaponCount: activeWeaponEntry.count,
      targetToughness: effectiveTarget.toughness,
      targetSave: effectiveTarget.save,
      targetInvuln: effectiveTarget.invuln,
      targetWounds: effectiveTarget.wounds,
      targetModels: effectiveTarget.models,
      targetFeelNoPain: oppTarget?.feelNoPain ?? undefined,
      hasCover: mode === 'melee' ? false : hasCover,
      targetHasStealth: mode === 'melee' ? false : targetHasStealth,
      isGuided: isTau && armyRulesOn && mode === 'ranged' ? isGuided : false,
      observerHasMarkerlight:
        isTau && armyRulesOn && mode === 'ranged' && isGuided ? observerHasMarkerlight : false,
      withinHalfRange: mode === 'ranged' ? withinHalfRange : false,
      moved3OrLess: mode === 'ranged' ? moved3OrLess : false,
    };
  }, [
    activeWeaponEntry,
    effectiveTarget.toughness,
    effectiveTarget.save,
    effectiveTarget.invuln,
    effectiveTarget.wounds,
    effectiveTarget.models,
    oppTarget?.feelNoPain,
    mode,
    hasCover,
    targetHasStealth,
    isTau,
    armyRulesOn,
    isGuided,
    observerHasMarkerlight,
    withinHalfRange,
    moved3OrLess,
  ]);
  const plan = useMemo(
    () =>
      planInput &&
      buildDiceCoachPlan({
        ...planInput,
        actualHits: actualHits ?? undefined,
        actualWounds: actualWounds ?? undefined,
        actualFailedSaves: actualFailedSaves ?? undefined,
      }),
    [planInput, actualHits, actualWounds, actualFailedSaves]
  );

  if (!isOpen) return null;

  const reminders = [
    ...getRollReminders({
      role: 'attack',
      mode,
      baseline: faction,
      unit: selectedLiveUnit,
      units: battle.liveUnits,
      detachmentIds: armyRulesOn ? battle.selectedDetachmentIds : [],
    }),
    ...(oppSlot
      ? getRollReminders({
          role: 'defence',
          mode,
          baseline: getFactionConfig(oppSlot.factionId).baseline,
          unit: selectedOpp,
          units: oppArmy,
          detachmentIds: armyRulesOn ? oppSlot.selectedDetachmentIds : [],
        }).map((r) => ({ ...r, labelZh: `對手的${r.labelZh}` }))
      : []),
  ];

  const storedIds = selectedLiveUnit?.resolvedWeaponIds ?? [];
  const weapons = availableWeapons.map((w) => ({ ...w.profile, count: w.count }));
  const isBig = isBigUnit(faction, selectedLiveUnit?.unitId);
  const weaponsLeft = (done: string[]) =>
    countUnresolvedWeapons(
      mode === 'melee'
        ? getFightableWeapons(weapons, done, selectedLiveUnit?.currentModels ?? 1)
        : getShootableWeapons(weapons, done, { models: selectedLiveUnit?.currentModels ?? 1, isBig }),
      done
    );
  const resolvedIds = getResolvedIds(weapons, storedIds);

  // With the opponent's army loaded, pick a real target first so nobody rolls against generic numbers
  const needsTarget = oppUnits.length > 0 && !selectedOpp;
  // Every weapon is already resolved: do not invite the same dice again
  const unitDone =
    !rollAgain && availableWeapons.length > 0 && storedIds.length > 0 && weaponsLeft(storedIds) === 0;
  const hasWeaponKeyword = (kw: string) =>
    Boolean(activeWeaponEntry?.profile.keywords.some((k) => k.toUpperCase().startsWith(kw)));
  const modifiers =
    mode === 'melee'
      ? []
      : [
          { label: '目標在掩體裡（命中難 1 點）', testId: 'dice-toggle-cover', on: hasCover, toggle: () => {
              coverByTarget.current.set(coverKey(selectedOppId), !hasCover);
              setHasCover(!hasCover);
            }, show: true },
          { label: '目標有隱匿 Stealth', testId: 'dice-toggle-stealth', on: targetHasStealth, toggle: () => setTargetHasStealth((v) => !v), show: targetHasStealth || !oppTarget || oppTarget.stealth },
          { label: '在一半射程內', testId: 'dice-toggle-half-range', on: withinHalfRange, toggle: () => setWithinHalfRange((v) => !v), show: hasWeaponKeyword('RAPID FIRE') || hasWeaponKeyword('MELTA') },
          { label: '這回合移動不超過 3"', testId: 'dice-toggle-stationary', on: moved3OrLess, toggle: () => setMoved3OrLess((v) => !v), show: hasWeaponKeyword('HEAVY') },
          { label: 'FTGG 引導', testId: 'dice-toggle-guided', on: isGuided, toggle: () => setIsGuided((v) => !v), show: isTau && armyRulesOn },
          { label: '標記光無視掩體', testId: 'dice-toggle-markerlight', on: observerHasMarkerlight, toggle: () => setObserverHasMarkerlight((v) => !v), show: isTau && armyRulesOn && isGuided },
        ].filter((m) => m.show);

  const rangeInches = parseInt(activeWeaponEntry?.profile.range ?? '', 10);
  const halfRangeZh = `「一半射程」：${
    rangeInches > 0 ? `這把槍射程 ${rangeInches}"，目標在 ${rangeInches / 2}" 內就勾。` : '目標在射程的一半以內就勾。'
  }${hasWeaponKeyword('MELTA') ? '勾了傷害會變高。' : '勾了會多擲幾顆。'}`;

  const optionStatus = (lu: LiveUnitState) => {
    const left = mode === 'ranged' ? getShotWeaponsLeft(lu, roster, faction) : 0;
    if (left > 0) return `還有 ${left} 把沒打`;
    return lu[actedKey] ? `✓ ${actedLabel}` : '';
  };

  const currentStep = needsTarget || unitDone ? undefined : plan?.steps[stepIdx];
  // Step 4: one damage value per unsaved attack; random damage must be entered by the player
  const failedSaves = plan?.carried.failedSaves ?? 0;
  const damageRange = plan?.damageRange ?? { min: 1, max: 1 };
  const damageIsRandom = damageRange.min !== damageRange.max;
  const feelNoPain = oppTarget?.feelNoPain ?? null;
  // Feel No Pain is rolled per point of damage, so with bigger hits every attack needs its own result
  const damagePerAttackEntered = damageIsRandom || (feelNoPain !== null && damageRange.max > 1);
  const askIgnoredWounds = feelNoPain !== null && !damagePerAttackEntered && failedSaves > 0;
  const rawDamageList = Array.from({ length: failedSaves }, (_, i) =>
    damagePerAttackEntered ? damageRolls[i] : damageRange.max
  );
  const damageList = askIgnoredWounds
    ? removeIgnoredWounds(rawDamageList as number[], Math.min(ignoredWounds, failedSaves))
    : rawDamageList;
  const damageReady = failedSaves > 0 && damageList.every((d) => d !== undefined);
  const damagePreview =
    selectedOpp && damageReady ? applyAttacksToGroup(oppArmy, selectedOpp.instanceId, damageList as number[]) : null;
  // 還沒填實際結果時，先告訴玩家平均會怎樣；不影響扣血
  const damageOdds =
    stepIdx === 3 && selectedOpp && failedSaves > 0 && (feelNoPain !== null || damageIsRandom)
      ? getDamageDistribution(
          activeWeaponEntry?.profile.damage ?? '',
          damageRange.max - getDamageRange(activeWeaponEntry?.profile.damage ?? '').max
        )
      : null;
  const estimateZh =
    damageOdds && selectedOpp
      ? describeEstimateZh(
          estimateLosses({
            attacks: failedSaves,
            damage: damageOdds,
            feelNoPain,
            squads: [selectedOpp, ...targetGroupOf(selectedOpp).filter((u) => u.instanceId !== selectedOpp.instanceId)].map(
              (u) => ({ models: u.currentModels, woundsPerModel: u.woundsPerModel, currentWounds: u.currentModelWounds })
            ),
          })
        )
      : '';
  const canApplyDamage = Boolean(stepIdx === 3 && selectedOpp && onApplyDamageToOpponent && failedSaves > 0);
  const mustEnterDamage = canApplyDamage && !damagePreview;

  // Nothing got through: the remaining steps have no dice, so the attack can end here
  const nothingLeft =
    !needsTarget && !unitDone && stepIdx < 3 && [plan?.carried.hits, plan?.carried.wounds, failedSaves][stepIdx] === 0;
  const rollCounters = [
    {
      question: '剛才命中幾顆？',
      name: '命中數',
      actual: actualHits,
      value: plan?.carried.hits ?? 0,
      max: Infinity,
      set: (v: number) => {
        setActualHits(v);
        setActualWounds(null);
        setActualFailedSaves(null);
        setDamageRolls({});
        setIgnoredWounds(0);
      },
    },
    {
      question: '剛才致傷幾顆？',
      name: '致傷數',
      actual: actualWounds,
      value: plan?.carried.wounds ?? 0,
      // Only limit by numbers the player really entered, never by our pre-filled averages
      max: actualHits ?? Infinity,
      set: (v: number) => {
        setActualWounds(v);
        setActualFailedSaves(null);
        setDamageRolls({});
        setIgnoredWounds(0);
      },
    },
    {
      question: '對手沒擋下幾顆？',
      name: '未擋下數',
      actual: actualFailedSaves,
      value: plan?.carried.failedSaves ?? 0,
      max: actualWounds ?? actualHits ?? Infinity,
      set: (v: number) => {
        setActualFailedSaves(v);
        setDamageRolls({});
        setIgnoredWounds(0);
      },
    },
  ];

  // An untouched counter still holds the average, so the screen has to say so.
  // Torrent with a fixed number of attacks is the exception: every attack hits, nothing is averaged.
  const exactHits =
    stepIdx === 0 && Boolean(currentStep?.isAutoSuccess) && /^\d+$/.test(String(activeWeaponEntry?.profile.attacks ?? ''));
  const isEstimate = rollCounters[stepIdx]?.actual === null && !exactHits;
  // An average that rounds to 0 is not a result: ask before the attack is thrown away
  const zeroGuess = nothingLeft && isEstimate;
  const stepLabel = (verb: string) => {
    const c = rollCounters[stepIdx];
    return isEstimate ? `照平均 ${c.value} 顆算，下一步` : `${verb} ${c?.value} 顆，下一步`;
  };
  const nextLabels = [
    stepLabel('命中'),
    stepLabel('致傷'),
    stepLabel('沒擋下'),
    mustEnterDamage
      ? '先選出每顆傷害'
      : canApplyDamage && damagePreview
        ? `${actualFailedSaves === null ? '照平均' : ''}扣 ${damagePreview.woundsLost} 血，完成`
        : '完成結算，關閉擲骰卡',
  ];

  // 擲得比平均差才提醒「指揮重擲」。豁免是對手擲的，只有共用手機時才在這裡提醒對方
  const averageOf = (actual: { hits?: number; wounds?: number }) =>
    planInput ? buildDiceCoachPlan({ ...planInput, actualHits: actual.hits, actualWounds: actual.wounds }).carried : null;
  const renderRerollHint = () => {
    if (!plan || !planInput || !currentStep) return null;
    const sharedPhone = battle.dualViewMode === 'single-phone';
    const rerollKey = [stepIdx, actualHits, actualWounds, actualFailedSaves, ...Object.values(damageRolls)].join('-');
    const hits = actualHits ?? undefined;
    const wounds = actualWounds ?? undefined;
    if (stepIdx === 0 && actualHits !== null && !currentStep.isAutoSuccess) {
      if (actualHits >= Math.min(averageOf({})!.hits, plan.suggestedAttackCount)) return null;
      return (
        <CommandRerollHint revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="命中比平均少，" howZh="挑 1 顆沒命中的重擲。" afterZh="重擲命中了，就按＋加 1 顆。" />
      );
    }
    if (stepIdx === 1 && actualWounds !== null && actualWounds < averageOf({ hits })!.wounds) {
      return (
        <CommandRerollHint revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="致傷比平均少，" howZh="挑 1 顆沒致傷的重擲。" afterZh="重擲致傷了，就按＋加 1 顆。"
          checkZh={hasWeaponKeyword('TWIN-LINKED') ? '那顆還沒重擲過。這把是雙聯，已經用雙聯重擲過的骰不能再重擲。' : undefined} />
      );
    }
    if (stepIdx === 2 && sharedPhone && selectedOpp && oppSlot && actualFailedSaves !== null && !currentStep.isUnmodifiableFail) {
      if (actualFailedSaves <= averageOf({ hits, wounds })!.failedSaves) return null;
      return (
        <CommandRerollHint revealKey={rerollKey} battle={battle} by="opponent" targetInstanceId={selectedOpp.instanceId}
          titleZh="擋下的比平均少，" howZh="挑 1 顆沒擋下的重擲。" afterZh="重擲擋下了，就按 − 減 1 顆。"
          checkZh="那顆真的有擲過豁免，而且還沒重擲過。直接變致命傷、不能擋的不能重擲。" />
      );
    }
    // 有不知痛時填的是擋完的結果，看不出傷害骰擲得好不好
    if (stepIdx === 3 && damageIsRandom && feelNoPain === null) {
      const average = (damageRange.min + damageRange.max) / 2;
      if (!Object.values(damageRolls).some((d) => d < average)) return null;
      return (
        <CommandRerollHint revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="有傷害擲得比平均低，" howZh="挑 1 顆傷害骰重擲。" afterZh="把那一顆改成新的傷害。" />
      );
    }
    return null;
  };

  const renderActualCounter = () => {
    const c = rollCounters[stepIdx];
    if (!currentStep || !c) return null;
    // 骰子多的武器才出現 ±5，不用一直按
    const manyDice = (plan?.suggestedAttackCount ?? 0) >= 10;
    const btnClass =
      'min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
    return (
      <div className="pt-3 border-t border-[var(--border-main)] flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-[7rem] flex-1 text-sm font-bold text-[var(--text-main)]">
          {c.question}
          {isEstimate && (
            <span className="block text-[13px] font-bold text-[var(--status-warn-text)]">
              {zeroGuess ? '平均不到 1 顆，要看你實際擲的' : '暫定平均值，和你擲的不同就按 −＋'}
            </span>
          )}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {manyDice && (
            <button
              type="button"
              aria-label={`${c.name}減 5`}
              disabled={c.value <= 0}
              onClick={() => c.set(Math.max(0, c.value - 5))}
              className={btnClass}
            >
              −5
            </button>
          )}
          <button
            type="button"
            aria-label={`減少${c.name}`}
            disabled={c.value <= 0}
            onClick={() => c.set(Math.max(0, c.value - 1))}
            className={btnClass}
          >
            −
          </button>
          <span
            className={`w-9 text-center text-base font-black font-mono-hud tabular-nums${
              isEstimate ? ' text-[var(--status-warn-text)] border-b-2 border-dashed border-current' : ''
            }`}
          >
            {c.value}
          </span>
          <button
            type="button"
            aria-label={`增加${c.name}`}
            disabled={c.value >= c.max}
            onClick={() => c.set(Math.min(c.max, c.value + 1))}
            className={btnClass}
          >
            +
          </button>
          {manyDice && (
            <button
              type="button"
              aria-label={`${c.name}加 5`}
              disabled={c.value >= c.max}
              onClick={() => c.set(Math.min(c.max, c.value + 5))}
              className={btnClass}
            >
              +5
            </button>
          )}
        </div>
        {zeroGuess && (
          <button
            type="button"
            data-testid="dice-confirm-zero"
            onClick={() => c.set(0)}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] text-sm font-bold cursor-pointer"
          >
            {['一顆都沒命中', '一顆都沒致傷', '對手全部擋下'][stepIdx]}
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="逐步擲骰教學卡"
      data-testid="dice-step-coach-sheet"
      className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)] text-[var(--text-main)] overflow-hidden"
    >
      {/* Top Header */}
      <header className="gd-sheet-head px-4 py-3 pt-[calc(0.75rem+var(--safe-top))] border-b border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-2">
          {mode === 'melee' ? (
            <Swords className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
          ) : (
            <Crosshair className="w-5 h-5 text-[var(--faction-text)] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-[var(--faction-text)]">
              {mode === 'melee' ? '近戰' : '射擊'}逐步擲骰卡 · 11E
            </div>
            <div className="text-sm font-black leading-tight break-words">
              {activeWeaponEntry
                ? `${activeWeaponEntry.profile.nameZh ?? activeWeaponEntry.profile.nameEn}（×${activeWeaponEntry.count}）`
                : '請選擇武器'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉逐步擲骰卡"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5 max-w-lg w-full mx-auto">
        {/* Unit & Weapon Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
            value={selectedLiveUnit?.instanceId ?? ''}
            onChange={(e) => {
              setSelectedUnitId(e.target.value);
              setSelectedWeaponId(defaultWeaponIdFor(aliveUnits.find((lu) => lu.instanceId === e.target.value)));
              resetRolls();
            }}
            aria-label="選擇攻擊單位"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]"
          >
            {aliveUnits.map((lu) => (
              <option key={lu.instanceId} value={lu.instanceId}>
                {lu.nameZh}（{lu.currentModels}模）{optionStatus(lu)}
              </option>
            ))}
          </select>

          <select
            value={activeWeaponEntry?.profile.id ?? ''}
            onChange={(e) => {
              setSelectedWeaponId(e.target.value);
              resetRolls();
            }}
            aria-label="選擇武器"
            className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]"
          >
            {availableWeapons.map((w) => (
              <option key={w.profile.id} value={w.profile.id}>
                {w.profile.nameZh ?? w.profile.nameEn}（×{w.count}）{resolvedIds.includes(w.profile.id) ? '✓ 已打過' : ''}
              </option>
            ))}
          </select>
        </div>
        {activeWeaponEntry && resolvedIds.includes(activeWeaponEntry.profile.id) && (
          <p data-testid="dice-weapon-resolved-note" className="text-[13px] font-bold text-[var(--status-warn-text)]">
            {weaponsLeft(storedIds) === 0
              ? '這隊的武器都打過了，不用再擲。'
              : '這把本階段打過了，別重複結算。'}
          </p>
        )}
        {mode === 'ranged' && !isBig && activeWeaponEntry && isPistol(activeWeaponEntry.profile) && weapons.some((w) => !isPistol(w)) && (
          <p data-testid="dice-sidearm-note" className="text-[13px] leading-relaxed text-[var(--text-muted)]">
            同一個模型只能選手槍或其他槍來打，不能兩種都打。
          </p>
        )}
        {mode === 'melee' && mustPickOneMelee(weapons, selectedLiveUnit?.currentModels ?? 1) && (
          <p data-testid="dice-one-melee-note" className="text-[13px] leading-relaxed text-[var(--text-muted)]">
            同一個模型近戰只能選一把來打。寫著「額外攻擊」的可以再加打。
          </p>
        )}
        {activeWeaponEntry && !needsTarget && <WeaponStatRow weapon={activeWeaponEntry.profile} />}
        {activeWeaponEntry && <WeaponNotes weapon={activeWeaponEntry.profile} />}
        {selectedDatasheet && hasUnverifiedStats(selectedDatasheet) && (
          <p data-testid="dice-unverified-note" className="text-xs leading-relaxed text-[var(--text-muted)]">
            <b>資料待核對：</b>{UNVERIFIED_UNIT_NOTE_ZH}
          </p>
        )}

        {/* Target: real opponent unit first, generic presets as fallback */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[var(--text-muted)]">
            {oppUnits.length > 0 ? '要打誰？' : '目標大概多硬？'}
          </div>
          {oppUnits.length > 0 && (
            <select
              value={selectedOpp ? selectedOppId : ''}
              onChange={(e) => {
                setSelectedOppId(e.target.value);
                setHasCover(coverFor(e.target.value));
                resetRolls();
              }}
              aria-label="選取對手活卡套用傷害"
              className="w-full min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm font-bold text-[var(--text-main)]"
            >
              <option value="">選擇要打的對手單位…</option>
              {oppUnits.map((o) => (
                <option key={o.instanceId} value={o.instanceId}>
                  {isLedUnitAlive(o, oppArmy)
                    ? `${o.nameZh}（帶隊角色，用精準 Precision 指定）`
                    : `${targetGroupOf(o).map((u) => u.nameZh).join('＋')}（剩 ${targetGroupOf(o).reduce((n, u) => n + u.currentModels, 0)} 模）`}
                </option>
              ))}
            </select>
          )}
          {oppTarget ? (
            <div
              data-testid="dice-target-stats"
              className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-xs font-bold text-[var(--text-main)]"
            >
              <TermLink id="basic-t">韌性</TermLink> {oppTarget.toughness} · <TermLink id="basic-sv">護甲</TermLink> {oppTarget.save}+
              {oppTarget.invuln ? ` · 無敵豁免 ${oppTarget.invuln}+` : ''} · 每模 {oppTarget.wounds} 血
            </div>
          ) : needsTarget ? null : (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {TARGET_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTargetPresetId(p.id)}
                  className={`min-h-[44px] px-3 rounded-xl border text-left shrink-0 cursor-pointer transition ${
                    targetPresetId === p.id
                      ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                      : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  <div className="text-xs font-black">{p.labelZh}</div>
                  <div className="text-[11px] font-mono-hud">{p.shortSpecZh}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Only the modifiers that can matter for this weapon and target */}
        {!needsTarget && !unitDone && modifiers.length > 0 && (
          <div ref={modifiersRef} className="space-y-1.5 scroll-mt-2">
          <div className="flex flex-wrap gap-1.5" data-testid="dice-modifiers">
            {modifiers.map((m) => (
              <button
                key={m.label}
                type="button"
                data-testid={m.testId}
                aria-pressed={m.on}
                onClick={m.toggle}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  m.on
                    ? 'border-[var(--faction-primary)] bg-[var(--faction-soft)] text-[var(--text-main)]'
                    : 'border-[var(--border-main)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                {m.on ? '✓ ' : ''}
                {m.label}
              </button>
            ))}
          </div>
          {modifiers.some((m) => m.testId === 'dice-toggle-half-range') && (
            <p data-testid="dice-half-range-why" className="text-xs leading-relaxed text-[var(--text-muted)]">
              {halfRangeZh}
            </p>
          )}
          {mode === 'ranged' && hasCover && !hasWeaponKeyword('IGNORES COVER') && !observerHasMarkerlight && !coverByTarget.current.has(coverKey(selectedOppId)) && (
            <p data-testid="dice-cover-preset" className="text-xs font-bold leading-relaxed text-[var(--text-main)]">
              已先幫你勾「有掩體」。有模型完全沒被擋到、又不是站在地形裡的步兵／野獸／蟲群，就點一下取消。
            </p>
          )}
          <details data-testid="dice-cover-why" className="text-xs leading-relaxed text-[var(--text-muted)]">
            <summary className="py-1.5 font-bold cursor-pointer">怎樣才算有掩體？</summary>
            <p>
              目標整隊都在地形裡（步兵、野獸、蟲群），或每個模型都被地形擋住一部分，才算有。先幫你勾好，是因為多數部隊都躲在地形旁；改過後，這回合再打同一個目標會記得。
            </p>
            <div className="py-2"><LessonLink group="sight" lesson="peek" labelZh="看圖練習：怎樣算看得到、有掩體" /></div>
          </details>
          </div>
        )}

        {!needsTarget && !unitDone && reminders.length > 0 && (
          <details
            data-testid="dice-roll-reminders"
            className="rounded-xl border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-bg)] px-3 text-xs leading-relaxed"
          >
            <summary className="py-2.5 font-bold cursor-pointer">
              下面的數字沒算這些，符合條件就自己加：{reminders.map((r) => r.labelZh).join('、')}
            </summary>
            <ul className="pb-2.5 space-y-1.5">
              {reminders.map((r) => (
                <li key={r.id}>
                  <b>{r.labelZh}</b>：<RuleText text={r.textZh} />
                </li>
              ))}
            </ul>
          </details>
        )}

        {/* 4-Step Tabs */}
        {!needsTarget && !unitDone && (
        <div ref={stepsRef} className="grid grid-cols-4 gap-1.5 scroll-mt-2" role="tablist" aria-label="擲骰步驟">
          {(['① 命中', '② 致傷', '③ 豁免', '④ 傷害'] as const).map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={stepIdx === i}
              data-testid={`dice-step-tab-${i}`}
              onClick={() => setStepIdx(i)}
              className={`min-h-[44px] rounded-xl text-xs font-black cursor-pointer transition ${
                stepIdx === i
                  ? 'gd-lit bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
                  : 'bg-[var(--bg-surface-2)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        )}

        {/* Focused Step Card */}
        {currentStep && activeWeaponEntry && (
          <div className="gd-plate rounded-2xl border border-[var(--faction-primary)]/60 bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black font-mono-hud text-[var(--faction-text)]">
                STEP {currentStep.stepNum} · {currentStep.titleZh} ({currentStep.titleEn})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--bg-inset)] p-3 text-center">
                <div className="text-xs font-bold text-[var(--text-muted)]">{currentStep.diceCaptionZh ?? '要擲'}</div>
                <div className="font-display text-2xl font-black tabular-nums mt-0.5 text-[var(--text-main)]">
                  {currentStep.diceCountLabel}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--faction-primary)]/60 bg-[var(--faction-soft)] p-3 text-center">
                <div className="text-xs font-bold text-[var(--faction-text)]">{currentStep.thresholdCaptionZh ?? '成功門檻'}</div>
                <div
                  data-testid="dice-threshold-value"
                  className="font-display text-2xl font-black tabular-nums mt-0.5 text-[var(--text-main)]"
                >
                  {currentStep.thresholdLabel}
                </div>
              </div>
            </div>

            <p className="text-sm font-semibold leading-relaxed text-[var(--text-main)]">
              {currentStep.plainExplainZh}
            </p>

            {/* What to enter comes first, so small screens never hide it below the notes */}
            {renderActualCounter()}
            {renderRerollHint()}

            {stepIdx === 3 && selectedOpp && onApplyDamageToOpponent && (
              <div className="space-y-2.5">
                {feelNoPain !== null && failedSaves > 0 && (
                  <p data-testid="dice-coach-fnp" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-sm leading-relaxed">
                    <b>對手有不知痛 {feelNoPain}+：</b>每扣 1 點血之前，對手先擲 1 顆 D6，{feelNoPain} 以上那點就不扣。{getTeachingStages(battle).cp && '不知痛的骰不能用「指揮重擲」。'}
                  </p>
                )}
                {estimateZh && (
                  <p data-testid="dice-coach-estimate" className="rounded-xl border border-[var(--faction-primary)]/50 px-3 py-2 text-sm font-bold leading-relaxed">
                    {estimateZh}。
                    <span className="block text-xs font-normal text-[var(--text-muted)]">這是估計，還沒扣血。</span>
                  </p>
                )}
                {askIgnoredWounds && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">不知痛擋下幾點？</span>
                    <span className="flex items-center gap-2 shrink-0">
                      {([-1, 1] as const).map((step) => (
                        <button
                          key={step}
                          type="button"
                          aria-label={`${step < 0 ? '減少' : '增加'}不知痛擋下數`}
                          disabled={step < 0 ? ignoredWounds <= 0 : ignoredWounds >= failedSaves}
                          onClick={() => setIgnoredWounds((v) => v + step)}
                          className={`min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-lg font-black cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${step > 0 ? 'order-3' : 'order-1'}`}
                        >
                          {step < 0 ? '−' : '+'}
                        </button>
                      ))}
                      <span className="order-2 w-9 text-center text-base font-black tabular-nums">
                        {Math.min(ignoredWounds, failedSaves)}
                      </span>
                    </span>
                  </div>
                )}
                {damagePerAttackEntered && failedSaves > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-sm font-bold">
                      {feelNoPain !== null
                        ? `每顆 ${plan?.damagePerHitLabel} 傷，選出擲完不知痛後真正要扣的血：`
                        : `每顆擲 ${plan?.damagePerHitLabel}，選出擲到的傷害：`}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {damageList.map((d, i) => (
                        <select
                          key={i}
                          value={d ?? ''}
                          aria-label={`第 ${i + 1} 顆傷害`}
                          onChange={(e) =>
                            setDamageRolls((prev) => ({ ...prev, [i]: Number(e.target.value) }))
                          }
                          className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-sm font-bold text-[var(--text-main)]"
                        >
                          <option value="" disabled>
                            第 {i + 1} 顆
                          </option>
                          {Array.from(
                            { length: damageRange.max - (feelNoPain !== null ? 0 : damageRange.min) + 1 },
                            (_, n) => (feelNoPain !== null ? 0 : damageRange.min) + n
                          ).map((n) => (
                            <option key={n} value={n}>
                              {n} 傷
                            </option>
                          ))}
                        </select>
                      ))}
                    </div>
                  </div>
                )}
                <p data-testid="dice-coach-damage-preview" className="text-sm font-bold text-[var(--faction-text)]">
                  {failedSaves === 0
                    ? '全部擋下，不用扣血。'
                    : damagePreview
                      ? `「${selectedOpp.nameZh}」會扣 ${damagePreview.woundsLost} 血${
                          damagePreview.modelsLost > 0 ? `，陣亡 ${damagePreview.modelsLost} 模` : ''
                        }${
                          damagePreview.spilledTo.length > 0
                            ? `。${selectedOpp.nameZh}全滅，剩下的攻擊落在「${damagePreview.spilledTo.join('、')}」`
                            : ''
                        }。`
                      : '先選出每顆擲到的傷害，再按下方扣血。'}
                </p>
              </div>
            )}

            {/* Clickable Keyword Pills */}
            {activeWeaponEntry.profile.keywords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-[var(--text-muted)]">點詞即懂：</span>
                {activeWeaponEntry.profile.keywords.map((kw) => (
                  <KeywordPill key={kw} label={kw} />
                ))}
              </div>
            )}

            {/* Step Reminders */}
            {currentStep.remindersZh.length > 0 && (
              <div className="space-y-1.5">
                {currentStep.remindersZh.map((rem) => (
                  <div
                    key={rem}
                    className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-xs leading-relaxed text-[var(--text-main)]"
                  >
                    • {rem}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {unitDone && (
          <button
            type="button"
            data-testid="dice-roll-again"
            onClick={() => setRollAgain(true)}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-main)] text-sm font-bold text-[var(--text-muted)] cursor-pointer"
          >
            規則讓它再打一次？重新擲
          </button>
        )}

        {onMarkActed && selectedLiveUnit && !unitDone && (
          <button
            type="button"
            data-testid="dice-mark-acted"
            aria-pressed={Boolean(selectedLiveUnit[actedKey])}
            onClick={() => onMarkActed(selectedLiveUnit.instanceId, !selectedLiveUnit[actedKey])}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-main)] text-sm font-bold text-[var(--text-muted)] cursor-pointer"
          >
            {selectedLiveUnit[actedKey] ? `✓ ${actedLabel}，點一下取消` : `不用擲了，標記這隊${actedLabel}`}
          </button>
        )}

        {needsTarget && !unitDone && (
          <p data-testid="dice-needs-target" className="rounded-2xl bg-[var(--bg-inset)] p-4 text-sm leading-relaxed">
            選好要打的單位，就會告訴你要擲幾顆、幾點成功。
          </p>
        )}

        {!currentStep && !needsTarget && !unitDone && (
          <div className="gd-plate rounded-2xl border border-[var(--border-main)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-muted)]">
            此單位沒有可用的{mode === 'melee' ? '近戰' : '遠程'}武器，請切換其他單位。
          </div>
        )}
      </div>

      {/* Bottom Fixed Action Bar */}
      <footer className="gd-sheet-foot p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-[var(--border-main)] bg-[var(--bg-surface)] flex items-center gap-2.5 shrink-0 max-w-lg w-full mx-auto">
        <button
          type="button"
          onClick={() => (stepIdx > 0 ? setStepIdx((v) => v - 1) : onClose())}
          className="min-h-[52px] px-4 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-inset)] text-sm font-bold text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{stepIdx > 0 ? '上一步' : '關閉'}</span>
        </button>
        <button
          type="button"
          data-testid="dice-coach-next-btn"
          disabled={!unitDone && (mustEnterDamage || needsTarget || zeroGuess)}
          onClick={() => {
            if (unitDone) {
              onClose();
              return;
            }
            if (stepIdx < 3 && !nothingLeft) {
              setStepIdx((v) => v + 1);
              return;
            }
            asOneStep(() => {
              const nextResolved = activeWeaponEntry
                ? addResolvedWeapon(storedIds, activeWeaponEntry.profile.id)
                : storedIds;
              if (canApplyDamage && selectedOpp && damagePreview) {
                onApplyDamageToOpponent?.(
                  selectedOpp.instanceId,
                  damageList as number[],
                  weaponsLeft(nextResolved)
                );
              }
              if (selectedLiveUnit) {
                onMarkActed?.(selectedLiveUnit.instanceId, true);
                updateLiveUnit(selectedLiveUnit.instanceId, { resolvedWeaponIds: nextResolved });
              }
            });
            onClose();
          }}
          className="flex-1 min-h-[52px] rounded-2xl px-4 gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {canApplyDamage && damagePreview && <CheckCircle2 className="w-5 h-5 shrink-0" />}
          <span>
            {unitDone
              ? '這隊打完了，關閉'
              : needsTarget
              ? '先選要打誰'
              : nothingLeft
                ? zeroGuess
                  ? ['先填你命中幾顆', '先填你致傷幾顆', '先填沒擋下幾顆'][stepIdx]
                  : ['0 顆命中，結束攻擊', '0 顆致傷，結束攻擊', '全部擋下，結束攻擊'][stepIdx]
                : nextLabels[stepIdx]}
          </span>
          {!needsTarget && !unitDone && stepIdx < 3 && !nothingLeft && <ArrowRight className="w-5 h-5" />}
        </button>
      </footer>
    </div>
  );
};
