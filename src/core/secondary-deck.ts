import { getSecondaryObjectiveMeta, type SecondaryObjectiveMeta } from '../data/battle-presets.ts';
import type { ActiveBattleState, SecondaryDeckState } from '../types/schema.ts';
import { isFinalTurn } from './battle-engine.ts';

/** Chapter Approved 2026-27: two new cards every Command phase, on top of any card still held. */
export const SECONDARY_CARDS_PER_TURN = 2;

/** "If it is the first battle round, draw one new card and shuffle this card back": never dealt in round 1. */
const NOT_IN_ROUND_ONE = '固守要塞 (Defend Stronghold)';

const deckStateOf = (b: ActiveBattleState): SecondaryDeckState =>
  b.secondaryDeckState ?? { used: [], drawnRound: 0, fresh: [] };

function deal(b: ActiveBattleState, deck: string[], count: number, exclude: string[] = []): string[] {
  const out = new Set([...b.activeSecondaries, ...deckStateOf(b).used, ...exclude]);
  if (b.round === 1) out.add(NOT_IN_ROUND_ONE);
  const left = deck.filter((name) => !out.has(name));
  const dealt: string[] = [];
  while (dealt.length < count && left.length > 0) {
    dealt.push(...left.splice(Math.floor(Math.random() * left.length), 1));
  }
  return dealt;
}

export function hasDrawnSecondariesThisTurn(b: ActiveBattleState): boolean {
  return deckStateOf(b).drawnRound === b.round;
}

export function drawTurnSecondaries(b: ActiveBattleState, deck: string[]): ActiveBattleState {
  if (hasDrawnSecondariesThisTurn(b)) return b;
  const dealt = deal(b, deck, SECONDARY_CARDS_PER_TURN);
  return {
    ...b,
    activeSecondaries: [...b.activeSecondaries, ...dealt],
    secondaryDeckState: { ...deckStateOf(b), drawnRound: b.round, fresh: dealt },
  };
}

/** Records a card drawn from the real deck on the table (or puts a wrong pick back). */
export function setHeldSecondary(b: ActiveBattleState, name: string, held: boolean): ActiveBattleState {
  const state = deckStateOf(b);
  const without = (names: string[]) => names.filter((n) => n !== name);
  if (!held) {
    const fresh = without(state.fresh);
    return {
      ...b,
      activeSecondaries: without(b.activeSecondaries),
      // Every card of this turn was taken back: the app may deal again
      secondaryDeckState: {
        ...state,
        fresh,
        drawnRound: fresh.length === 0 && state.fresh.includes(name) ? 0 : state.drawnRound,
      },
    };
  }
  if (b.activeSecondaries.includes(name) || state.used.includes(name)) return b;
  return {
    ...b,
    activeSecondaries: [...b.activeSecondaries, name],
    secondaryDeckState: {
      ...state,
      fresh: hasDrawnSecondariesThisTurn(b) ? [...state.fresh, name] : [name],
      drawnRound: b.round,
    },
  };
}

/** Takes an achieved or discarded card out of the hand for the rest of the battle. */
export function retireSecondary(b: ActiveBattleState, name: string): ActiveBattleState {
  const state = deckStateOf(b);
  return {
    ...b,
    activeSecondaries: b.activeSecondaries.filter((s) => s !== name),
    secondaryDeckState: {
      ...state,
      used: [...state.used.filter((s) => s !== name), name],
      fresh: state.fresh.filter((s) => s !== name),
    },
  };
}

/** Discarding at the end of my turn gives 1CP in total, however many cards are discarded. */
export function canDiscardForCp(b: ActiveBattleState): boolean {
  return deckStateOf(b).cpDiscardRound !== b.round;
}

export function discardSecondary(b: ActiveBattleState, name: string): ActiveBattleState {
  const next = retireSecondary(b, name);
  if (!canDiscardForCp(b)) return next;
  return { ...next, myCp: b.myCp + 1, secondaryDeckState: { ...deckStateOf(next), cpDiscardRound: b.round } };
}

/** The card's own "when drawn" rule, only in the Command phase it was drawn. */
export function canRedrawFree(b: ActiveBattleState, name: string): boolean {
  const rule = getSecondaryObjectiveMeta(name)?.freeRedraw;
  if (!rule || !hasDrawnSecondariesThisTurn(b) || !deckStateOf(b).fresh.includes(name)) return false;
  if (rule.when === 'round1') return b.round === 1;
  if (rule.when === 'pair') {
    return b.activeSecondaries.some(
      (s) => s !== name && getSecondaryObjectiveMeta(s)?.freeRedraw?.when === 'pair'
    );
  }
  return true;
}

