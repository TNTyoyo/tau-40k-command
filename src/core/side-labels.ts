import type { ActiveBattleState } from '../types/schema.ts';

type NamedBattle = Pick<ActiveBattleState, 'players' | 'viewingPlayer' | 'dualViewMode' | 'activeTurn'>;

/** Faction names of both players; two armies of the same faction get A / B behind the name. */
export function getPlayerNames(battle: Pick<ActiveBattleState, 'players'>): Record<'A' | 'B', string> | null {
  if (!battle.players) return null;
  const { A, B } = battle.players;
  return A.factionNameZh === B.factionNameZh
    ? { A: `${A.factionNameZh} A`, B: `${B.factionNameZh} B` }
    : { A: A.factionNameZh, B: B.factionNameZh };
}

/**
 * What to call each side on screen. On one shared phone "我方" changes meaning with every handover,
 * so both sides go by their faction name there.
 */
export function getSideLabels(battle: NamedBattle): { mine: string; opponent: string } {
  const names = battle.dualViewMode === 'single-phone' ? getPlayerNames(battle) : null;
  if (!names) return { mine: '我方', opponent: '對手' };
  return (battle.viewingPlayer ?? 'A') === 'A'
    ? { mine: names.A, opponent: names.B }
    : { mine: names.B, opponent: names.A };
}

/**
 * A pair of numbers in an order that never flips: on a shared phone always A then B, like the name buttons;
 * on my own phone always me then the opponent.
 */
export function getFixedOrderPair(
  battle: Pick<NamedBattle, 'dualViewMode' | 'viewingPlayer'>,
  mine: number,
  opponent: number
): { tag: string; value: number }[] {
  if (battle.dualViewMode !== 'single-phone') return [{ tag: '我', value: mine }, { tag: '敵', value: opponent }];
  const [a, b] = (battle.viewingPlayer ?? 'A') === 'A' ? [mine, opponent] : [opponent, mine];
  return [{ tag: 'A', value: a }, { tag: 'B', value: b }];
}

/** Whose turn it is, for text that is kept (logs, reports) and may be read from the other side later. */
export function getTurnOwnerZh(battle: NamedBattle, turn: 'mine' | 'opponent' = battle.activeTurn): string {
  const names = getPlayerNames(battle);
  if (!names) return turn === 'mine' ? '我方' : '對手';
  const view = battle.viewingPlayer ?? 'A';
  return names[turn === 'mine' ? view : view === 'A' ? 'B' : 'A'];
}
