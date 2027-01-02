import { LessonLink } from '../Learn/LessonLink.tsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useBackStep } from '../../core/use-back-step.ts';
import { describeEstimateZh, estimateLosses, getDamageDistribution } from '../../core/damage-estimate.ts';
import { getFeelNoPain, removeIgnoredWounds } from '../../core/feel-no-pain.ts';
import { ArrowLeft, ArrowRight, CheckCircle2, Crosshair, Dices, Swords, X } from 'lucide-react';
import { applyEnhancementStats, findEnhancement } from '../../core/enhancement-stats.ts';
import { getRollReminders, getUsedStratagemReminders, getWargearNotes, wargearIgnoresCover } from '../../core/roll-reminders.ts';
import { applyAttacksToGroup } from '../../core/battle-engine.ts';
import { buildDiceCoachPlan, getDamageRange, scaleWeaponCountToSurvivors, TARGET_PRESETS, type DiceCoachInput } from '../../core/dice-coach.ts';
import { getFactionConfig } from '../../core/faction-registry.ts';
import { getAttachedUnitGroup, isLedUnitAlive } from '../../core/formation-engine.ts';
import { KeywordPill, RuleText, TermLink } from '../../core/glossary-parser.tsx';
import { hasUnverifiedStats, UNVERIFIED_UNIT_NOTE_ZH } from '../../core/pending-data.ts';
import { findNextToFight } from '../../core/unit-groups.ts';
import { commandRerollRange, countCrits, countPasses, rerollDice, rollDice, rollExpression, rollIgnoredWounds, splitDiceToRoll, type TrayCheck, type TrayDie } from '../../core/dice-tray.ts';
import { describeTargetZh, getAntiKeywords, matchesTarget } from '../../core/weapon-keywords.ts';
import { getOpponentLiveUnits, getQuickTargetKeywords } from '../../core/quick-targets.ts';
import { getTeachingStages } from '../../core/teaching-stages.ts';
import { resolveUnitLoadout } from '../../core/wargear-engine.ts';
import { addResolvedWeapon, countUnresolvedWeapons, getDefaultWeaponId, getFightableWeapons, getResolvedIds, getShootableWeapons, isPistol, mustPickOneMelee } from '../../core/weapon-marks.ts';
import { getGuideForShot } from '../../factions/tau/ftgg-engine.ts';
import { useAppStore } from '../../store/useAppStore.ts';
import type { ActiveBattleState, ArmyRoster, FactionBaselineData, LiveUnitState } from '../../types/schema.ts';
import { CommandRerollHint } from './CommandRerollHint.tsx';
import { DiceTray, TrayStepper } from './DiceTray.tsx';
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

