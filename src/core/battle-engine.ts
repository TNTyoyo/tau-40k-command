import { getEnhancementStatChanges } from './enhancement-stats.ts';
import { getOpponentLiveUnits } from './quick-targets.ts';
import { getTurnOwnerZh } from './side-labels.ts';
import type {
  ActiveBattleState,
  ArmyRoster,
  BattleMissionSetup,
  BattlePlayerSlot,
  FactionBaselineData,
  ForceDispositionId,
  LiveUnitState,
  PhaseActionMark,
  PhaseId,
  Stratagem,
  UnitDatasheet,
} from '../types/schema.ts';
import { captureOpeningFormation, withUnitNumbers } from './formation-engine.ts';
import {
  FORCE_DISPOSITION_MAP,
  getPrimaryMissionForPairing,
  getUnlockedDispositionsForRoster,
  MISSION_DECK_11E_NAME,
  PRIMARY_VP_CAP_11E,
  SECONDARY_VP_CAP_11E,
} from '../data/mission-deck-11e.ts';
import { createInitialMiracleDiceState } from '../factions/adepta-sororitas/miracle-dice-engine.ts';
import { createInitialDoctrinaState } from '../factions/adeptus-mechanicus/doctrina-engine.ts';
import {
  clearBattleFocusPhaseLocks,
  createInitialBattleFocusState,
  resetBattleFocusForNewRound,
} from '../factions/aeldari/battle-focus-engine.ts';
import {
  clearAllGuardOrdersOnMyCommandStart,
  createInitialVoiceOfCommandState,
} from '../factions/astra-militarum/voice-of-command-engine.ts';
import { createInitialShadowOfChaosState } from '../factions/chaos-daemons/shadow-of-chaos-engine.ts';
import { createInitialHarbingersState } from '../factions/chaos-knights/harbingers-engine.ts';
import {
  createInitialKatahState,
  readyAllKatahUnits,
} from '../factions/custodes/katah-engine.ts';
import { createInitialNurglesGiftState } from '../factions/death-guard/nurgles-gift-engine.ts';
import {
  clearEmpoweredUnitsOnPhaseChange,
  createInitialPowerFromPainState,
} from '../factions/drukhari/power-from-pain-engine.ts';
import {
  clearTargetedEnemiesThisPhase,
  createInitialThrillSeekersState,
} from '../factions/emperors-children/thrill-seekers-engine.ts';
import { createInitialCultAmbushState } from '../factions/genestealer-cults/cult-ambush-engine.ts';
import { createInitialGateOfInfinityState } from '../factions/grey-knights/gate-of-infinity-engine.ts';
import { createInitialAssignedAgentsState } from '../factions/imperial-agents/assigned-agents-engine.ts';
import { createInitialCodeChivalricState } from '../factions/imperial-knights/code-chivalric-engine.ts';
import { createInitialPrioritisedEfficiencyState } from '../factions/leagues-of-votann/prioritised-efficiency-engine.ts';
import {
  createInitialWaaaghState,
  tickWaaaghOnTurnSwitch,
} from '../factions/orks/waaagh-engine.ts';
import {
  createInitialCombatDoctrinesState,
  expireCombatDoctrineOnMyCommandStart,
  isSpaceMarinesFamily,
} from '../factions/space-marines/combat-doctrines-engine.ts';
import {
  createInitialCabalRitualsState,
  resetCabalRitualsForNewTurn,
} from '../factions/thousand-sons/cabal-rituals-engine.ts';
import { createInitialTyranidsShadowState } from '../factions/tyranids/synapse-engine.ts';
import {
  createInitialBlessingsOfKhorneState,
  resetBlessingsForNewRound,
} from '../factions/world-eaters/blessings-engine.ts';
import { CORE_RULES, evaluateRoster, getActiveDetachments } from './builder-engine.ts';
import {
  findFactionConfig,
  getFactionById,
  getFactionConfig,
  synthesizeUnitForFaction,
} from './faction-registry.ts';

export const PHASE_ORDER: PhaseId[] = ['command', 'movement', 'shooting', 'charge', 'fight'];

