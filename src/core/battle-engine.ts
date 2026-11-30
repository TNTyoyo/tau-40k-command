import type {
  ActiveBattleState,
  ArmyRoster,
  FactionBaselineData,
  LiveUnitState,
  PhaseId,
  Stratagem,
} from '../types/schema.ts';
import {
  createInitialKatahState,
  readyAllKatahUnits,
} from '../factions/custodes/katah-engine.ts';
import {
  createInitialWaaaghState,
  tickWaaaghOnTurnSwitch,
} from '../factions/orks/waaagh-engine.ts';
import { CORE_RULES, evaluateRoster, getActiveDetachments } from './builder-engine.ts';
import {
  findFactionConfig,
  getFactionById,
  synthesizeUnitForFaction,
} from './faction-registry.ts';

export const PHASE_ORDER: PhaseId[] = ['command', 'movement', 'shooting', 'charge', 'fight'];

export function createBattleFromRoster(
  roster: ArmyRoster,
  faction: FactionBaselineData,
  opponentFaction = '星際戰士 (Space Marines)',
  missionPack = '標準對戰規則',
  forceDisposition = '標準規則',
  goingFirst = true
): ActiveBattleState {
  const summary = evaluateRoster(roster, faction);
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const enhMap = new Map(
    faction.detachments.flatMap((d) => d.enhancements.map((e) => [e.id, e] as const))
  );

  const liveUnits: LiveUnitState[] = roster.units.map((ru) => {
    const ds = unitMap.get(ru.unitId);
    const synth = ds
      ? synthesizeUnitForFaction(faction.factionId, ds, ru.selectedDrones, ru.modelCount)
      : null;
    const woundsPerModel = synth?.effectiveWounds ?? ds?.stats.w ?? 1;
    const enh = ru.enhancementId ? enhMap.get(ru.enhancementId) : undefined;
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
      enhancementNameZh: enh?.nameZh ?? enh?.nameEn,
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

  return {
    id: `battle-${Date.now()}`,
    rosterId: roster.id,
    rosterName: roster.name,
    factionId: roster.factionId,
    selectedDetachmentIds: [...roster.selectedDetachmentIds],
    opponentFaction,
    missionPack,
    forceDisposition,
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

  const filtered = all.filter(
    (s) => s.phases.includes(battle.phase) && (s.turn === 'either' || s.turn === turnKey)
  );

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

export function advanceBattlePhase(battle: ActiveBattleState): ActiveBattleState {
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
    return {
      ...battle,
      phase: PHASE_ORDER[idx + 1],
      liveUnits: unlockedUnits,
      ftgg: clearedFtgg,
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
    hasPerformedAction: false,
  }));

  const nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: nextTurn,
    phase: 'command',
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    logs: [
      {
        id: `log-turn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: nextTurn,
        phase: 'command',
        message: `進入第 ${nextRound} 回合 — ${nextTurn === 'mine' ? '我方回合' : '對手回合'}`,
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
  return resolvedState;
}

/**
 * One-click transition from Opponent Turn directly back to My Turn (Command Phase).
 * If I went first, switching from Opponent Turn to My Turn advances the Battle Round by +1 (max 5).
 * If Opponent went first, switching to My Turn stays in the same Battle Round.
 * Preserves 11e Battle-shock state (never auto-cleared).
 */
export function switchToMyTurn(battle: ActiveBattleState): ActiveBattleState {
  if (battle.activeTurn === 'mine') return battle;

  const nextRound = battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
  const nextTurnUnits = battle.liveUnits.map((u) => ({
    ...u,
    stratagemLockedThisPhase: false,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    hasPerformedAction: false,
  }));

  let nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: 'mine',
    phase: 'command',
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    logs: [
      {
        id: `log-switch-myturn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: 'mine',
        phase: 'command',
        message: `一鍵切回我方回合 — 第 ${nextRound} 回合指揮階段`,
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
  return nextState;
}

/**
 * One-click transition from My Turn directly to Opponent Turn (Command Phase).
 * If Opponent went first (goingFirst === false), ending My Turn advances the Battle Round by +1 (max 5).
 * If I went first (goingFirst === true), switching to Opponent Turn stays in the same Battle Round.
 * Preserves 11e Battle-shock state (never auto-cleared).
 */
export function switchToOpponentTurn(battle: ActiveBattleState): ActiveBattleState {
  if (battle.activeTurn === 'opponent') return battle;

  const nextRound = !battle.goingFirst ? Math.min(5, battle.round + 1) : battle.round;
  const nextTurnUnits = battle.liveUnits.map((u) => ({
    ...u,
    stratagemLockedThisPhase: false,
    hasMoved: false,
    hasShot: false,
    hasCharged: false,
    hasPerformedAction: false,
  }));

  let nextState: ActiveBattleState = {
    ...battle,
    round: nextRound,
    activeTurn: 'opponent',
    phase: 'command',
    liveUnits: nextTurnUnits,
    ftgg: { spottedTargets: [], guidedUnitIds: [] },
    logs: [
      {
        id: `log-switch-oppturn-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour12: false }),
        round: nextRound,
        turn: 'opponent',
        phase: 'command',
        message: `一鍵切至對手回合 — 第 ${nextRound} 回合對手指揮階段`,
      },
      ...battle.logs.slice(0, 49),
    ],
  };

  if (nextState.factionId === 'orks') {
    nextState = tickWaaaghOnTurnSwitch(nextState);
  }
  return nextState;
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
}

export function calculateScoreTotals(battle: ActiveBattleState): ScoreTotalsResult {
  const myPrimaryRaw = battle.roundScores.reduce((s, r) => s + r.myPrimary, 0);
  const mySecondaryRaw = battle.roundScores.reduce((s, r) => s + r.mySecondary, 0);
  const oppPrimaryRaw = battle.roundScores.reduce((s, r) => s + r.oppPrimary, 0);
  const oppSecondaryRaw = battle.roundScores.reduce((s, r) => s + r.oppSecondary, 0);

  const myPrimary = Math.min(50, myPrimaryRaw);
  const mySecondary = Math.min(40, mySecondaryRaw);
  const oppPrimary = Math.min(50, oppPrimaryRaw);
  const oppSecondary = Math.min(40, oppSecondaryRaw);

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
    myPrimaryOverflow: myPrimaryRaw > 50,
    mySecondaryOverflow: mySecondaryRaw > 40,
    oppPrimaryOverflow: oppPrimaryRaw > 50,
    oppSecondaryOverflow: oppSecondaryRaw > 40,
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
