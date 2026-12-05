import type { Rank, Suit, SuitCard } from '../../core/cards';
import type { GameEngine } from '../../core/engine';
import type { GameConfig } from '../../core/types';
import { ALL_COVER_MULTIPLIER, HAND_SIZE, POINTS_PER_UNIT, SEATS } from './rules';

export const SUITS: readonly Suit[] = ['spade', 'heart', 'club', 'diamond'];

/** 某花色目前接到的兩端；null = 7 尚未打出 */
export type Lane = { low: number; high: number } | null;

export interface SevensAction {
  kind: 'play' | 'cover';
  card: SuitCard;
}

export interface SevensState {
  hands: SuitCard[][];
  covered: SuitCard[][];
  lanes: Record<Suit, Lane>;
  toMove: number;
  /** 封門規則 */
  seal: boolean;
  /** 各座位最近一次的動作 */
  last: (SevensAction | null)[];
}

export const sameCard = (a: SuitCard, b: SuitCard): boolean => a.suit === b.suit && a.rank === b.rank;

export const sortHand = (hand: SuitCard[]): SuitCard[] =>
  hand.sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || a.rank - b.rank);

export function fullDeck(): SuitCard[] {
  return SUITS.flatMap((suit) => Array.from({ length: HAND_SIZE }, (_, i): SuitCard => ({ suit, rank: (i + 1) as Rank })));
}

export function shuffle<T>(items: T[], random: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const isSealed = (state: SevensState, suit: Suit): boolean => {
  const lane = state.lanes[suit];
  return state.seal && lane !== null && (lane.low === 1 || lane.high === 13);
};

export function isPlayable(state: SevensState, { suit, rank }: SuitCard): boolean {
  // 第一手只能出黑桃 7
  if (SUITS.every((s) => state.lanes[s] === null)) return suit === 'spade' && rank === 7;
  const lane = state.lanes[suit];
  if (lane === null) return rank === 7;
  if (isSealed(state, suit)) return false;
  return rank === lane.low - 1 || rank === lane.high + 1;
}

/** 有牌必出；無牌可出時任選一張蓋下 */
function actionsFor(state: SevensState, seat: number): SevensAction[] {
  const playable = state.hands[seat].filter((card) => isPlayable(state, card));
  if (playable.length > 0) return playable.map((card) => ({ kind: 'play', card }));
  return state.hands[seat].map((card) => ({ kind: 'cover', card }));
}

export const coveredPoints = (cards: readonly SuitCard[]): number => cards.reduce((sum, card) => sum + card.rank, 0);

/** 全蓋者反勝（金額加倍），否則蓋牌點數最低者勝 */
export function winners(state: SevensState): { seats: number[]; allCover: boolean } {
  const seats = state.covered.map((_, seat) => seat);
  const all = seats.filter((seat) => state.covered[seat].length === HAND_SIZE);
  if (all.length > 0) return { seats: all, allCover: true };
  const points = state.covered.map(coveredPoints);
  const min = Math.min(...points);
  return { seats: seats.filter((seat) => points[seat] === min), allCover: false };
}

function unitScores(state: SevensState): number[] {
  const { seats, allCover } = winners(state);
  const points = state.covered.map(coveredPoints);
  const scores = points.map(() => 0);
  const multiplier = allCover ? ALL_COVER_MULTIPLIER : 1;
  for (let loser = 0; loser < SEATS; loser++) {
    if (seats.includes(loser)) continue;
    for (const winner of seats) {
      const amount = (Math.abs(points[loser] - points[winner]) * multiplier) / POINTS_PER_UNIT / seats.length;
      scores[loser] -= amount;
      scores[winner] += amount;
    }
  }
  return scores;
}

export function createSevensEngine(random: () => number = Math.random): GameEngine<SevensState, SevensAction> {
  return {
    createInitialState(config: GameConfig): SevensState {
      const deck = shuffle(fullDeck(), random);
      const hands = Array.from({ length: SEATS }, (_, seat) => sortHand(deck.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE)));
      return {
        hands,
        covered: hands.map(() => []),
        lanes: { spade: null, heart: null, club: null, diamond: null },
        toMove: hands.findIndex((hand) => hand.some((card) => card.suit === 'spade' && card.rank === 7)),
        seal: config.rules.seal === true,
        last: hands.map(() => null),
      };
    },
    currentSeat: (state) => state.toMove,
    legalActions: (state, seat) => (seat === state.toMove ? actionsFor(state, seat) : []),
    applyAction(state, seat, action) {
      const legal = seat === state.toMove && actionsFor(state, seat).some((a) => a.kind === action.kind && sameCard(a.card, action.card));
      if (!legal) throw new Error(`不合法的動作：${action.kind} ${action.card.suit} ${action.card.rank}`);
      const { card } = action;
      const hands = state.hands.map((hand, s) => (s === seat ? hand.filter((c) => !sameCard(c, card)) : hand));
      const last = state.last.map((a, s) => (s === seat ? action : a));
      const next = { ...state, hands, last, toMove: (seat + 1) % SEATS };
      if (action.kind === 'cover') {
        return { ...next, covered: state.covered.map((cards, s) => (s === seat ? [...cards, card] : cards)) };
      }
      const lane = state.lanes[card.suit];
      const grown = lane ? { low: Math.min(lane.low, card.rank), high: Math.max(lane.high, card.rank) } : { low: 7, high: 7 };
      return { ...next, lanes: { ...state.lanes, [card.suit]: grown } };
    },
    isFinished: (state) => state.hands.every((hand) => hand.length === 0),
    result(state) {
      return { unitScores: this.isFinished(state) ? unitScores(state) : state.hands.map(() => 0) };
    },
  };
}

export const sevensEngine = createSevensEngine();