export function createBattleFromRoster(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  opponentFaction = '未指定對手',
  missionPack = MISSION_DECK_11E_NAME,
  forceDisposition = '標準規則',
  goingFirst = true
): ActiveBattleState {
  const summary = evaluateRoster(roster, faction);
  const unlockedA = getUnlockedDispositionsForRoster(roster, faction);
  const dispositionA: ForceDispositionId = unlockedA[0] ?? 'take-and-hold';
  const dispositionB: ForceDispositionId = 'take-and-hold';
  const primaryA = getPrimaryMissionForPairing(dispositionA, dispositionB);
  const primaryB = getPrimaryMissionForPairing(dispositionB, dispositionA);
  const missionSetup: BattleMissionSetup = {
    missionDeck: 'chapter-approved-2026-27',
    dispositionA,
    dispositionB,
    primaryMissionIdA: primaryA.id,
    primaryMissionIdB: primaryB.id,
    layout: 'A',
    twistEnabled: false,
    attacker: goingFirst ? 'A' : 'B',
    defender: goingFirst ? 'B' : 'A',
    firstTurn: goingFirst ? 'A' : 'B',
  };
  const liveUnits = buildLiveUnitsFromRoster(roster, faction);

  return {
    id: `battle-${Date.now()}`,
    rosterId: roster.id,
    rosterName: roster.name,
    factionId: roster.factionId,
    selectedDetachmentIds: [...roster.selectedDetachmentIds],
    opponentFaction,
    missionPack,
    forceDisposition,
    missionSetup,
    goingFirst,
    setupCompleted: false,
    preGameCheckedIds: [],
    round: 1,
    activeTurn: goingFirst ? 'mine' : 'opponent',
    phase: 'command',
    myCp: 0,
    oppCp: 0,
    myPaintedBonus: false,
    oppPaintedBonus: false,
    secondaryMode: 'tactical',
    extraCpEarnedRounds: [],
    activeSecondaries: [],
    roundScores: [1, 2, 3, 4, 5].map((round) => ({
      round,
      myPrimary: 0,
      mySecondary: 0,
      oppPrimary: 0,
      oppSecondary: 0,
    })),
    liveUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    katah:
      roster.factionId === 'adeptus-custodes'
        ? createInitialKatahState(liveUnits, faction, goingFirst ? 'R1-mine' : 'R0-init')
        : undefined,
    waaagh: roster.factionId === 'orks' ? createInitialWaaaghState() : undefined,
    combatDoctrines: isSpaceMarinesFamily(roster.factionId)
      ? createInitialCombatDoctrinesState()
      : undefined,
    gateOfInfinity: roster.factionId === 'grey-knights' ? createInitialGateOfInfinityState() : undefined,
    nurglesGift: roster.factionId === 'death-guard' ? createInitialNurglesGiftState() : undefined,
    tyranidsShadow: roster.factionId === 'tyranids' ? createInitialTyranidsShadowState() : undefined,
    voiceOfCommand:
      roster.factionId === 'astra-militarum' ? createInitialVoiceOfCommandState() : undefined,
    miracleDice:
      roster.factionId === 'adepta-sororitas' ? createInitialMiracleDiceState() : undefined,
    blessingsOfKhorne:
      roster.factionId === 'world-eaters' ? createInitialBlessingsOfKhorneState(1) : undefined,
    cabalRituals:
      roster.factionId === 'thousand-sons' ? createInitialCabalRitualsState(1) : undefined,
    battleFocus:
      roster.factionId === 'aeldari'
        ? createInitialBattleFocusState(
            roster.battleSize,
            roster.selectedDetachmentIds,
            roster.units.some((u) => u.enhancementId === 'ae-enh-wh-strategist'),
            1
          )
        : undefined,
    powerFromPain:
      roster.factionId === 'drukhari'
        ? createInitialPowerFromPainState(
            roster.selectedDetachmentIds,
            roster.units.map((u) => u.unitId)
          )
        : undefined,
    cultAmbush:
      roster.factionId === 'genestealer-cults'
        ? createInitialCultAmbushState(
            roster.battleSize,
            roster.units.some((u) => u.enhancementId === 'gsc-enh-xc-deeds')
          )
        : undefined,
    prioritisedEfficiency:
      roster.factionId === 'leagues-of-votann'
        ? createInitialPrioritisedEfficiencyState()
        : undefined,
    doctrinaImperatives:
      roster.factionId === 'adeptus-mechanicus' ? createInitialDoctrinaState(1) : undefined,
    thrillSeekers:
      roster.factionId === 'emperors-children' ? createInitialThrillSeekersState() : undefined,
    codeChivalric:
      roster.factionId === 'imperial-knights' ? createInitialCodeChivalricState() : undefined,
    harbingersOfDread:
      roster.factionId === 'chaos-knights' ? createInitialHarbingersState() : undefined,
    shadowOfChaos:
      roster.factionId === 'chaos-daemons' ? createInitialShadowOfChaosState() : undefined,
    assignedAgents:
      roster.factionId === 'imperial-agents' ? createInitialAssignedAgentsState() : undefined,
    cpLedger: [],
    logs: [
      {
        id: `log-init-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: 1,
        turn: goingFirst ? 'mine' : 'opponent',
        phase: 'command',
        message: `建立對戰：${roster.name} vs ${opponentFaction}`,
      },
    ],
    analytics: {
      roundsPlayed: 1,
      cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      observerCasualties: [],
      finalMyCp: 0,
    },
    startedAt: new Date().toISOString(),
  };
}

export function isBelowHalfStrength(u: LiveUnitState): boolean {
  if (u.deploymentStatus === 'destroyed' || u.currentModels <= 0) return false;
  if (u.maxModels === 1) {
    return u.currentModelWounds < u.woundsPerModel / 2;
  }
  return u.currentModels < u.maxModels / 2;
}

export function isDamagedVehicle(u: LiveUnitState, damagedThreshold?: number): boolean {
  if (!damagedThreshold || u.maxModels > 1 || u.deploymentStatus === 'destroyed') return false;
  return u.currentModelWounds > 0 && u.currentModelWounds <= damagedThreshold;
}

export function calculateReservesStatus(
  liveUnits: LiveUnitState[],
  pointsLimit: number
): {
  strategicPoints: number;
  strategicCap: number;
  totalReservesPoints: number;
  totalReservesCap: number;
  strategicExceeded: boolean;
  totalExceeded: boolean;
} {
  const strategicPoints = liveUnits
    .filter((u) => u.deploymentStatus === 'strategic-reserves')
    .reduce((sum, u) => sum + u.points, 0);
  const deepStrikePoints = liveUnits
    .filter((u) => u.deploymentStatus === 'deep-strike')
    .reduce((sum, u) => sum + u.points, 0);
  const totalReservesPoints = strategicPoints + deepStrikePoints;
  const strategicCap = Math.floor(pointsLimit * 0.25);
  const totalReservesCap = Math.floor(pointsLimit * 0.5);

  return {
    strategicPoints,
    strategicCap,
    totalReservesPoints,
    totalReservesCap,
    strategicExceeded: strategicPoints > strategicCap,
    totalExceeded: totalReservesPoints > totalReservesCap,
  };
}

export function getRelevantStratagems(
  battle: ActiveBattleState,
  faction: FactionBaselineData
): Stratagem[] {
  const detachmentStrats = getActiveDetachments(
    {
      id: battle.rosterId,
      name: battle.rosterName,
      factionId: battle.factionId,
      battleSize: 'strike-force',
      selectedDetachmentIds: battle.selectedDetachmentIds,
      units: [],
      updatedAt: '',
    },
    faction
  ).flatMap((d) => d.stratagems);

  const all = [...detachmentStrats, ...CORE_RULES.coreStratagems];
  const turnKey = battle.activeTurn === 'mine' ? 'your' : 'opponent';

  const filtered = all.filter((s) => {
    if (!s.phases.includes(battle.phase)) return false;
    const turn = s.phaseTurns?.[battle.phase] ?? s.turn;
    return turn === 'either' || turn === turnKey;
  });

  // Opponent turn prioritizes counter-play stratagems (Overwatch, Rapid Ingress, Smokescreen, etc.)
  if (battle.activeTurn === 'opponent') {
    return filtered.sort((a, b) => Number(Boolean(b.isCounterPlay)) - Number(Boolean(a.isCounterPlay)));
  }
  return filtered;
}

export function applyWoundDelta(unit: LiveUnitState, delta: number): LiveUnitState {
  if (unit.deploymentStatus === 'destroyed' && delta < 0) return unit;

  // Convert current state to total remaining wounds across unit
  const totalCurrent =
    unit.deploymentStatus === 'destroyed' || unit.currentModels <= 0
      ? 0
      : (unit.currentModels - 1) * unit.woundsPerModel + unit.currentModelWounds;

  const nextTotal = Math.max(0, Math.min(unit.totalMaxWounds, totalCurrent + delta));
  if (nextTotal === 0) {
    return {
      ...unit,
      currentModels: 0,
      currentModelWounds: 0,
      deploymentStatus: 'destroyed',
    };
  }

  const currentModels = Math.ceil(nextTotal / unit.woundsPerModel);
  const rem = nextTotal % unit.woundsPerModel;
  const currentModelWounds = rem === 0 ? unit.woundsPerModel : rem;

  return {
    ...unit,
    currentModels,
    currentModelWounds,
    deploymentStatus: unit.deploymentStatus === 'destroyed' ? 'board' : unit.deploymentStatus,
  };
}

/**
 * Applies a list of separate unsaved attacks to a unit. Each attack damages ONE model only:
 * excess damage is lost instead of spilling over to the next model.
 */
export function applyAttackDamage(
  unit: LiveUnitState,
  damagePerAttack: number[]
): { unit: LiveUnitState; woundsLost: number; modelsLost: number } {
  let next = unit;
  let woundsLost = 0;
  for (const dmg of damagePerAttack) {
    if (next.currentModels <= 0 || next.deploymentStatus === 'destroyed') break;
    const lost = Math.min(Math.max(0, dmg), next.currentModelWounds);
    if (lost === 0) continue;
    woundsLost += lost;
    next = applyWoundDelta(next, -lost);
  }
  return { unit: next, woundsLost, modelsLost: unit.currentModels - next.currentModels };
}

/**
 * 對合編單位套用攻擊：護衛隊全滅後，還沒分配的攻擊會繼續落到同隊的領袖（官方核心規則 05.04.01）。
 * 已受傷的領袖先承受。每次攻擊仍然只傷一個模型。
 */
export function applyAttacksToGroup(
  units: LiveUnitState[],
  instanceId: string,
  damagePerAttack: number[]
): { units: LiveUnitState[]; woundsLost: number; modelsLost: number; spilledTo: string[] } {
  const alive = (u: LiveUnitState) => u.currentModels > 0 && u.deploymentStatus !== 'destroyed';
  const target = units.find((u) => u.instanceId === instanceId);
  if (!target) return { units, woundsLost: 0, modelsLost: 0, spilledTo: [] };
  const leaders = units
    .filter((u) => u.attachedToInstanceId === instanceId && u.instanceId !== instanceId && alive(u))
    .sort(
      (a, b) => Number(b.currentModelWounds < b.woundsPerModel) - Number(a.currentModelWounds < a.woundsPerModel)
    );
  // 精準 (Precision) 指定的領袖先承受；他陣亡後，剩下的攻擊回到護衛隊，再到其他領袖（24.28）
  const guard = units.find((u) => u.instanceId === target.attachedToInstanceId && u !== target);
  const order = guard
    ? [target, guard, ...units.filter((u) => u.attachedToInstanceId === guard.instanceId && u !== target)].filter(alive)
    : [target, ...leaders];
  const next = new Map<string, LiveUnitState>();
  const spilledTo: string[] = [];
  let left = damagePerAttack;
  let woundsLost = 0;
  let modelsLost = 0;
  for (const u of order) {
    if (left.length === 0) break;
    let cur = u;
    let used = 0;
    while (used < left.length && alive(cur)) {
      const hit = applyAttackDamage(cur, [left[used]]);
      cur = hit.unit;
      woundsLost += hit.woundsLost;
      modelsLost += hit.modelsLost;
      used++;
    }
    if (cur !== u) {
      next.set(u.instanceId, cur);
      if (u !== target) spilledTo.push(u.nameZh);
    }
    left = left.slice(used);
  }
  return { units: units.map((u) => next.get(u.instanceId) ?? u), woundsLost, modelsLost, spilledTo };
}

/** Which player ('A' / 'B') is taking the current turn, independent of the current view. */
export function getActivePlayer(battle: ActiveBattleState): 'A' | 'B' {
  const view = battle.viewingPlayer ?? 'A';
  return battle.activeTurn === 'mine' ? view : view === 'A' ? 'B' : 'A';
}

/** Newest undo snapshot (index 0 = newest) that belongs to an earlier player turn, or -1. */
export function findPreviousTurnSnapshot(battle: ActiveBattleState, undoStack: ActiveBattleState[]): number {
  const turnKey = (b: ActiveBattleState) => `${b.id}-${b.round}-${getActivePlayer(b)}`;
  return undoStack.findIndex((b) => b.id === battle.id && turnKey(b) !== turnKey(battle));
}

/** True while the second player is taking the final turn of battle round 5. */
export function isFinalTurn(battle: ActiveBattleState): boolean {
  return battle.round >= 5 && (battle.activeTurn === 'mine') !== battle.goingFirst;
}

function finishBattle(battle: ActiveBattleState): ActiveBattleState {
  if (battle.isFinished) return battle;
  return {
    ...battle,
    isFinished: true,
    logs: [
      {
        id: `log-finish-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        turn: battle.activeTurn,
        phase: battle.phase,
        message: '第 5 輪結束，對局完成',
      },
      ...battle.logs.slice(0, 49),
    ],
  };
}