const totalCp = (b: ActiveBattleState) => b.myCp + b.oppCp;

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

  const firstWaiting = mode === 'melee' ? findNextToFight(aliveUnits) : (aliveUnits.find((u) => !u.hasShot) ?? aliveUnits[0]);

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
  const sheetRef = useRef<HTMLDivElement>(null);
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
  /** 用手機擲傷害時，說明擲出什麼 */
  const [damageNoteZh, setDamageNoteZh] = useState('');
  /** 花了「指揮重擲」的那一步，和花之前的數字；之後只能差 1 顆 */
  const [commandReroll, setCommandReroll] = useState<{ step: number; before: number; done: boolean; damage: Record<number, number>; cpLeft: number } | null>(null);
  const clearDamage = () => {
    setDamageRolls({});
    setIgnoredWounds(0);
    setDamageNoteZh('');
  };

  // 用手機擲的骰子；自己擲實體骰的人不會用到
  const [hitTray, setHitTray] = useState<{ dice: TrayDie[]; extras: number[]; attacks: number[] } | null>(null);
  const [woundTray, setWoundTray] = useState<TrayDie[] | null>(null);
  const [saveTray, setSaveTray] = useState<TrayDie[] | null>(null);
  /** 致命命中：命中擲出 6 的，直接致傷。毀滅創傷：暴擊致傷的，不能擋 */
  const [autoWounds, setAutoWounds] = useState(0);
  const [unblockable, setUnblockable] = useState(0);
  const [hitDiceCount, setHitDiceCount] = useState<number | null>(null);
  const [rollMods, setRollMods] = useState({ hit: 0, wound: 0 });
  /** 對手沒有正式兵牌時，玩家自己說目標是不是載具、怪獸…… */
  const [targetIs, setTargetIs] = useState<Record<string, boolean>>({});
  const clearTraysFrom = (step: 0 | 1 | 2) => {
    if (step === 0) {
      setHitTray(null);
      setAutoWounds(0);
    }
    if (step <= 1) {
      setWoundTray(null);
      setUnblockable(0);
    }
    setSaveTray(null);
  };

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
    setCommandReroll(null);
    // 換單位、武器或目標，距離就不同了
    setWithinHalfRange(false);
    setActualHits(null);
    setActualWounds(null);
    setActualFailedSaves(null);
    clearDamage();
    clearTraysFrom(0);
    setHitDiceCount(null);
    setRollMods({ hit: 0, wound: 0 });
    setTargetIs({});
    setStepIdx(0);
  };

  // 和左下角的按鈕做同一件事：先回上一步，在第一步才關掉
  useBackStep(isOpen, () => (stepIdx > 0 ? setStepIdx(stepIdx - 1) : onClose()));
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  // 關掉時也清空：不然下次打開的瞬間，門檻一變，上一次的骰子會被重新判定成這一次的結果
  useEffect(() => {
    setStepIdx(0);
    setCommandReroll(null);
    setRollAgain(false);
    setHasCover(coverFor(selectedOppId));
    setWithinHalfRange(false);
    setMoved3OrLess(true);
    setActualHits(null);
    setActualWounds(null);
    setActualFailedSaves(null);
    clearDamage();
    clearTraysFrom(0);
    setHitDiceCount(null);
    setRollMods({ hit: 0, wound: 0 });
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

  const myNotes = (u: LiveUnitState) => getWargearNotes(roster, faction, u);
  const pickedWeapon = availableWeapons.find((w) => w.profile.id === selectedWeaponId) ?? availableWeapons[0];
  const activeWeaponEntry = useMemo(
    () =>
      pickedWeapon &&
      mode === 'ranged' &&
      selectedLiveUnit &&
      !pickedWeapon.profile.keywords.some((k) => k.toUpperCase() === 'IGNORES COVER') &&
      wargearIgnoresCover(selectedLiveUnit, battle.liveUnits, faction, myNotes)
        ? { ...pickedWeapon, profile: { ...pickedWeapon.profile, keywords: [...pickedWeapon.profile.keywords, 'IGNORES COVER'] } }
        : pickedWeapon,
    [pickedWeapon, mode, selectedLiveUnit, battle.liveUnits, faction, roster]
  );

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
        // 不是正式兵牌，只知道大概是什麼
        keywords: getQuickTargetKeywords(selectedOpp.unitId),
        keywordsKnown: false,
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
    // 帶隊角色和被帶的小隊是同一支部隊，關鍵字要合起來看（19.03）
    const keywords = targetGroupOf(selectedOpp).flatMap((u) => {
      const sheet = baseline.units.find((x) => x.id === u.unitId);
      const picked = oppSlot.rosterSnapshot.units.find((x) => x.instanceId === u.instanceId);
      if (!sheet) return [];
      const own = picked ? resolveUnitLoadout(sheet, picked, oppSlot.factionId).effectiveKeywords : sheet.keywords;
      return [...own, ...sheet.factionKeywords];
    });
    return {
      toughness: stats.t,
      save: parseInt(stats.sv, 10) || 7,
      invuln: stats.invuln ? parseInt(stats.invuln, 10) || undefined : undefined,
      wounds: selectedOpp.woundsPerModel,
      feelNoPain: fnp < 7 ? fnp : null,
      stealth: (loadout?.effectiveKeywords ?? ds.keywords).some((k) => k.toUpperCase() === 'STEALTH'),
      keywords,
      keywordsKnown: true,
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

  const baseKeywords = oppTarget?.keywords ?? targetPreset.keywords;
  const targetKeywords = oppTarget?.keywordsKnown
    ? baseKeywords
    : [
        ...baseKeywords.filter((k) => targetIs[k] !== false),
        ...Object.keys(targetIs).filter((k) => targetIs[k]),
      ];
  const targetKeywordKey = [...new Set(targetKeywords)].sort().join('|');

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
      targetKeywords: targetKeywordKey.split('|'),
      hasCover: mode === 'melee' ? false : hasCover,
      targetHasStealth: mode === 'melee' ? false : targetHasStealth,
      isGuided: isTau && armyRulesOn && mode === 'ranged' ? isGuided : false,
      observerHasMarkerlight:
        isTau && armyRulesOn && mode === 'ranged' && isGuided ? observerHasMarkerlight : false,
      withinHalfRange: mode === 'ranged' ? withinHalfRange : false,
      moved3OrLess: mode === 'ranged' ? moved3OrLess : false,
      hitModifier: rollMods.hit,
      woundModifier: rollMods.wound,
    };
  }, [
    activeWeaponEntry,
    effectiveTarget.toughness,
    effectiveTarget.save,
    effectiveTarget.invuln,
    effectiveTarget.wounds,
    effectiveTarget.models,
    oppTarget?.feelNoPain,
    targetKeywordKey,
    mode,
    hasCover,
    targetHasStealth,
    isTau,
    armyRulesOn,
    isGuided,
    observerHasMarkerlight,
    withinHalfRange,
    moved3OrLess,
    rollMods,
  ]);
  const plan = useMemo(
    () =>
      planInput &&
      buildDiceCoachPlan({
        ...planInput,
        hitDice: hitDiceCount ?? undefined,
        actualHits: actualHits ?? undefined,
        actualWounds: actualWounds ?? undefined,
        actualFailedSaves: actualFailedSaves ?? undefined,
      }),
    [planInput, hitDiceCount, actualHits, actualWounds, actualFailedSaves]
  );

  const effects = plan?.effects;
  const hitCheck: TrayCheck = { need: plan?.hitNeeded ?? 7, critNeeded: 6 };
  const woundCheck: TrayCheck = {
    need: plan?.woundNeeded ?? 7,
    critNeeded: effects?.critWoundNeeded ?? 6,
  };
  const saveCheck: TrayCheck = { need: plan?.effectiveSave ?? 7 };

  const fillHits = (tray: NonNullable<typeof hitTray>) => {
    setHitTray(tray);
    setAutoWounds(effects?.lethal ? countCrits(tray.dice, 6) : 0);
    setActualHits(countPasses(tray.dice, hitCheck) + tray.extras.reduce((a, b) => a + b, 0));
    setActualWounds(null);
    setActualFailedSaves(null);
    clearDamage();
    clearTraysFrom(1);
  };
  const fillWounds = (dice: TrayDie[]) => {
    setWoundTray(dice);
    setUnblockable(effects?.devastating ? countCrits(dice, woundCheck.critNeeded!) : 0);
    setActualWounds(countPasses(dice, woundCheck) + autoWounds);
    setActualFailedSaves(null);
    clearDamage();
    clearTraysFrom(2);
  };
  const fillSaves = (dice: TrayDie[]) => {
    setSaveTray(dice);
    setActualFailedSaves(dice.length - countPasses(dice, saveCheck) + unblockable);
    clearDamage();
  };
  // 擲完才改掩體、目標種類或 ±1，已經擲出的骰子重新判定
  useEffect(() => {
    if (isOpen && hitTray) fillHits(hitTray);
  }, [hitCheck.need]);
  useEffect(() => {
    if (isOpen && woundTray) fillWounds(woundTray);
  }, [woundCheck.need, woundCheck.critNeeded]);
  useEffect(() => {
    if (isOpen && saveTray) fillSaves(saveTray);
  }, [saveCheck.need]);

  // 回到前面重擲，後面的數字會清掉，這次的重擲也跟著不算
  // 按「復原」把點數拿回來也一樣
  const rerollGone =
    commandReroll !== null &&
    (totalCp(battle) > commandReroll.cpLeft || (commandReroll.step === 3 ? Object.keys(damageRolls).length === 0 : [actualHits, actualWounds, actualFailedSaves][commandReroll.step] === null));
  useEffect(() => {
    if (rerollGone) setCommandReroll(null);
  }, [rerollGone]);

  if (!isOpen) return null;

  const reminders = [
    ...getUsedStratagemReminders(battle, mode),
    ...getRollReminders({
      role: 'attack',
      mode,
      baseline: faction,
      unit: selectedLiveUnit,
      units: battle.liveUnits,
      detachmentIds: armyRulesOn ? battle.selectedDetachmentIds : [],
      notesOf: myNotes,
    }),
    ...(oppSlot
      ? getRollReminders({
          role: 'defence',
          mode,
          baseline: getFactionConfig(oppSlot.factionId).baseline,
          unit: selectedOpp,
          units: oppArmy,
          detachmentIds: armyRulesOn ? oppSlot.selectedDetachmentIds : [],
          notesOf: (u) => getWargearNotes(oppSlot.rosterSnapshot, getFactionConfig(oppSlot.factionId).baseline, u),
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
  // 只有不知道對手是什麼的時候才問；有正式兵牌就自動判斷
  const antiConditions = oppTarget?.keywordsKnown
    ? []
    : [...new Set(getAntiKeywords(activeWeaponEntry?.profile.keywords ?? []).map((a) => a.target))].filter((t) => !t.startsWith('NON-'));
  const antiModifiers = antiConditions.map((cond) => {
    const on = matchesTarget(cond, targetKeywords);
    return {
      label: `目標是${describeTargetZh(cond)}`,
      testId: `dice-toggle-anti-${cond.toLowerCase().replace('/', '-')}`,
      on,
      toggle: () => {
        const names = cond.split('/');
        setTargetIs((prev) => ({
          ...prev,
          ...(on ? Object.fromEntries(names.map((n) => [n, false])) : { [names[0]]: true }),
        }));
      },
      show: true,
    };
  });
  const situational =
    mode === 'melee'
      ? []
      : [
          { label: '目標在掩體裡（命中難 1 點）', testId: 'dice-toggle-cover', on: hasCover, toggle: () => {
              coverByTarget.current.set(coverKey(selectedOppId), !hasCover);
              setHasCover(!hasCover);
            }, show: true },
          { label: '目標有隱匿 Stealth', testId: 'dice-toggle-stealth', on: targetHasStealth, toggle: () => setTargetHasStealth((v) => !v), show: targetHasStealth || !oppTarget || oppTarget.stealth },
          { label: '在一半射程內', testId: 'dice-toggle-half-range', on: withinHalfRange, toggle: () => { setWithinHalfRange((v) => !v); setHitDiceCount(null); }, show: hasWeaponKeyword('RAPID FIRE') || hasWeaponKeyword('MELTA') },
          { label: '這回合移動不超過 3"', testId: 'dice-toggle-stationary', on: moved3OrLess, toggle: () => setMoved3OrLess((v) => !v), show: hasWeaponKeyword('HEAVY') },
          { label: 'FTGG 引導', testId: 'dice-toggle-guided', on: isGuided, toggle: () => setIsGuided((v) => !v), show: isTau && armyRulesOn },
          { label: '標記光無視掩體', testId: 'dice-toggle-markerlight', on: observerHasMarkerlight, toggle: () => setObserverHasMarkerlight((v) => !v), show: isTau && armyRulesOn && isGuided },
        ].filter((m) => m.show);
  const modifiers = [...antiModifiers, ...situational];

  const rangeInches = parseInt(activeWeaponEntry?.profile.range ?? '', 10);
  const halfRangeZh = `「一半射程」：${
    rangeInches > 0 ? `這把槍射程 ${rangeInches}"，目標在 ${rangeInches / 2}" 內就勾。` : '目標在射程的一半以內就勾。'
  }${hasWeaponKeyword('MELTA') ? '勾了傷害會變高。' : '勾了會多擲幾顆。'}`;

  // 近戰把剛衝鋒、還沒打的排最上面，和部隊清單的「剛衝鋒，先打」一致
  const goesFirst = (lu: LiveUnitState) => mode === 'melee' && Boolean(lu.hasCharged) && !lu.hasFought;
  const unitOptions = [...aliveUnits.filter(goesFirst), ...aliveUnits.filter((lu) => !goesFirst(lu))];
  const optionStatus = (lu: LiveUnitState) => {
    const left = mode === 'ranged' ? getShotWeaponsLeft(lu, roster, faction) : 0;
    if (left > 0) return `還有 ${left} 把沒打`;
    return lu[actedKey] ? `✓ ${actedLabel}` : goesFirst(lu) ? '剛衝鋒，先打' : '';
  };

  // 合隊的角色和小隊各自記錄，按鈕要寫清楚標的是誰
  const isJoined = aliveUnits.some(
    (u) => u !== selectedLiveUnit && (u.attachedToInstanceId === selectedLiveUnit?.instanceId || u.instanceId === selectedLiveUnit?.attachedToInstanceId)
  );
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
  // 指揮重擲改過的那一顆；其他的都鎖住
  const damageBefore = commandReroll?.step === 3 ? commandReroll.damage : null;
  const rerolledDamage = damageBefore ? rawDamageList.map((_, i) => i).find((i) => damageRolls[i] !== damageBefore[i]) : undefined;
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
  const hitsCapped = Boolean(plan) && !plan!.attackRoll && !plan!.effects.torrent;
  const rollCounters = [
    {
      question: '剛才命中幾顆？',
      name: '命中數',
      actual: actualHits,
      value: plan?.carried.hits ?? 0,
      // 顆數能在上面改的才擋；攻擊數要擲的和自動命中的改用下面的提醒，免得擋到別的規則多給的攻擊
      max: hitsCapped ? plan!.maxHits : Infinity,
      set: (v: number) => {
        clearTraysFrom(0);
        setActualHits(v);
        setActualWounds(null);
        setActualFailedSaves(null);
        clearDamage();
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
        clearTraysFrom(1);
        setActualWounds(v);
        setActualFailedSaves(null);
        clearDamage();
      },
    },
    {
      question: '對手沒擋下幾顆？',
      name: '未擋下數',
      actual: actualFailedSaves,
      value: plan?.carried.failedSaves ?? 0,
      max: actualWounds ?? actualHits ?? Infinity,
      set: (v: number) => {
        clearTraysFrom(2);
        setActualFailedSaves(v);
        clearDamage();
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
  const guessing = isEstimate && !unitDone && !needsTarget && !nothingLeft && !(stepIdx === 2 && currentStep?.isUnmodifiableFail);
  const stepLabel = (verb: string) => {
    const c = rollCounters[stepIdx];
    // 對手完全擋不了：不用擲，也就沒有「平均」
    if (stepIdx === 2 && currentStep?.isUnmodifiableFail && isEstimate) return `${c.value} 顆都擋不了，下一步`;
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
    planInput ? buildDiceCoachPlan({ ...planInput, hitDice: hitDiceCount ?? undefined, actualHits: actual.hits, actualWounds: actual.wounds }).carried : null;
  /** 用手機擲的，重擲也在手機上按，數字會自己改 */
  const rerollSteps = (tray: unknown, passZh: string, byHandZh: string) =>
    tray
      ? { howZh: `只能重擲 1 顆。花完點數，在上面點 1 顆沒${passZh}的。別的規則要重擲的先擲完。`, afterZh: '現在點 1 顆骰子重擲。' }
      : { howZh: `只能挑 1 顆沒${passZh}的重擲。`, afterZh: byHandZh };
  const rerollHere = commandReroll?.step === stepIdx ? commandReroll : null;
  const trayReroll = rerollHere ? (rerollHere.done ? ('done' as const) : ('ready' as const)) : undefined;
  const startCommandReroll = () =>
    setCommandReroll({ step: stepIdx, before: [actualHits, actualWounds, actualFailedSaves][stepIdx] ?? 0, done: false, damage: damageRolls, cpLeft: totalCp(useAppStore.getState().battle ?? battle) });
  /** 骰盤上重擲完：是用指揮重擲的，就鎖起來 */
  const finishTrayReroll = () => setCommandReroll((r) => (r?.step === stepIdx ? { ...r, done: true } : r));
  const renderRerollHint = () => {
    if (!plan || !planInput || !currentStep || rerollHere) return null;
    const sharedPhone = battle.dualViewMode === 'single-phone';
    const rerollKey = [stepIdx, actualHits, actualWounds, actualFailedSaves, ...Object.values(damageRolls)].join('-');
    const hits = actualHits ?? undefined;
    const wounds = actualWounds ?? undefined;
    if (stepIdx === 0 && actualHits !== null && !currentStep.isAutoSuccess) {
      if (actualHits >= Math.min(averageOf({})!.hits, plan.suggestedAttackCount)) return null;
      return (
        <CommandRerollHint onUsed={startCommandReroll} revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="命中比平均少，" {...rerollSteps(hitTray, '命中', '重擲命中了，就按＋加 1 顆。')} />
      );
    }
    if (stepIdx === 1 && actualWounds !== null && actualWounds < averageOf({ hits })!.wounds) {
      return (
        <CommandRerollHint onUsed={startCommandReroll} revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="致傷比平均少，" {...rerollSteps(woundTray, '致傷', '重擲致傷了，就按＋加 1 顆。')}
          checkZh={hasWeaponKeyword('TWIN-LINKED') ? '那顆還沒重擲過。這把是雙聯，已經用雙聯重擲過的骰不能再重擲。' : undefined} />
      );
    }
    if (stepIdx === 2 && sharedPhone && selectedOpp && oppSlot && actualFailedSaves !== null && !currentStep.isUnmodifiableFail) {
      if (actualFailedSaves <= averageOf({ hits, wounds })!.failedSaves) return null;
      return (
        <CommandRerollHint onUsed={startCommandReroll} revealKey={rerollKey} battle={battle} by="opponent" targetInstanceId={selectedOpp.instanceId}
          titleZh="擋下的比平均少，" {...rerollSteps(saveTray, '擋下', '重擲擋下了，就按 − 減 1 顆。')}
          checkZh="那顆真的有擲過豁免，而且還沒重擲過。直接變致命傷、不能擋的不能重擲。" />
      );
    }
    // 有不知痛時填的是擋完的結果，看不出傷害骰擲得好不好
    if (stepIdx === 3 && damageIsRandom && feelNoPain === null) {
      const average = (damageRange.min + damageRange.max) / 2;
      if (!Object.values(damageRolls).some((d) => d < average)) return null;
      return (
        <CommandRerollHint onUsed={startCommandReroll} revealKey={rerollKey} battle={battle} by="mine" targetInstanceId={selectedLiveUnit?.instanceId}
          titleZh="有傷害擲得比平均低，" howZh="挑 1 顆傷害骰重擲。" afterZh="把那一顆改成新的傷害。" />
      );
    }
    return null;
  };

  const renderDiceTray = () => {
    if (!plan || !currentStep || !effects || stepIdx > 2) return null;
    // 自己擲實體骰、花了指揮重擲：不能再用手機整組重擲
    if (rerollHere && ![hitTray, woundTray, saveTray][stepIdx]) return null;
    const modRow = (which: 'hit' | 'wound') => (
      <TrayStepper
        labelZh={`別的規則讓${which === 'hit' ? '命中' : '致傷'}骰加減（最多 1）`}
        value={rollMods[which]}
        min={-1}
        max={1}
        signed
        onChange={(v) => setRollMods((m) => ({ ...m, [which]: v }))}
      />
    );
    const options = (children: React.ReactNode, titleZh: string) => (
      <details className="text-[13px]">
        <summary className="min-h-[44px] py-3 font-bold text-[var(--text-muted)] cursor-pointer">{titleZh}</summary>
        <div className="space-y-2 pb-1">{children}</div>
      </details>
    );

    if (stepIdx === 0) {
      const fixedCount = plan.suggestedAttackCount;
      const rollAttacks = () => {
        const attacks = plan.attackRoll ? plan.attackRoll.dice.map((d) => rollExpression(d)) : [];
        const total = plan.attackRoll ? attacks.reduce((a, b) => a + b, plan.attackRoll.plus) : fixedCount;
        return { attacks, total };
      };
      if (effects.torrent) {
        // 自動命中，只有攻擊數要擲
        if (!plan.attackRoll) return null;
        return (
          <DiceTray
            key="torrent"
            dice={null}
            check={hitCheck}
            passZh="命中"
            markCrits={false}
            rollZh={`用手機擲攻擊數（${currentStep.diceCountLabel}）`}
            onRoll={() => rollCounters[0].set(rollAttacks().total)}
            onReroll={() => undefined}
          />
        );
      }
      const extrasFor = (dice: TrayDie[], prev?: { dice: TrayDie[]; extras: number[] }) =>
        dice.map((d, i) =>
          !effects.sustained || d.value < 6 ? 0 : prev && prev.dice[i] === d ? prev.extras[i] : rollExpression(effects.sustained)
        );
      const crits = hitTray ? countCrits(hitTray.dice, 6) : 0;
      const extra = hitTray?.extras.reduce((a, b) => a + b, 0) ?? 0;
      return (
        <DiceTray
          key="hit"
          commandReroll={trayReroll}
          dice={hitTray?.dice ?? null}
          check={hitCheck}
          passZh="命中"
          markCrits={effects.lethal || Boolean(effects.sustained)}
          rollZh={plan.attackRoll ? '用手機擲（先擲攻擊數，再擲命中）' : `用手機擲 ${fixedCount} 顆`}
          options={options(
            <>
              {!plan.attackRoll && !hitTray && (
                <TrayStepper labelZh="改成擲幾顆（例如有的模型打不到）" value={fixedCount} min={1} max={120} onChange={(v) => {
                  setHitDiceCount(v);
                  // 骰子變少了，命中數不能比骰子多
                  const most = (plan.maxHits / fixedCount) * v;
                  if (actualHits !== null && actualHits > most) rollCounters[0].set(most);
                }} />
              )}
              {modRow('hit')}
            </>,
            plan.attackRoll || hitTray ? '有規則加減命中？' : '要改顆數，或有規則加減命中？'
          )}
          summaryZh={
            hitTray
              ? [
                  hitTray.attacks.length > 0 ? `攻擊數擲出 ${hitTray.attacks.join('、')}，共 ${hitTray.dice.length} 顆。` : '',
                  extra > 0
                    ? `${actualHits} 顆命中（含連擊多出的 ${extra} 顆）。`
                    : `${countPasses(hitTray.dice, hitCheck)} 顆命中。`,
                  effects.lethal && crits > 0 ? `其中 ${crits} 顆是 6，直接致傷。` : '',
                ].join('')
              : undefined
          }
          onRoll={() => {
            const { attacks, total } = rollAttacks();
            const dice = rollDice(total);
            fillHits({ dice, extras: extrasFor(dice), attacks });
          }}
          onReroll={(picked) => {
            if (!hitTray) return;
            const dice = rerollDice(hitTray.dice, picked);
            fillHits({ ...hitTray, dice, extras: extrasFor(dice, hitTray) });
            finishTrayReroll();
          }}
        />
      );
    }

    if (stepIdx === 1) {
      const { toRoll, skipped: auto } = splitDiceToRoll(plan.carried.hits, autoWounds);
      if (plan.carried.hits === 0) return null;
      const crits = woundTray ? countCrits(woundTray, woundCheck.critNeeded!) : 0;
      return (
        <DiceTray
          key="wound"
          dice={woundTray}
          check={woundCheck}
          passZh="致傷"
          markCrits={effects.devastating}
          rollZh={toRoll > 0 ? `用手機擲 ${toRoll} 顆` : `不用擲，直接算 ${auto} 顆致傷`}
          rerollNoteZh={hasWeaponKeyword('TWIN-LINKED') ? '這把是雙聯，沒致傷的可以重擲。' : undefined}
          beforeRoll={
            <>
              {effects.lethal &&
                (hitTray ? (
                  auto > 0 && <p className="text-sm font-bold">命中有 {auto} 顆是 6，直接致傷，剩下 {toRoll} 顆要擲。</p>
                ) : (
                  <TrayStepper labelZh="命中時擲出幾顆 6？（直接致傷，不用擲）" value={auto} max={plan.carried.hits} onChange={setAutoWounds} />
                ))}
            </>
          }
          summaryZh={
            woundTray
              ? [
                  `${countPasses(woundTray, woundCheck) + auto} 顆致傷${auto > 0 ? `（含直接致傷的 ${auto} 顆）` : ''}。`,
                  effects.devastating && crits > 0 ? `其中 ${crits} 顆是毀滅創傷，對手不能擋。` : '',
                ].join('')
              : undefined
          }
          options={toRoll > 0 && options(modRow('wound'), '有規則加減致傷？')}
          onRoll={() => fillWounds(rollDice(toRoll))}
          freeReroll={hasWeaponKeyword('TWIN-LINKED')}
          commandReroll={trayReroll}
          onReroll={(picked) => {
            if (!woundTray) return;
            fillWounds(rerollDice(woundTray, picked));
            finishTrayReroll();
          }}
        />
      );
    }

    if (currentStep.isUnmodifiableFail || plan.carried.wounds === 0) return null;
    const { toRoll: toSave, skipped: cannotBlock } = splitDiceToRoll(plan.carried.wounds, unblockable);
    return (
      <DiceTray
        key="save"
        dice={saveTray}
        check={saveCheck}
        passZh="擋下"
        markCrits={false}
        rollZh={toSave > 0 ? `對手同意的話，幫他擲 ${toSave} 顆` : `不用擲，${cannotBlock} 顆都不能擋`}
        beforeRoll={
          effects.devastating &&
          (woundTray ? (
            cannotBlock > 0 && <p className="text-sm font-bold">有 {cannotBlock} 顆是毀滅創傷，不能擋，對手只擲 {toSave} 顆。</p>
          ) : (
            <TrayStepper
              labelZh={`致傷時擲出幾顆 ${woundCheck.critNeeded === 6 ? '6' : `${woundCheck.critNeeded} 以上`}？（對手不能擋）`}
              value={cannotBlock}
              max={plan.carried.wounds}
              onChange={setUnblockable}
            />
          ))
        }
        summaryZh={
          saveTray
            ? `擋下 ${countPasses(saveTray, saveCheck)} 顆，沒擋下 ${saveTray.length - countPasses(saveTray, saveCheck) + cannotBlock} 顆${cannotBlock > 0 ? `（含不能擋的 ${cannotBlock} 顆）` : ''}。`
            : undefined
        }
        onRoll={() => fillSaves(rollDice(toSave))}
        commandReroll={trayReroll}
        onReroll={(picked) => {
          if (!saveTray) return;
          fillSaves(rerollDice(saveTray, picked));
          finishTrayReroll();
        }}
      />
    );
  };

  /** 傷害是骰子、或對手有不知痛時，也可以用手機擲 */
  // 上面大字的顆數要和按鈕、實體骰一致：不用擲的先扣掉
  const skippedDice =
    plan && stepIdx === 1
      ? splitDiceToRoll(plan.carried.hits, autoWounds)
      : plan && stepIdx === 2 && !currentStep?.isUnmodifiableFail
        ? splitDiceToRoll(plan.carried.wounds, unblockable)
        : { toRoll: 0, skipped: 0 };

  const rollDamage = () => {
    if (!plan || !activeWeaponEntry) return;
    if (askIgnoredWounds) {
      const ignored = rollIgnoredWounds(failedSaves, feelNoPain!);
      setIgnoredWounds(ignored);
      setDamageNoteZh(`不知痛擲了 ${failedSaves} 顆，擋掉 ${ignored} 點。`);
      return;
    }
    const base = activeWeaponEntry.profile.damage;
    const bonus = damageRange.max - getDamageRange(base).max;
    const rolled = Array.from({ length: failedSaves }, () => rollExpression(base) + bonus);
    const ignored = rolled.map((d) => (feelNoPain === null ? 0 : rollIgnoredWounds(d, feelNoPain)));
    setDamageRolls(Object.fromEntries(rolled.map((d, i) => [i, d - ignored[i]])));
    setDamageNoteZh(
      `${damageIsRandom ? `傷害擲出 ${rolled.join('、')}。` : ''}${
        feelNoPain === null ? '' : `不知痛擋掉 ${ignored.reduce((a, b) => a + b, 0)} 點。`
      }`
    );
  };

  const hitsNoteZh =
    stepIdx !== 0 || !plan || actualHits === null || actualHits < plan.maxHits
      ? ''
      : hitsCapped
        ? hitTray || actualHits === 0
          ? ''
          : `最多就是 ${plan.maxHits} 顆。有規則多給骰子的話，先在上面「要改顆數」加。`
        : actualHits > plan.maxHits
          ? `這把最多命中 ${plan.maxHits} 顆，確定有別的規則多給攻擊嗎？`
          : '';

  const renderActualCounter = () => {
    const c = rollCounters[stepIdx];
    if (!currentStep || !c) return null;
    // 骰子多的武器才出現 ±5，不用一直按
    const manyDice = (plan?.suggestedAttackCount ?? 0) >= 10 && !rerollHere;
    // 用過指揮重擲：骰盤上擲的就不能手動改，自己擲的只能差 1 顆
    const sustainedMax = stepIdx === 0 && effects?.sustained ? getDamageRange(effects.sustained).max : 0;
    const inTray = [hitTray, woundTray, saveTray][stepIdx] !== null;
    const range = !rerollHere
      ? { min: 0, max: c.max }
      : inTray
        ? { min: c.value, max: c.value }
        : commandRerollRange(rerollHere.before, stepIdx === 2 ? -1 : 1, sustainedMax);
    const low = range.min;
    const high = Math.min(c.max, range.max);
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
              disabled={c.value <= low}
              onClick={() => c.set(Math.max(0, c.value - 5))}
              className={btnClass}
            >
              −5
            </button>
          )}
          <button
            type="button"
            aria-label={`減少${c.name}`}
            disabled={c.value <= low}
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
            disabled={c.value >= high}
            onClick={() => c.set(Math.min(c.max, c.value + 1))}
            className={btnClass}
          >
            +
          </button>
          {manyDice && (
            <button
              type="button"
              aria-label={`${c.name}加 5`}
              disabled={c.value >= high}
              onClick={() => c.set(Math.min(c.max, c.value + 5))}
              className={btnClass}
            >
              +5
            </button>
          )}
        </div>
        {rerollHere && !inTray && (
          <p data-testid="dice-reroll-limit" className="w-full rounded-lg border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)] px-2.5 py-2 text-sm font-bold leading-relaxed">
            指揮重擲只重擲 1 顆，所以最多{stepIdx === 2 ? '少' : '多'} {high - low} 顆{sustainedMax > 0 ? '（含連擊）' : ''}。重擲還是沒過，就不用改。
          </p>
        )}
        {hitsNoteZh && (
          <p data-testid="dice-hits-note" className="w-full text-[13px] font-bold text-[var(--status-warn-text)]">{hitsNoteZh}</p>
        )}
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

  const diceTray = renderDiceTray();
  // 沒擲過就把「擲骰」放在底部固定列：小螢幕要往下捲才看得到骰子，新手會一路按平均值過去
  const showRollButton = guessing && diceTray !== null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="逐步擲骰教學卡"
      data-testid="dice-step-coach-sheet"
      ref={sheetRef}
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
            {unitOptions.map((lu) => (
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
          {mode === 'ranged' && moved3OrLess && hasWeaponKeyword('HEAVY') && (
            <p data-testid="dice-heavy-preset" className="text-xs font-bold leading-relaxed text-[var(--text-main)]">
              已先當成這隊沒什麼移動，命中比較容易。這回合移動超過 3" 就點一下取消。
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
                  {skippedDice.skipped > 0 ? `${skippedDice.toRoll} 顆` : currentStep.diceCountLabel}
                </div>
                {skippedDice.skipped > 0 && (
                  <div data-testid="dice-skipped" className="text-xs font-bold text-[var(--text-muted)]">
                    另外 {skippedDice.skipped} 顆{stepIdx === 1 ? '直接致傷' : '不能擋'}
                  </div>
                )}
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
            {diceTray}
            {renderActualCounter()}
            {renderRerollHint()}

            {stepIdx === 3 && selectedOpp && onApplyDamageToOpponent && (
              <div className="space-y-2.5">
                {feelNoPain !== null && failedSaves > 0 && (
                  <p data-testid="dice-coach-fnp" className="rounded-xl bg-[var(--bg-inset)] px-3 py-2 text-sm leading-relaxed">
                    <b>對手有不知痛 {feelNoPain}+：</b>每扣 1 點血之前，對手先擲 1 顆 D6，{feelNoPain} 以上那點就不扣。{getTeachingStages(battle).cp && '不知痛的骰不能用「指揮重擲」。'}
                  </p>
                )}
                {estimateZh && !damageNoteZh && !(damagePerAttackEntered && damageList.every((d) => d != null)) && (
                  <p data-testid="dice-coach-estimate" className="rounded-xl border border-[var(--faction-primary)]/50 px-3 py-2 text-sm font-bold leading-relaxed">
                    {estimateZh}。
                    <span className="block text-xs font-normal text-[var(--text-muted)]">這是估計，還沒扣血。</span>
                  </p>
                )}
                {rerollHere && (
                  <p data-testid="dice-reroll-limit" className="rounded-lg border border-[var(--accent-gold)]/60 bg-[var(--accent-gold-bg)] px-2.5 py-2 text-sm font-bold leading-relaxed">
                    指揮重擲只能改 1 顆傷害。改了一顆，其他就鎖住。
                  </p>
                )}
                {!rerollHere && (askIgnoredWounds || (damagePerAttackEntered && failedSaves > 0)) && (
                  <>
                    <button
                      type="button"
                      data-testid="dice-tray-damage"
                      onClick={rollDamage}
                      className="w-full min-h-[48px] rounded-xl border border-[var(--faction-primary)] bg-[var(--faction-soft)] px-3 text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Dices className="w-5 h-5 shrink-0" />
                      {damageNoteZh ? '全部重來' : `用手機擲${damageIsRandom ? '傷害' : ''}${damageIsRandom && feelNoPain !== null ? '和' : ''}${feelNoPain !== null ? '不知痛' : ''}`}
                    </button>
                    {damageNoteZh && (
                      <p data-testid="dice-tray-damage-note" className="text-sm font-bold">
                        {damageNoteZh}
                        {damagePerAttackEntered && (
                          <span className="block text-xs font-normal text-[var(--text-muted)]">只重擲其中一顆的話，擲完改下面那一格。</span>
                        )}
                      </p>
                    )}
                  </>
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
                          disabled={rerolledDamage !== undefined && rerolledDamage !== i}
                          onChange={(e) => {
                            setDamageNoteZh('');
                            setDamageRolls((prev) => ({ ...prev, [i]: Number(e.target.value) }));
                          }}
                          className="min-h-[44px] rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-sm font-bold text-[var(--text-main)] disabled:opacity-40"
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
            onClick={() => {
              const acted = !selectedLiveUnit[actedKey];
              onMarkActed(selectedLiveUnit.instanceId, acted);
              // 這顆鈕是「不擲了」：標好就收掉卡片，取消標記才留著
              if (acted) onClose();
            }}
            className="w-full min-h-[44px] rounded-xl border border-[var(--border-main)] text-sm font-bold text-[var(--text-muted)] cursor-pointer"
          >
            {selectedLiveUnit[actedKey] ? `✓ ${actedLabel}，點一下取消` : `不用擲了，標記${isJoined ? `「${selectedLiveUnit.nameZh}」` : '這隊'}${actedLabel}`}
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
          <span className={showRollButton ? 'sr-only' : undefined}>{stepIdx > 0 ? '上一步' : '關閉'}</span>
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
          data-guess={guessing || undefined}
          className={`flex-1 min-h-[52px] rounded-2xl px-3 font-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            // 還沒擲骰時，亮的是上面的「用手機擲」，免得一路按到底都沒擲
            guessing
              ? 'border border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-main)] text-sm'
              : 'text-base gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)]'
          }`}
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
                : showRollButton
                  ? `照平均 ${rollCounters[stepIdx].value} 顆算`
                  : nextLabels[stepIdx]}
          </span>
          {!needsTarget && !unitDone && stepIdx < 3 && !nothingLeft && !showRollButton && <ArrowRight className="w-5 h-5" />}
        </button>
        {showRollButton && (
          <button
            type="button"
            data-testid="dice-coach-roll-btn"
            onClick={() => {
              const roll = sheetRef.current?.querySelector<HTMLButtonElement>('[data-testid="dice-tray-roll"]');
              roll?.click();
              stepsRef.current?.scrollIntoView({ block: 'start' });
            }}
            className="flex-1 min-h-[52px] rounded-2xl px-3 gd-lit gd-cta bg-[var(--faction-primary)] text-[var(--faction-on-primary)] text-base font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Dices className="w-5 h-5 shrink-0" />
            <span className="whitespace-nowrap">{stepIdx === 2 ? '幫對手擲' : '用手機擲'}</span>
          </button>
        )}
      </footer>
    </div>
  );
};