export function canSwapForCp(b: ActiveBattleState): boolean {
  return !deckStateOf(b).cpSwapUsed && b.myCp >= 1;
}

export function replaceSecondary(
  b: ActiveBattleState,
  name: string,
  deck: string[],
  pay: 'free' | 'cp'
): ActiveBattleState {
  if (!b.activeSecondaries.includes(name)) return b;
  if (pay === 'free' ? !canRedrawFree(b, name) : !canSwapForCp(b)) return b;
  const [dealt] = deal(b, deck, 1);
  if (!dealt) return b;
  const backToDeck = pay === 'free' && Boolean(getSecondaryObjectiveMeta(name)?.freeRedraw?.toDeck);
  const state = deckStateOf(b);
  return {
    ...b,
    myCp: pay === 'cp' ? b.myCp - 1 : b.myCp,
    activeSecondaries: b.activeSecondaries.map((s) => (s === name ? dealt : s)),
    secondaryDeckState: {
      ...state,
      used: backToDeck ? state.used : [...state.used, name],
      fresh: [...state.fresh.filter((s) => s !== name), dealt],
      cpSwapUsed: state.cpSwapUsed || pay === 'cp',
    },
  };
}

/** VP choices for a card at the end of the current turn; empty when it cannot score now. */
export function getSecondaryVpOptions(b: ActiveBattleState, meta: SecondaryObjectiveMeta): number[] {
  const mine = b.activeTurn === 'mine';
  if (meta.name === NOT_IN_ROUND_ONE && b.round === 1) return [];
  // "End of your opponent's turn or the end of the fifth battle round, whichever comes first"
  const lastChance = mine && isFinalTurn(b) && meta.myTurnVp.length === 0;
  const tiers = mine && !lastChance ? meta.myTurnVp : meta.oppTurnVp;
  if (tiers.length === 0) return [];
  return b.secondaryMode === 'fixed' && meta.fixed ? meta.fixed.vpTiers : tiers;
}

/** On my own turn: the higher score this card can still give at the end of the opponent's turn, else 0. */
export function getSecondaryLaterVp(b: ActiveBattleState, meta: SecondaryObjectiveMeta): number {
  if (b.activeTurn !== 'mine' || isFinalTurn(b)) return 0;
  if (b.secondaryMode === 'fixed' && meta.fixed) return 0;
  const now = Math.max(0, ...getSecondaryVpOptions(b, meta));
  const later = Math.max(0, ...meta.oppTurnVp);
  return now > 0 && later > now ? later : 0;
}

/** Every VP value a card can give, for the free-form scoreboard that is not tied to a step. */
export function getAllSecondaryVp(b: ActiveBattleState, meta: SecondaryObjectiveMeta): number[] {
  if (b.secondaryMode === 'fixed' && meta.fixed) return meta.fixed.vpTiers;
  return [...new Set([...meta.myTurnVp, ...meta.oppTurnVp])].sort((x, y) => x - y);
}

export function getSecondaryVpSummaryZh(b: ActiveBattleState, meta: SecondaryObjectiveMeta): string {
  return b.secondaryMode === 'fixed' && meta.fixed ? meta.fixed.vpSummaryZh : meta.vpSummaryZh;
}

/** Removes cards of an older deck from a battle that was saved before the deck was corrected. */
export function dropRetiredSecondaries(b: ActiveBattleState): ActiveBattleState {
  const keep = (cards: string[], mode?: 'tactical' | 'fixed') =>
    cards.filter((name) => {
      const meta = getSecondaryObjectiveMeta(name);
      return Boolean(meta && (mode !== 'fixed' || meta.fixed));
    });
  return {
    ...b,
    activeSecondaries: keep(b.activeSecondaries, b.secondaryMode),
    ...(b.players
      ? {
          players: {
            A: { ...b.players.A, activeSecondaries: keep(b.players.A.activeSecondaries, b.players.A.secondaryMode) },
            B: { ...b.players.B, activeSecondaries: keep(b.players.B.activeSecondaries, b.players.B.secondaryMode) },
          },
        }
      : {}),
  };
}

/** 手上的卡一行列完：抽完 2 張時，第二張常在畫面下面，新手會漏看。 */
export function getHandTitleZh(owner: string, hand: string[]): string {
  const names = hand.map((name) => name.replace(/ \(.*/, '')).join('、');
  return `${owner}的次要任務（${hand.length} 張）${names ? `：${names}` : ''}`;
}
