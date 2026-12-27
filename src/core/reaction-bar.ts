import type { ActiveBattleState, FactionBaselineData, PhaseId, Stratagem } from '../types/schema.ts';
import { CORE_RULES } from './builder-engine.ts';

export const RAPID_INGRESS_ID = 'core-rapid-ingress';

/**
 * Core Stratagems the defending player reaches for, by the phase the 11E core rules allow them in:
 * Rapid Ingress 15.07 and Fire Overwatch 15.08 (end of the opponent's Movement phase), Smokescreen
 * 15.10 (Shooting), Heroic Intervention 15.11 (Charge), Counteroffensive 15.12 (Fight).
 */
const REACTIONS_BY_PHASE: Partial<Record<PhaseId, string[]>> = {
  movement: ['core-overwatch', RAPID_INGRESS_ID],
  shooting: ['core-smokescreen', 'core-command-reroll'],
  charge: ['core-heroic-intervention', 'core-command-reroll'],
  fight: ['core-counter-offensive', 'core-command-reroll'],
};

export interface ReactionOption {
  strat: Stratagem;
  /** Why it cannot be used right now */
  blockedZh?: string;
}

/** Each player can use the same Stratagem only once per phase (15.01). */
function usedThisPhase(battle: ActiveBattleState, strat: Stratagem): boolean {
  const name = `發動「${strat.nameZh ?? strat.nameEn}」`;
  const viewer = battle.viewingPlayer ?? 'A';
  return battle.logs.some(
    (l) =>
      l.round === battle.round &&
      l.turn === battle.activeTurn &&
      l.phase === battle.phase &&
      // On a shared phone "opponent's turn" means a different player depending on who is on screen
      (l.by === undefined || l.by === viewer) &&
      l.message.startsWith(name)
  );
}

/**
 * Why a Stratagem cannot be used right now, in the player's words; undefined when it can.
 * Every list and button asks this, so no two places on screen can disagree.
 */
export function getStratagemBlockZh(
  battle: ActiveBattleState,
  faction: Pick<FactionBaselineData, 'units'>,
  strat: Stratagem
): string | undefined {
  const unitMap = new Map(faction.units.map((u) => [u.id, u]));
  const alive = battle.liveUnits.filter((u) => u.deploymentStatus !== 'destroyed' && u.currentModels > 0);
  const hasSmoke = alive.some((u) =>
    unitMap.get(u.unitId)?.keywords.some((k) => k.toUpperCase() === 'SMOKE')
  );
  const hasReserves = alive.some(
    (u) => u.deploymentStatus === 'strategic-reserves' || u.deploymentStatus === 'deep-strike'
  );

  if (usedThisPhase(battle, strat)) return '這個階段已經用過';
  if (strat.id === RAPID_INGRESS_ID && battle.round === 1) return '第 1 回合不能用';
  if (strat.id === RAPID_INGRESS_ID && !hasReserves) return '你沒有預備隊';
  if (strat.id === 'core-smokescreen' && !hasSmoke) return '你沒有 SMOKE 單位';
  if (battle.myCp < strat.cp) return `CP 不足，需要 ${strat.cp}，目前 ${battle.myCp}`;
  return undefined;
}

/** Every Stratagem of a list with its reason, the ones that can be used first. */
export function withStratagemBlocks(
  battle: ActiveBattleState,
  faction: Pick<FactionBaselineData, 'units'>,
  strats: Stratagem[]
): ReactionOption[] {
  const all = strats.map((strat) => ({ strat, blockedZh: getStratagemBlockZh(battle, faction, strat) }));
  return [...all.filter((o) => !o.blockedZh), ...all.filter((o) => o.blockedZh)];
}

export function getReactionOptions(battle: ActiveBattleState, faction: FactionBaselineData): ReactionOption[] {
  if (battle.activeTurn !== 'opponent') return [];
  return (REACTIONS_BY_PHASE[battle.phase] ?? []).flatMap((id) => {
    const strat = CORE_RULES.coreStratagems.find((s) => s.id === id);
    return strat ? [{ strat, blockedZh: getStratagemBlockZh(battle, faction, strat) }] : [];
  });
}
