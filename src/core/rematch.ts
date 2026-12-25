import type { ActiveBattleState, ArmyRoster, LiveUnitState, UnitOpeningFormation } from '../types/schema.ts';
import { buildLiveUnitsFromRoster, createBattleFromRoster, createDualPlayerBattle } from './battle-engine.ts';
import { getFactionById } from './faction-registry.ts';
import { applyOpeningFormation } from './formation-engine.ts';

/** Saves from before formations were kept still know who was leading whom. */
function leadersOnly(units: LiveUnitState[]): UnitOpeningFormation[] {
  return units.map((u) => ({
    id: u.instanceId,
    ...(u.attachedToInstanceId ? { leadsId: u.attachedToInstanceId } : {}),
  }));
}

export interface RematchSource {
  rosterA: ArmyRoster;
  rosterB: ArmyRoster | null;
  formationA: UnitOpeningFormation[];
  formationB?: UnitOpeningFormation[];
}

/** The armies as they stood when this battle began, whoever is on screen now. */
export function getRematchSource(battle: ActiveBattleState, fallbackRoster: ArmyRoster): RematchSource {
  const a = battle.players?.A;
  const b = battle.players?.B;
  const liveA = !battle.players || battle.viewingPlayer !== 'B' ? battle.liveUnits : a!.liveUnits;
  const liveB = battle.players && battle.viewingPlayer === 'B' ? battle.liveUnits : b?.liveUnits;
  return {
    rosterA: structuredClone(a?.rosterSnapshot ?? fallbackRoster),
    rosterB: b ? structuredClone(b.rosterSnapshot) : null,
    formationA: battle.openingFormation?.A ?? leadersOnly(liveA),
    formationB: liveB ? (battle.openingFormation?.B ?? leadersOnly(liveB)) : undefined,
  };
}

/** Same armies, formations, mission and phones; everything that happened in the last game is gone. */
export function createRematchBattle(battle: ActiveBattleState, fallbackRoster: ArmyRoster): ActiveBattleState {
  const { rosterA, rosterB, formationA, formationB } = getRematchSource(battle, fallbackRoster);
  const live = (roster: ArmyRoster, formation?: UnitOpeningFormation[]) =>
    applyOpeningFormation(buildLiveUnitsFromRoster(roster, getFactionById(roster.factionId)), formation);
  const viewingB = battle.viewingPlayer === 'B';
  const modeOf = (slot: 'A' | 'B') =>
    (battle.players && (slot === 'B') !== viewingB ? battle.players[slot].secondaryMode : battle.secondaryMode) ??
    'tactical';
  const missionSetup =
    battle.missionSetup ?? createBattleFromRoster(rosterA, getFactionById(rosterA.factionId)).missionSetup!;

  const fresh = createDualPlayerBattle({
    rosterA,
    rosterB,
    opponentNameFallback: battle.opponentFaction,
    missionSetup: structuredClone(missionSetup),
    secondaryModeA: modeOf('A'),
    secondaryModeB: modeOf('B'),
    liveUnitsA: live(rosterA, formationA),
    liveUnitsB: rosterB ? live(rosterB, formationB) : undefined,
    dualViewMode: battle.dualViewMode,
    simplifiedGame: battle.simplifiedGame,
  });
  return {
    ...fresh,
    hostFactionId: battle.hostFactionId ?? fresh.hostFactionId,
    ...(battle.teachingStages ? { teachingStages: { ...battle.teachingStages } } : {}),
    ...(battle.quickTargets && !rosterB
      ? {
          quickTargets: battle.quickTargets.map((u) => ({
            ...u,
            currentModels: u.maxModels,
            currentModelWounds: u.woundsPerModel,
            deploymentStatus: 'board' as const,
          })),
        }
      : {}),
    ...(battle.isPracticePresetBattle ? { isPracticePresetBattle: true } : {}),
  };
}