/** Ends the whole current turn from any phase (or finishes the battle after the final turn). */
export function endCurrentTurn(battle: ActiveBattleState): ActiveBattleState {
  let next = battle;
  for (let i = 0; i <= PHASE_ORDER.length; i++) {
    next = advanceBattlePhase(next);
    if (next.isFinished || next.activeTurn !== battle.activeTurn) break;
  }
  return next;
}

/** "Already shot / already fought" marks only live for one phase, for both armies. */
export function clearPhaseActionMarks(battle: ActiveBattleState): ActiveBattleState {
  const clear = (units: LiveUnitState[]) =>
    units.some((u) => u.hasShot || u.hasFought || u.resolvedWeaponIds)
      ? units.map((u) => ({ ...u, hasShot: false, hasFought: false, resolvedWeaponIds: undefined }))
      : units;
  return {
    ...battle,
    liveUnits: clear(battle.liveUnits),
    ...(battle.players
      ? {
          players: {
            A: { ...battle.players.A, liveUnits: clear(battle.players.A.liveUnits) },
            B: { ...battle.players.B, liveUnits: clear(battle.players.B.liveUnits) },
          },
        }
      : {}),
  };
}

/**
 * Moves the action marks along with a phase change inside one turn: the marks of the phase being left
 * are kept, so going back (or forward again) never lets a unit attack twice while its damage stays.
 */
export function changePhaseActionMarks(battle: ActiveBattleState, nextPhase: PhaseId): ActiveBattleState {
  if (nextPhase === battle.phase) return battle;
  // Keys name the side, so they survive switching whose view is on top
  const mine = battle.viewingPlayer ?? 'A';
  const other = mine === 'A' ? 'B' : 'A';
  const stash: Record<string, PhaseActionMark> = {};
  const save = (units: LiveUnitState[], side: 'A' | 'B') =>
    units.forEach((u) => {
      if (!u.hasShot && !u.hasFought && !u.resolvedWeaponIds && !u.stratagemLockedThisPhase) return;
      const { hasShot, hasFought, resolvedWeaponIds, stratagemLockedThisPhase } = u;
      stash[`${side}:${u.instanceId}`] = { hasShot, hasFought, resolvedWeaponIds, stratagemLockedThisPhase };
    });
  if (battle.players) save(battle.players[other].liveUnits, other);
  // The top-level list is the current one for the viewing side; its slot copy may be stale
  save(battle.liveUnits, mine);

  const phaseMarks = { ...battle.phaseMarks, [battle.phase]: stash };
  const saved = phaseMarks[nextPhase] ?? {};
  const restore = (units: LiveUnitState[], side: 'A' | 'B') =>
    units.map((u) => ({ ...u, stratagemLockedThisPhase: false, ...saved[`${side}:${u.instanceId}`] }));
  const cleared = clearPhaseActionMarks(battle);
  return {
    ...cleared,
    phaseMarks,
    ...(battle.phase === 'shooting' ? { savedFtgg: battle.ftgg } : {}),
    ...(nextPhase === 'shooting' && battle.savedFtgg ? { ftgg: battle.savedFtgg } : {}),
    liveUnits: restore(cleared.liveUnits, mine),
    ...(cleared.players
      ? {
          players: {
            A: { ...cleared.players.A, liveUnits: restore(cleared.players.A.liveUnits, 'A') },
            B: { ...cleared.players.B, liveUnits: restore(cleared.players.B.liveUnits, 'B') },
          },
        }
      : {}),
  };
}

export function advanceBattlePhase(current: ActiveBattleState): ActiveBattleState {
  if (current.isFinished) return current;
  const battle = clearPhaseActionMarks(current);
  if (battle.phase === PHASE_ORDER[PHASE_ORDER.length - 1] && isFinalTurn(battle)) {
    return finishBattle(battle);
  }
  const idx = PHASE_ORDER.indexOf(battle.phase);
  // Clear 11e per-phase stratagem locks and FTGG state on phase transition
  const unlockedUnits = battle.liveUnits.map((u) => ({
    ...u,
    stratagemLockedThisPhase: false,
  }));
  const clearedFtgg =
    battle.phase === 'shooting'
      ? { spottedTargets: [], guidedUnitIds: [] }
      : battle.ftgg;

  if (idx < PHASE_ORDER.length - 1) {
    const nextPhase = PHASE_ORDER[idx + 1];
    const moved = changePhaseActionMarks(current, nextPhase);
    return {
      ...moved,
      phase: nextPhase,
      ftgg: nextPhase === 'shooting' ? moved.ftgg : clearedFtgg,
      battleFocus:
        battle.factionId === 'aeldari'
          ? clearBattleFocusPhaseLocks(battle.battleFocus)
          : battle.battleFocus,
      powerFromPain:
        battle.factionId === 'drukhari'
          ? clearEmpoweredUnitsOnPhaseChange(battle.powerFromPain)
          : battle.powerFromPain,
      thrillSeekers:
        battle.factionId === 'emperors-children'
          ? clearTargetedEnemiesThisPhase(battle.thrillSeekers)
          : battle.thrillSeekers,
    };
  }

  // End of Fight phase -> switch turn or advance battle round
  const isEndOfRound =
    (battle.goingFirst && battle.activeTurn === 'opponent') ||
    (!battle.goingFirst && battle.activeTurn === 'mine');

  const nextTurn: 'mine' | 'opponent' = battle.activeTurn === 'mine' ? 'opponent' : 'mine';
  const nextRound = isEndOfRound ? Math.min(5, battle.round + 1) : battle.round;

  // Reset per-turn action flags, NOTE: isBattleShocked intentionally NOT cleared (11th Edition rule!)
  const nextTurnUnits = unlockedUnits.map((u) => ({
    ...u,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    chargeFailed: false,
    hasPerformedAction: false,
  }));

  const nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: nextTurn,
    phase: 'command',
    phaseMarks: undefined,
    savedFtgg: undefined,
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    battleFocus:
      battle.factionId === 'aeldari'
        ? clearBattleFocusPhaseLocks(battle.battleFocus)
        : battle.battleFocus,
    powerFromPain:
      battle.factionId === 'drukhari'
        ? clearEmpoweredUnitsOnPhaseChange(battle.powerFromPain)
        : battle.powerFromPain,
    thrillSeekers:
      battle.factionId === 'emperors-children'
        ? clearTargetedEnemiesThisPhase(battle.thrillSeekers)
        : battle.thrillSeekers,
    logs: [
      {
        id: `log-turn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: nextTurn,
        phase: 'command',
        message: `進入第 ${nextRound} 輪 — ${getTurnOwnerZh(battle, nextTurn)}回合`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  let resolvedState = nextState;
  if (resolvedState.factionId === 'adeptus-custodes' && nextTurn === 'mine') {
    resolvedState = readyAllKatahUnits(resolvedState, getFactionById(resolvedState.factionId), false);
  }
  if (resolvedState.factionId === 'orks') {
    resolvedState = tickWaaaghOnTurnSwitch(resolvedState);
  }
  if (isSpaceMarinesFamily(resolvedState.factionId) && nextTurn === 'mine') {
    resolvedState = expireCombatDoctrineOnMyCommandStart(resolvedState);
  }
  if (resolvedState.factionId === 'astra-militarum' && nextTurn === 'mine') {
    resolvedState = {
      ...resolvedState,
      voiceOfCommand: clearAllGuardOrdersOnMyCommandStart(
        resolvedState.voiceOfCommand,
        nextRound
      ),
    };
  }
  if (resolvedState.factionId === 'world-eaters' && nextRound > battle.round) {
    resolvedState = {
      ...resolvedState,
      blessingsOfKhorne: resetBlessingsForNewRound(resolvedState.blessingsOfKhorne, nextRound),
    };
  }
  if (resolvedState.factionId === 'thousand-sons' && nextTurn === 'mine') {
    resolvedState = {
      ...resolvedState,
      cabalRituals: resetCabalRitualsForNewTurn(resolvedState.cabalRituals, nextRound),
    };
  }
  if (resolvedState.factionId === 'aeldari' && nextRound > battle.round) {
    resolvedState = {
      ...resolvedState,
      battleFocus: resetBattleFocusForNewRound(resolvedState.battleFocus, nextRound),
    };
  }
  return resolvedState;
}

/**
 * One-click transition from Opponent Turn directly back to My Turn (Command Phase).
 * If I went first, switching from Opponent Turn to My Turn advances the Battle Round by +1 (max 5).
 * If Opponent went first, switching to My Turn stays in the same Battle Round.
 * Preserves 11e Battle-shock state (never auto-cleared).
 */
export function switchToMyTurn(current: ActiveBattleState): ActiveBattleState {
  if (current.activeTurn === 'mine') return current;
  if (isFinalTurn(current)) return finishBattle(current);

  const battle = clearPhaseActionMarks(current);
  const nextRound = battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
  const nextTurnUnits = battle.liveUnits.map((u) => ({
    ...u,
    stratagemLockedThisPhase: false,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    chargeFailed: false,
    hasPerformedAction: false,
  }));

  let nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: 'mine',
    phase: 'command',
    phaseMarks: undefined,
    savedFtgg: undefined,
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    battleFocus:
      battle.factionId === 'aeldari'
        ? clearBattleFocusPhaseLocks(battle.battleFocus)
        : battle.battleFocus,
    powerFromPain:
      battle.factionId === 'drukhari'
        ? clearEmpoweredUnitsOnPhaseChange(battle.powerFromPain)
        : battle.powerFromPain,
    thrillSeekers:
      battle.factionId === 'emperors-children'
        ? clearTargetedEnemiesThisPhase(battle.thrillSeekers)
        : battle.thrillSeekers,
    logs: [
      {
        id: `log-switch-myturn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: 'mine',
        phase: 'command',
        message: `一鍵切回${getTurnOwnerZh(battle, 'mine')}回合 — 第 ${nextRound} 輪指揮階段`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  if (nextState.factionId === 'adeptus-custodes') {
    nextState = readyAllKatahUnits(nextState, getFactionById(nextState.factionId), false);
  }
  if (nextState.factionId === 'orks') {
    nextState = tickWaaaghOnTurnSwitch(nextState);
  }
  if (isSpaceMarinesFamily(nextState.factionId)) {
    nextState = expireCombatDoctrineOnMyCommandStart(nextState);
  }
  if (nextState.factionId === 'astra-militarum') {
    nextState = {
      ...nextState,
      voiceOfCommand: clearAllGuardOrdersOnMyCommandStart(nextState.voiceOfCommand, nextRound),
    };
  }
  if (nextState.factionId === 'world-eaters' && nextRound > battle.round) {
    nextState = {
      ...nextState,
      blessingsOfKhorne: resetBlessingsForNewRound(nextState.blessingsOfKhorne, nextRound),
    };
  }
  if (nextState.factionId === 'thousand-sons') {
    nextState = {
      ...nextState,
      cabalRituals: resetCabalRitualsForNewTurn(nextState.cabalRituals, nextRound),
    };
  }
  if (nextState.factionId === 'aeldari' && nextRound > battle.round) {
    nextState = {
      ...nextState,
      battleFocus: resetBattleFocusForNewRound(nextState.battleFocus, nextRound),
    };
  }
  return nextState;
}

/**
 * One-click transition from My Turn directly to Opponent Turn (Command Phase).
 * If Opponent went first (goingFirst === false), ending My Turn advances the Battle Round by +1 (max 5).
 * If I went first (goingFirst === true), switching to Opponent Turn stays in the same Battle Round.
 * Preserves 11e Battle-shock state (never auto-cleared).
 */
export function switchToOpponentTurn(current: ActiveBattleState): ActiveBattleState {
  if (current.activeTurn === 'opponent') return current;
  if (isFinalTurn(current)) return finishBattle(current);

  const battle = clearPhaseActionMarks(current);
  const nextRound = !battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
  const nextTurnUnits = battle.liveUnits.map((u) => ({
    ...u,
    stratagemLockedThisPhase: false,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    chargeFailed: false,
    hasPerformedAction: false,
  }));

  let nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: 'opponent',
    phase: 'command',
    phaseMarks: undefined,
    savedFtgg: undefined,
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    battleFocus:
      battle.factionId === 'aeldari'
        ? clearBattleFocusPhaseLocks(battle.battleFocus)
        : battle.battleFocus,
    powerFromPain:
      battle.factionId === 'drukhari'
        ? clearEmpoweredUnitsOnPhaseChange(battle.powerFromPain)
        : battle.powerFromPain,
    thrillSeekers:
      battle.factionId === 'emperors-children'
        ? clearTargetedEnemiesThisPhase(battle.thrillSeekers)
        : battle.thrillSeekers,
    logs: [
      {
        id: `log-switch-oppturn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: 'opponent',
        phase: 'command',
        message: `一鍵切至${getTurnOwnerZh(battle, 'opponent')}回合 — 第 ${nextRound} 輪指揮階段`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  if (nextState.factionId === 'orks') {
    nextState = tickWaaaghOnTurnSwitch(nextState);
  }
  if (nextState.factionId === 'world-eaters' && nextRound > battle.round) {
    nextState = {
      ...nextState,
      blessingsOfKhorne: resetBlessingsForNewRound(nextState.blessingsOfKhorne, nextRound),
    };
  }
  if (nextState.factionId === 'aeldari' && nextRound > battle.round) {
    nextState = {
      ...nextState,
      battleFocus: resetBattleFocusForNewRound(nextState.battleFocus, nextRound),
    };
  }
  return nextState;
}

/**
 * Chapter Approved 2026-27 primaries can score from battle round 1 ("any battle round" cards),
 * so only battles saved with another mission deck keep the old round 1 lock.
 */
export function isRound1PrimaryLocked(battle: ActiveBattleState): boolean {
  return battle.missionSetup?.missionDeck !== 'chapter-approved-2026-27';
}

export interface ScoreTotalsResult {
  myPrimary: number;
  mySecondary: number;
  myTotal: number;
  oppPrimary: number;
  oppSecondary: number;
  oppTotal: number;
  myPrimaryRaw: number;
  mySecondaryRaw: number;
  oppPrimaryRaw: number;
  oppSecondaryRaw: number;
  myPrimaryOverflow: boolean;
  mySecondaryOverflow: boolean;
  oppPrimaryOverflow: boolean;
  oppSecondaryOverflow: boolean;
  primaryCap: number;
  secondaryCap: number;
}

export function calculateScoreTotals(battle: ActiveBattleState): ScoreTotalsResult {
  const isCA2026 = battle.missionSetup?.missionDeck === 'chapter-approved-2026-27';
  const primaryCap = isCA2026 ? PRIMARY_VP_CAP_11E : 50;
  const secondaryCap = isCA2026 ? SECONDARY_VP_CAP_11E : 40;

  const myPrimaryRaw = battle.roundScores.reduce((s, r) => s + r.myPrimary, 0);
  const mySecondaryRaw = battle.roundScores.reduce((s, r) => s + r.mySecondary, 0);
  const oppPrimaryRaw = battle.roundScores.reduce((s, r) => s + r.oppPrimary, 0);
  const oppSecondaryRaw = battle.roundScores.reduce((s, r) => s + r.oppSecondary, 0);

  const myPrimary = Math.min(primaryCap, myPrimaryRaw);
  const mySecondary = Math.min(secondaryCap, mySecondaryRaw);
  const oppPrimary = Math.min(primaryCap, oppPrimaryRaw);
  const oppSecondary = Math.min(secondaryCap, oppSecondaryRaw);

  return {
    myPrimary,
    mySecondary,
    myTotal: myPrimary + mySecondary + (battle.myPaintedBonus ? 10 : 0),
    oppPrimary,
    oppSecondary,
    oppTotal: oppPrimary + oppSecondary + (battle.oppPaintedBonus ? 10 : 0),
    myPrimaryRaw,
    mySecondaryRaw,
    oppPrimaryRaw,
    oppSecondaryRaw,
    myPrimaryOverflow: myPrimaryRaw > primaryCap,
    mySecondaryOverflow: mySecondaryRaw > secondaryCap,
    oppPrimaryOverflow: oppPrimaryRaw > primaryCap,
    oppSecondaryOverflow: oppSecondaryRaw > secondaryCap,
    primaryCap,
    secondaryCap,
  };
}

/**
 * Detects surviving on-board melee-specialist units via faction phaseCoach hook + universal melee profile check.
 */
export function getMeleeSpecialistUnits(
  battle: ActiveBattleState,
  faction: FactionBaselineData
): LiveUnitState[] {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const factionCheck = findFactionConfig(faction.factionId)?.phaseCoach?.isMeleeSpecialist;

  return battle.liveUnits.filter((lu) => {
    if (lu.deploymentStatus !== 'board' || lu.embarkedInInstanceId) return false;
    const ds = unitMap.get(lu.unitId);
    if (factionCheck?.(lu, ds)) return true;
    if (!ds) return false;
    return ds.meleeWeapons.some((w) => w.ap <= -2 || w.strength >= 7);
  });
}

// ============================================================================
// Symmetric Dual-Player Battle Engine & Future Dual-Device Sync Hooks
// ============================================================================

export function buildLiveUnitsFromRoster(
  roster: ArmyRoster,
  faction: FactionBaselineData
): LiveUnitState[] {
  const summary = evaluateRoster(roster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const enhMap = new Map(
    faction.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );
  const attachments = roster.leaderAttachments ?? {};

  const liveUnits = roster.units.map((ru): LiveUnitState => {
    const ds = unitMap.get(ru.unitId);
    const synth = ds
      ? synthesizeUnitForFaction(faction.factionId, ds, ru.selectedDrones, ru.modelCount)
      : null;
    const enh = ru.enhancementId ? enhMap.get(ru.enhancementId) : undefined;
    // "Bearer: W +2" only reaches the bearer, so a squad keeps its own Wounds
    const bonusWounds = ru.modelCount === 1 ? (getEnhancementStatChanges(enh).w ?? 0) : 0;
    const woundsPerModel = (synth?.effectiveWounds ?? ds?.stats.w ?? 1) + bonusWounds;
    const pricing = summary.unitPricing[ru.instanceId];

    return {
      instanceId: ru.instanceId,
      unitId: ru.unitId,
      nameZh: ds?.nameZh ?? ds?.nameEn ?? ru.unitId,
      nameEn: ds?.nameEn ?? ru.unitId,
      role: ds?.role ?? 'Other',
      maxModels: ru.modelCount,
      currentModels: ru.modelCount,
      woundsPerModel,
      currentModelWounds: woundsPerModel,
      totalMaxWounds: ru.modelCount * woundsPerModel,
      isWarlord: ru.isWarlord,
      ...(ru.enhancementId ? { enhancementId: ru.enhancementId } : {}),
      enhancementNameZh: enh?.nameZh ?? enh?.nameEn,
      ...(attachments[ru.instanceId] ? { attachedToInstanceId: attachments[ru.instanceId] } : {}),
      deploymentStatus: 'board',
      isBattleShocked: false,
      hasMoved: false,
      hasShot: false,
      hasCharged: false,
      hasPerformedAction: false,
      stratagemLockedThisPhase: false,
      usedOncePerBattle: [],
      points: pricing?.totalPoints ?? 0,
      isFortification: ds?.isFortification,
    };
  });
  return withUnitNumbers(liveUnits);
}

export function createPlayerSlotFromRoster(
  slotId: 'A' | 'B',
  roster: ArmyRoster,
  faction: FactionBaselineData,
  opts?: {
    label?: string;
    disposition?: ForceDispositionId;
    secondaryMode?: 'tactical' | 'fixed';
    goingFirst?: boolean;
    liveUnitsOverride?: LiveUnitState[];
  }
): BattlePlayerSlot {
  const cfg = getFactionConfig(roster.factionId);
  const liveUnits = opts?.liveUnitsOverride ?? buildLiveUnitsFromRoster(roster, faction);
  const goingFirst = opts?.goingFirst ?? slotId === 'A';

  return {
    slotId,
    label: opts?.label ?? (slotId === 'A' ? '玩家 A' : '玩家 B'),
    factionId: roster.factionId,
    factionNameZh: cfg.nameZh,
    rosterId: roster.id,
    rosterName: roster.name,
    battleSize: roster.battleSize,
    selectedDetachmentIds: [...roster.selectedDetachmentIds],
    rosterSnapshot: structuredClone(roster),
    disposition: opts?.disposition ?? roster.selectedDisposition,
    secondaryMode: opts?.secondaryMode ?? 'tactical',
    liveUnits,
    cp: 0,
    paintedBonus: false,
    activeSecondaries: [],
    extraCpEarnedRounds: [],
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    katah:
      roster.factionId === 'adeptus-custodes'
        ? createInitialKatahState(liveUnits, faction, goingFirst ? 'R1-mine' : 'R0-init')
        : undefined,
    waaagh: roster.factionId === 'orks' ? createInitialWaaaghState() : undefined,
    combatDoctrines: isSpaceMarinesFamily(roster.factionId)
      ? createInitialCombatDoctrinesState()
      : undefined,
    gateOfInfinity: roster.factionId === 'grey-knights' ? createInitialGateOfInfinityState() : undefined,
    nurglesGift: roster.factionId === 'death-guard' ? createInitialNurglesGiftState() : undefined,
    tyranidsShadow: roster.factionId === 'tyranids' ? createInitialTyranidsShadowState() : undefined,
    voiceOfCommand:
      roster.factionId === 'astra-militarum' ? createInitialVoiceOfCommandState() : undefined,
    miracleDice:
      roster.factionId === 'adepta-sororitas' ? createInitialMiracleDiceState() : undefined,
    blessingsOfKhorne:
      roster.factionId === 'world-eaters' ? createInitialBlessingsOfKhorneState(1) : undefined,
    cabalRituals:
      roster.factionId === 'thousand-sons' ? createInitialCabalRitualsState(1) : undefined,
    battleFocus:
      roster.factionId === 'aeldari'
        ? createInitialBattleFocusState(
            roster.battleSize,
            roster.selectedDetachmentIds,
            roster.units.some((u) => u.enhancementId === 'ae-enh-wh-strategist'),
            1
          )
        : undefined,
    powerFromPain:
      roster.factionId === 'drukhari'
        ? createInitialPowerFromPainState(
            roster.selectedDetachmentIds,
            roster.units.map((u) => u.unitId)
          )
        : undefined,
    cultAmbush:
      roster.factionId === 'genestealer-cults'
        ? createInitialCultAmbushState(
            roster.battleSize,
            roster.units.some((u) => u.enhancementId === 'gsc-enh-xc-deeds')
          )
        : undefined,
    prioritisedEfficiency:
      roster.factionId === 'leagues-of-votann'
        ? createInitialPrioritisedEfficiencyState()
        : undefined,
    doctrinaImperatives:
      roster.factionId === 'adeptus-mechanicus' ? createInitialDoctrinaState(1) : undefined,
    thrillSeekers:
      roster.factionId === 'emperors-children' ? createInitialThrillSeekersState() : undefined,
    codeChivalric:
      roster.factionId === 'imperial-knights' ? createInitialCodeChivalricState() : undefined,
    harbingersOfDread:
      roster.factionId === 'chaos-knights' ? createInitialHarbingersState() : undefined,
    shadowOfChaos:
      roster.factionId === 'chaos-daemons' ? createInitialShadowOfChaosState() : undefined,
    assignedAgents:
      roster.factionId === 'imperial-agents' ? createInitialAssignedAgentsState() : undefined,
  };
}

export interface CreateDualPlayerBattleInput {
  rosterA: ArmyRoster;
  rosterB?: ArmyRoster | null;
  opponentNameFallback?: string;
  missionSetup: BattleMissionSetup;
  secondaryModeA: 'tactical' | 'fixed';
  secondaryModeB: 'tactical' | 'fixed';
  liveUnitsA?: LiveUnitState[];
  liveUnitsB?: LiveUnitState[];
  dualViewMode?: 'own-phone' | 'single-phone';
  simplifiedGame?: boolean;
}

export function createDualPlayerBattle(input: CreateDualPlayerBattleInput): ActiveBattleState {
  const factionA = getFactionById(input.rosterA.factionId);
  const goingFirstA = input.missionSetup.firstTurn === 'A';

  const slotA = createPlayerSlotFromRoster('A', input.rosterA, factionA, {
    label: '玩家 A',
    disposition: input.missionSetup.dispositionA,
    secondaryMode: input.secondaryModeA,
    goingFirst: goingFirstA,
    liveUnitsOverride: input.liveUnitsA,
  });

  let slotB: BattlePlayerSlot | undefined;
  let opponentLabel = input.opponentNameFallback || '對手陣營';
  if (input.rosterB) {
    const factionB = getFactionById(input.rosterB.factionId);
    slotB = createPlayerSlotFromRoster('B', input.rosterB, factionB, {
      label: '玩家 B',
      disposition: input.missionSetup.dispositionB,
      secondaryMode: input.secondaryModeB,
      goingFirst: !goingFirstA,
      liveUnitsOverride: input.liveUnitsB,
    });
    opponentLabel = `${slotB.factionNameZh} · ${slotB.rosterName}`;
  }

  const dispMetaA = FORCE_DISPOSITION_MAP[input.missionSetup.dispositionA];
  const dispMetaB = FORCE_DISPOSITION_MAP[input.missionSetup.dispositionB];

  const baseBattle: ActiveBattleState = {
    id: `battle-${Date.now()}`,
    hostFactionId: slotA.factionId,
    rosterId: slotA.rosterId,
    rosterName: slotA.rosterName,
    factionId: slotA.factionId,
    selectedDetachmentIds: [...slotA.selectedDetachmentIds],
    opponentFaction: opponentLabel,
    missionPack: MISSION_DECK_11E_NAME,
    forceDisposition: `${dispMetaA.nameZh} (${dispMetaA.nameEn}) vs ${dispMetaB.nameZh}`,
    goingFirst: goingFirstA,
    setupCompleted: true,
    ...(input.simplifiedGame ? { simplifiedGame: true } : {}),
    preGameCheckedIds: [],
    round: 1,
    activeTurn: goingFirstA ? 'mine' : 'opponent',
    phase: 'command',
    myCp: slotA.cp,
    oppCp: slotB?.cp ?? 0,
    myPaintedBonus: false,
    oppPaintedBonus: false,
    secondaryMode: slotA.secondaryMode,
    extraCpEarnedRounds: [],
    oppExtraCpEarnedRounds: [],
    activeSecondaries: [],
    roundScores: [1, 2, 3, 4, 5].map((round) => ({
      round,
      myPrimary: 0,
      mySecondary: 0,
      oppPrimary: 0,
      oppSecondary: 0,
    })),
    liveUnits: slotA.liveUnits,
    ftgg: slotA.ftgg,
    katah: slotA.katah,
    waaagh: slotA.waaagh,
    combatDoctrines: slotA.combatDoctrines,
    gateOfInfinity: slotA.gateOfInfinity,
    nurglesGift: slotA.nurglesGift,
    tyranidsShadow: slotA.tyranidsShadow,
    voiceOfCommand: slotA.voiceOfCommand,
    miracleDice: slotA.miracleDice,
    blessingsOfKhorne: slotA.blessingsOfKhorne,
    cabalRituals: slotA.cabalRituals,
    battleFocus: slotA.battleFocus,
    powerFromPain: slotA.powerFromPain,
    cultAmbush: slotA.cultAmbush,
    prioritisedEfficiency: slotA.prioritisedEfficiency,
    doctrinaImperatives: slotA.doctrinaImperatives,
    thrillSeekers: slotA.thrillSeekers,
    codeChivalric: slotA.codeChivalric,
    harbingersOfDread: slotA.harbingersOfDread,
    shadowOfChaos: slotA.shadowOfChaos,
    assignedAgents: slotA.assignedAgents,
    cpLedger: [],
    logs: [
      {
        id: `log-init-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: 1,
        turn: goingFirstA ? 'mine' : 'opponent',
        phase: 'command',
        message: `正式開戰（11E Layout ${input.missionSetup.layout}）：${slotA.rosterName} vs ${opponentLabel}（${goingFirstA ? '玩家 A 先手' : '玩家 B 先手'}）`,
      },
    ],
    analytics: {
      roundsPlayed: 1,
      cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      observerCasualties: [],
      finalMyCp: 0,
    },
    startedAt: new Date().toISOString(),
    ...(slotB
      ? {
          players: { A: slotA, B: slotB },
          viewingPlayer: 'A',
          dualViewMode: input.dualViewMode ?? 'own-phone',
        }
      : {}),
    missionSetup: input.missionSetup,
    openingFormation: {
      A: captureOpeningFormation(slotA.liveUnits),
      ...(slotB ? { B: captureOpeningFormation(slotB.liveUnits) } : {}),
    },
  };

  // In single-phone dual mode, auto-orient initial view to whoever won first turn (attacking view)
  if (slotB && !goingFirstA && (input.dualViewMode ?? 'own-phone') === 'single-phone') {
    return switchBattleViewingPlayer(baseBattle, 'B');
  }
  return baseBattle;
}

/**
 * Mirrors top-level live fields back into the currently viewed BattlePlayerSlot
 * (and opponent CP/painted bonus into the opposite slot) so `players.A` and `players.B`
 * always remain authoritative and symmetric.
 */
export function syncTopLevelToPlayerSlots(battle: ActiveBattleState): ActiveBattleState {
  if (!battle.players) return battle;
  const view: 'A' | 'B' = battle.viewingPlayer ?? 'A';
  const other: 'A' | 'B' = view === 'A' ? 'B' : 'A';
  const curSlot = battle.players[view];
  const oppSlot = battle.players[other];

  const updatedCur: BattlePlayerSlot = {
    ...curSlot,
    liveUnits: battle.liveUnits,
    cp: battle.myCp,
    paintedBonus: battle.myPaintedBonus,
    activeSecondaries: battle.activeSecondaries,
    secondaryDeckState: battle.secondaryDeckState,
    extraCpEarnedRounds: battle.extraCpEarnedRounds ?? [],
    secondaryMode: battle.secondaryMode ?? curSlot.secondaryMode,
    ftgg: battle.ftgg,
    katah: battle.katah,
    waaagh: battle.waaagh,
    combatDoctrines: battle.combatDoctrines,
    gateOfInfinity: battle.gateOfInfinity,
    nurglesGift: battle.nurglesGift,
    tyranidsShadow: battle.tyranidsShadow,
    voiceOfCommand: battle.voiceOfCommand,
    miracleDice: battle.miracleDice,
    blessingsOfKhorne: battle.blessingsOfKhorne,
    cabalRituals: battle.cabalRituals,
    battleFocus: battle.battleFocus,
    powerFromPain: battle.powerFromPain,
    cultAmbush: battle.cultAmbush,
    prioritisedEfficiency: battle.prioritisedEfficiency,
    doctrinaImperatives: battle.doctrinaImperatives,
    thrillSeekers: battle.thrillSeekers,
    codeChivalric: battle.codeChivalric,
    harbingersOfDread: battle.harbingersOfDread,
    shadowOfChaos: battle.shadowOfChaos,
    assignedAgents: battle.assignedAgents,
  };

  const updatedOpp: BattlePlayerSlot = {
    ...oppSlot,
    cp: battle.oppCp,
    paintedBonus: battle.oppPaintedBonus,
    extraCpEarnedRounds: battle.oppExtraCpEarnedRounds ?? oppSlot.extraCpEarnedRounds,
    ...(battle.oppCpDiscardRound
      ? {
          secondaryDeckState: {
            ...(oppSlot.secondaryDeckState ?? { used: [], drawnRound: 0, fresh: [] }),
            cpDiscardRound: battle.oppCpDiscardRound,
          },
        }
      : {}),
  };

  return {
    ...battle,
    players:
      view === 'A'
        ? { A: updatedCur, B: updatedOpp }
        : { A: updatedOpp, B: updatedCur },
  };
}

/**
 * Switches active HUD perspective between Player A and Player B in Single-Device Dual View.
 * Automatically flips activeTurn, goingFirst, CP, roundScores, and swaps liveUnits + faction widgets.
 */
export function switchBattleViewingPlayer(
  battle: ActiveBattleState,
  target: 'A' | 'B'
): ActiveBattleState {
  if (!battle.players) return battle;
  const current: 'A' | 'B' = battle.viewingPlayer ?? 'A';
  if (current === target) return battle;

  const synced = syncTopLevelToPlayerSlots(battle);
  if (!synced.players) return synced;

  const nextSlot = synced.players[target];
  const nextOppSlot = synced.players[current];

  const swappedScores = synced.roundScores.map((r) => ({
    round: r.round,
    myPrimary: r.oppPrimary,
    mySecondary: r.oppSecondary,
    oppPrimary: r.myPrimary,
    oppSecondary: r.mySecondary,
  }));

  return {
    ...synced,
    viewingPlayer: target,
    dualViewMode: 'single-phone',
    rosterId: nextSlot.rosterId,
    rosterName: nextSlot.rosterName,
    factionId: nextSlot.factionId,
    selectedDetachmentIds: [...nextSlot.selectedDetachmentIds],
    opponentFaction: `${nextOppSlot.factionNameZh} · ${nextOppSlot.rosterName}`,
    goingFirst: !synced.goingFirst,
    activeTurn: synced.activeTurn === 'mine' ? 'opponent' : 'mine',
    myCp: nextSlot.cp,
    oppCp: nextOppSlot.cp,
    myPaintedBonus: nextSlot.paintedBonus,
    oppPaintedBonus: nextOppSlot.paintedBonus,
    secondaryMode: nextSlot.secondaryMode,
    activeSecondaries: nextSlot.activeSecondaries,
    secondaryDeckState: nextSlot.secondaryDeckState,
    extraCpEarnedRounds: nextSlot.extraCpEarnedRounds,
    oppExtraCpEarnedRounds: nextOppSlot.extraCpEarnedRounds,
    oppCpDiscardRound: nextOppSlot.secondaryDeckState?.cpDiscardRound,
    roundScores: swappedScores,
    liveUnits: nextSlot.liveUnits,
    ftgg: nextSlot.ftgg,
    katah: nextSlot.katah,
    waaagh: nextSlot.waaagh,
    combatDoctrines: nextSlot.combatDoctrines,
    gateOfInfinity: nextSlot.gateOfInfinity,
    nurglesGift: nextSlot.nurglesGift,
    tyranidsShadow: nextSlot.tyranidsShadow,
    voiceOfCommand: nextSlot.voiceOfCommand,
    miracleDice: nextSlot.miracleDice,
    blessingsOfKhorne: nextSlot.blessingsOfKhorne,
    cabalRituals: nextSlot.cabalRituals,
    battleFocus: nextSlot.battleFocus,
    powerFromPain: nextSlot.powerFromPain,
    cultAmbush: nextSlot.cultAmbush,
    prioritisedEfficiency: nextSlot.prioritisedEfficiency,
    doctrinaImperatives: nextSlot.doctrinaImperatives,
    thrillSeekers: nextSlot.thrillSeekers,
    codeChivalric: nextSlot.codeChivalric,
    harbingersOfDread: nextSlot.harbingersOfDread,
    shadowOfChaos: nextSlot.shadowOfChaos,
    assignedAgents: nextSlot.assignedAgents,
  };
}

/**
 * Adjusts wounds on an opponent unit inside the opposite BattlePlayerSlot without changing perspective.
 */
export function applyOpponentUnitWoundDelta(
  battle: ActiveBattleState,
  instanceId: string,
  delta: number
): ActiveBattleState {
  return updateOpponentUnit(battle, instanceId, (u) => applyWoundDelta(u, delta));
}

/** Applies separate unsaved attacks to an opponent unit; excess damage of one attack is lost. */
export function applyAttacksToOpponentUnit(
  battle: ActiveBattleState,
  instanceId: string,
  damagePerAttack: number[]
): ActiveBattleState {
  const before = getOpponentLiveUnits(battle);
  const { units } = applyAttacksToGroup(before, instanceId, damagePerAttack);
  return units.reduce(
    (b, u, i) => (u === before[i] ? b : updateOpponentUnit(b, u.instanceId, () => u)),
    battle
  );
}

export function updateOpponentUnit(
  battle: ActiveBattleState,
  instanceId: string,
  updater: (u: LiveUnitState) => LiveUnitState
): ActiveBattleState {
  if (!battle.players) {
    if (!battle.quickTargets) return battle;
    return {
      ...battle,
      quickTargets: battle.quickTargets.map((u) => (u.instanceId === instanceId ? updater(u) : u)),
    };
  }
  const synced = syncTopLevelToPlayerSlots(battle);
  if (!synced.players) return synced;

  const view: 'A' | 'B' = synced.viewingPlayer ?? 'A';
  const oppKey: 'A' | 'B' = view === 'A' ? 'B' : 'A';
  const oppSlot = synced.players[oppKey];

  const nextOppUnits = oppSlot.liveUnits.map((u) =>
    u.instanceId === instanceId ? updater(u) : u
  );

  const updatedOpp: BattlePlayerSlot = {
    ...oppSlot,
    liveUnits: nextOppUnits,
  };

  return {
    ...synced,
    players:
      oppKey === 'B'
        ? { A: synced.players.A, B: updatedOpp }
        : { A: updatedOpp, B: synced.players.B },
  };
}

/**
 * Attaches (or replaces) an opponent roster mid-battle so Opponent Live Cards & Single-Device Dual View work immediately.
 */
export function attachOpponentRosterToBattle(
  battle: ActiveBattleState,
  oppRoster: ArmyRoster,
  myRosterFallback: ArmyRoster
): ActiveBattleState {
  const oppFaction = getFactionById(oppRoster.factionId);
  const view: 'A' | 'B' = battle.viewingPlayer ?? 'A';

  let slotA: BattlePlayerSlot;
  let slotB: BattlePlayerSlot;

  if (battle.players) {
    const synced = syncTopLevelToPlayerSlots(battle);
    const existingSelf = synced.players![view];
    const newOpp = createPlayerSlotFromRoster(view === 'A' ? 'B' : 'A', oppRoster, oppFaction, {
      label: view === 'A' ? '玩家 B' : '玩家 A',
      goingFirst: !battle.goingFirst,
    });
    slotA = view === 'A' ? existingSelf : newOpp;
    slotB = view === 'A' ? newOpp : existingSelf;
  } else {
    const myFaction = getFactionById(battle.factionId);
    slotA = createPlayerSlotFromRoster('A', myRosterFallback, myFaction, {
      label: '玩家 A',
      goingFirst: battle.goingFirst,
      liveUnitsOverride: battle.liveUnits,
    });
    slotA.cp = battle.myCp;
    slotA.paintedBonus = battle.myPaintedBonus;
    slotA.activeSecondaries = battle.activeSecondaries;
    slotA.secondaryDeckState = battle.secondaryDeckState;
    slotA.ftgg = battle.ftgg;
    slotA.katah = battle.katah;
    slotA.waaagh = battle.waaagh;
    slotA.combatDoctrines = battle.combatDoctrines;
    slotA.gateOfInfinity = battle.gateOfInfinity;
    slotA.nurglesGift = battle.nurglesGift;
    slotA.tyranidsShadow = battle.tyranidsShadow;
    slotA.voiceOfCommand = battle.voiceOfCommand;
    slotA.miracleDice = battle.miracleDice;
    slotA.blessingsOfKhorne = battle.blessingsOfKhorne;
    slotA.cabalRituals = battle.cabalRituals;
    slotA.battleFocus = battle.battleFocus;
    slotA.powerFromPain = battle.powerFromPain;
    slotA.cultAmbush = battle.cultAmbush;
    slotA.prioritisedEfficiency = battle.prioritisedEfficiency;
    slotA.doctrinaImperatives = battle.doctrinaImperatives;
    slotA.thrillSeekers = battle.thrillSeekers;
    slotA.codeChivalric = battle.codeChivalric;
    slotA.harbingersOfDread = battle.harbingersOfDread;
    slotA.shadowOfChaos = battle.shadowOfChaos;
    slotA.assignedAgents = battle.assignedAgents;

    slotB = createPlayerSlotFromRoster('B', oppRoster, oppFaction, {
      label: '玩家 B',
      goingFirst: !battle.goingFirst,
    });
    slotB.cp = battle.oppCp;
    slotB.paintedBonus = battle.oppPaintedBonus;
  }

  const oppSlot = view === 'A' ? slotB : slotA;
  return {
    ...battle,
    hostFactionId: battle.hostFactionId ?? slotA.factionId,
    opponentFaction: `${oppSlot.factionNameZh} · ${oppSlot.rosterName}`,
    players: { A: slotA, B: slotB },
    quickTargets: undefined,
    viewingPlayer: view,
    dualViewMode: battle.dualViewMode ?? 'own-phone',
    ...(battle.openingFormation
      ? { openingFormation: { ...battle.openingFormation, [view === 'A' ? 'B' : 'A']: undefined } }
      : {}),
  };
}

/**
 * Reserved clean sync interface for future dual-device real-time match synchronization
 * (e.g. WebRTC DataChannel / WebSocket / Firebase room sync).
 */
export interface MatchSyncSnapshot {
  schemaVersion: 1;
  battleId: string;
  syncedAt: string;
  round: number;
  phase: PhaseId;
  activePlayer: 'A' | 'B';
  players: { A: BattlePlayerSlot; B: BattlePlayerSlot };
  missionSetup?: BattleMissionSetup;
}

export function exportMatchSyncSnapshot(battle: ActiveBattleState): MatchSyncSnapshot | null {
  const synced = syncTopLevelToPlayerSlots(battle);
  if (!synced.players) return null;
  const view: 'A' | 'B' = synced.viewingPlayer ?? 'A';
  const activePlayer: 'A' | 'B' =
    synced.activeTurn === 'mine' ? view : view === 'A' ? 'B' : 'A';
  return {
    schemaVersion: 1,
    battleId: synced.id,
    syncedAt: new Date().toISOString(),
    round: synced.round,
    phase: synced.phase,
    activePlayer,
    players: structuredClone(synced.players),
    missionSetup: synced.missionSetup ? structuredClone(synced.missionSetup) : undefined,
  };
}

export function applyMatchSyncSnapshot(
  battle: ActiveBattleState,
  snapshot: MatchSyncSnapshot
): ActiveBattleState {
  const view: 'A' | 'B' = battle.viewingPlayer ?? 'A';
  const mySlot = snapshot.players[view];
  const oppSlot = snapshot.players[view === 'A' ? 'B' : 'A'];
  return {
    ...battle,
    round: snapshot.round,
    phase: snapshot.phase,
    activeTurn: snapshot.activePlayer === view ? 'mine' : 'opponent',
    myCp: mySlot.cp,
    oppCp: oppSlot.cp,
    liveUnits: mySlot.liveUnits,
    ftgg: mySlot.ftgg,
    katah: mySlot.katah,
    waaagh: mySlot.waaagh,
    combatDoctrines: mySlot.combatDoctrines,
    gateOfInfinity: mySlot.gateOfInfinity,
    nurglesGift: mySlot.nurglesGift,
    tyranidsShadow: mySlot.tyranidsShadow,
    voiceOfCommand: mySlot.voiceOfCommand,
    miracleDice: mySlot.miracleDice,
    blessingsOfKhorne: mySlot.blessingsOfKhorne,
    cabalRituals: mySlot.cabalRituals,
    battleFocus: mySlot.battleFocus,
    powerFromPain: mySlot.powerFromPain,
    cultAmbush: mySlot.cultAmbush,
    prioritisedEfficiency: mySlot.prioritisedEfficiency,
    doctrinaImperatives: mySlot.doctrinaImperatives,
    thrillSeekers: mySlot.thrillSeekers,
    codeChivalric: mySlot.codeChivalric,
    harbingersOfDread: mySlot.harbingersOfDread,
    shadowOfChaos: mySlot.shadowOfChaos,
    assignedAgents: mySlot.assignedAgents,
    players: structuredClone(snapshot.players),
    missionSetup: snapshot.missionSetup ?? battle.missionSetup,
  };
}

const WARLORD_BONUS_CP_ABILITY_LABELS: Record<string, string> = {
  'strategic commander': '戰略指揮官',
  'transhuman strategist': '超人戰略家',
  'aquila commander': '鷹徽指揮官',
  'da boss': '老大 (Da Boss)',
};

/**
 * Dynamically checks whether a unit datasheet carries a battle-round Warlord +1 CP ability
 * (Strategic Commander / Transhuman Strategist / Aquila Commander / Da Boss, or matching official wording).
 */
export function getWarlordBonusCpAbility(
  ds?: UnitDatasheet | null
): { nameEn: string; nameZh: string } | null {
  if (!ds?.abilities?.length) return null;
  for (const ab of ds.abilities) {
    const rawName = (ab.nameEn ?? '').trim();
    const key = rawName.toLowerCase();
    if (key in WARLORD_BONUS_CP_ABILITY_LABELS) {
      return {
        nameEn: rawName,
        nameZh: ab.nameZh?.trim() || WARLORD_BONUS_CP_ABILITY_LABELS[key],
      };
    }
    const textEn = (ab.textEn ?? '').toLowerCase();
    if (
      textEn.includes('if a model with this ability is your warlord, gain 1cp') ||
      textEn.includes('if this model is your warlord, gain 1cp')
    ) {
      return {
        nameEn: rawName || 'Strategic Commander',
        nameZh: ab.nameZh?.trim() || '戰略指揮官',
      };
    }
  }
  return null;
}

export function unitHasStrategicCommanderAbility(ds?: UnitDatasheet | null): boolean {
  return Boolean(getWarlordBonusCpAbility(ds));
}

/** The living Warlord's "+1 CP at the start of the battle round" ability, if any. */
export function getActiveWarlordCpAbility(
  liveUnits: LiveUnitState[],
  factionId: string
): { nameEn: string; nameZh: string } | null {
  const warlord = liveUnits.find((u) => u.isWarlord);
  if (!warlord || warlord.deploymentStatus === 'destroyed' || warlord.currentModels <= 0) return null;
  return getWarlordBonusCpAbility(
    getFactionById(factionId).units.find((u) => u.id === warlord.unitId)
  );
}

/** The bonus is gained at the start of the battle round, so the opponent's is due at the same time as mine. */
export function isOpponentWarlordBonusDue(battle: ActiveBattleState): boolean {
  const oppSlot = battle.players?.[(battle.viewingPlayer ?? 'A') === 'A' ? 'B' : 'A'];
  if (!oppSlot || (battle.oppExtraCpEarnedRounds ?? []).includes(battle.round)) return false;
  return Boolean(getActiveWarlordCpAbility(oppSlot.liveUnits, oppSlot.factionId));
}

const cpTurnKey = (battle: ActiveBattleState) => `${battle.round}-${getActivePlayer(battle)}`;

export function isCommandCpClaimed(battle: ActiveBattleState): boolean {
  return (battle.cpClaimedTurns ?? []).includes(cpTurnKey(battle));
}

export interface ClaimCommandCpOptions {
  warlordNameZh?: string;
  warlordAbilityZh?: string;
  canClaimWarlordBonus: boolean;
  phaseContextZh: string;
}

/**
 * 熟手清單可以不領指揮點就直接結束回合；規則是自動拿，所以補上。
 * 這一輪自己用「＋」加過點數的人是手動記帳，不補，免得多算。
 */
export function claimMissedCommandCp(battle: ActiveBattleState): ClaimCommandCpResult | null {
  if (isCommandCpClaimed(battle)) return null;
  if (battle.cpLedger.some((e) => e.round === battle.round && e.delta > 0 && e.reason.startsWith('HUD 手動'))) return null;
  const ability = getActiveWarlordCpAbility(battle.liveUnits, battle.factionId);
  return applyCommandPhaseCpClaim(battle, {
    warlordNameZh: battle.liveUnits.find((u) => u.isWarlord)?.nameZh,
    warlordAbilityZh: ability?.nameZh,
    canClaimWarlordBonus: Boolean(ability),
    phaseContextZh: '回合結束補領指揮點：',
  });
}

export interface ClaimCommandCpResult {
  battle: ActiveBattleState;
  myAdded: number;
  oppAdded: number;
  warlordBonusAdded: boolean;
  reason: string;
}

/**
 * Atomically grants core +1 CP to both players and, when eligible and not yet claimed this round,
 * grants each living Warlord's +1 battle-round bonus CP (marking `extraCpEarnedRounds` /
 * `oppExtraCpEarnedRounds`) and records that this turn's CP was claimed.
 */
export function applyCommandPhaseCpClaim(
  battle: ActiveBattleState,
  opts: ClaimCommandCpOptions
): ClaimCommandCpResult {
  const prevEarned = battle.extraCpEarnedRounds ?? [];
  const alreadyClaimedBonusThisRound = prevEarned.includes(battle.round);
  const warlordBonusAdded = Boolean(opts.canClaimWarlordBonus && !alreadyClaimedBonusThisRound);
  const myAdded = 1 + (warlordBonusAdded ? 1 : 0);
  const oppBonusAdded = isOpponentWarlordBonusDue(battle);
  const oppAdded = 1 + (oppBonusAdded ? 1 : 0);
  const nextMyCp = Math.max(0, battle.myCp + myAdded);
  const nextOppCp = Math.max(0, battle.oppCp + oppAdded);

  const bonusLabel = opts.warlordNameZh && opts.warlordAbilityZh
    ? `戰帥（${opts.warlordNameZh} · ${opts.warlordAbilityZh}）+1`
    : opts.warlordAbilityZh
      ? `戰帥（${opts.warlordAbilityZh}）+1`
      : '戰帥能力 +1';

  const reason = warlordBonusAdded
    ? `${opts.phaseContextZh}（核心 +1 ＋ ${bonusLabel}）`
    : `${opts.phaseContextZh}核心 +1 CP`;

  const curAnalytics = battle.analytics ?? {
    roundsPlayed: battle.round,
    cpSpentByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    ftggSpotsByRound: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    observerCasualties: [],
    finalMyCp: nextMyCp,
  };

  const nextBattle: ActiveBattleState = {
    ...battle,
    myCp: nextMyCp,
    oppCp: nextOppCp,
    extraCpEarnedRounds: warlordBonusAdded
      ? Array.from(new Set([...prevEarned, battle.round]))
      : prevEarned,
    oppExtraCpEarnedRounds: oppBonusAdded
      ? [...(battle.oppExtraCpEarnedRounds ?? []), battle.round]
      : battle.oppExtraCpEarnedRounds,
    cpClaimedTurns: Array.from(new Set([...(battle.cpClaimedTurns ?? []), cpTurnKey(battle)])),
    analytics: {
      ...curAnalytics,
      roundsPlayed: Math.max(curAnalytics.roundsPlayed, battle.round),
      finalMyCp: nextMyCp,
    },
    cpLedger: [
      {
        id: `cp-cmd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: battle.round,
        phase: battle.phase,
        delta: myAdded,
        reason,
        balanceAfter: nextMyCp,
      },
      ...battle.cpLedger,
    ],
  };

  return {
    battle: nextBattle,
    myAdded,
    oppAdded,
    warlordBonusAdded,
    reason,
  };
}



