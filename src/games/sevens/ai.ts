import type { SuitCard } from '../../core/cards';
import type { AIStrategy } from '../../core/engine';
import type { Difficulty } from '../../core/types';
import { fullDeck, sameCard, sevensEngine as engine, shuffle, type SevensAction, type SevensState } from './engine';

const SAMPLES = 150;
/** 打出後讓別人有路可走的代價 */
const OPEN_COST = 6;
const BLOCK_WEIGHT = 0.8;

/** 自己手上要靠 card 接下去的牌 */
function beyond(hand: readonly SuitCard[], { suit, rank }: SuitCard): SuitCard[] {
  return hand.filter((c) => c.suit === suit && ((rank <= 7 && c.rank < rank) || (rank >= 7 && c.rank > rank)));
}

const points = (cards: readonly SuitCard[]): number => cards.reduce((sum, c) => sum + c.rank, 0);

/** 只看自己手牌的啟發式評分，越高越好 */
function heuristic(state: SevensState, seat: number, { kind, card }: SevensAction): number {
  const hand = state.hands[seat];
  if (kind === 'cover') return -(card.rank + BLOCK_WEIGHT * points(beyond(hand, card)));
  const holds = (rank: number): boolean => hand.some((c) => c.suit === card.suit && c.rank === rank);
  const exits = card.rank === 7 ? [6, 8] : card.rank === 1 || card.rank === 13 ? [] : [card.rank < 7 ? card.rank - 1 : card.rank + 1];
  const opened = exits.filter((rank) => !holds(rank)).length;
  // 封門會讓自己該花色的剩牌全部作廢
  const dead = state.seal && (card.rank === 1 || card.rank === 13) ? points(hand.filter((c) => c.suit === card.suit && !sameCard(c, card))) : 0;
  return points(beyond(hand, card)) - OPEN_COST * opened - dead;
}

function greedy(state: SevensState, seat: number, actions: readonly SevensAction[]): SevensAction {
  let best = actions[0];
  let top = -Infinity;
  for (const action of actions) {
    const score = heuristic(state, seat, action);
    if (score > top) {
      top = score;
      best = action;
    }
  }
  return best;
}

/** 依公開資訊隨機分配看不到的牌（不偷看他家手牌與蓋牌） */
function determinize(state: SevensState, seat: number, random: () => number): SevensState {
  const known = [...state.hands[seat], ...state.covered[seat]];
  const unseen = shuffle(
    fullDeck().filter((card) => {
      const lane = state.lanes[card.suit];
      if (lane && card.rank >= lane.low && card.rank <= lane.high) return false;
      return !known.some((c) => sameCard(c, card));
    }),
    random,
  );
  let used = 0;
  const deal = (own: SuitCard[][]): SuitCard[][] =>
    own.map((cards, s) => (s === seat ? cards : unseen.slice(used, (used += cards.length))));
  return { ...state, hands: deal(state.hands), covered: deal(state.covered) };
}

function rollout(state: SevensState, seat: number): number {
  let current = state;
  while (!engine.isFinished(current)) {
    const mover = current.toMove;
    current = engine.applyAction(current, mover, greedy(current, mover, engine.legalActions(current, mover)));
  }
  return engine.result(current).unitScores[seat];
}

function search(state: SevensState, seat: number, actions: readonly SevensAction[], random: () => number): SevensAction {
  const totals = actions.map((action) => heuristic(state, seat, action) * 1e-3);
  for (let n = 0; n < SAMPLES; n++) {
    const world = determinize(state, seat, random);
    actions.forEach((action, i) => {
      totals[i] += rollout(engine.applyAction(world, seat, action), seat);
    });
  }
  return actions[totals.indexOf(Math.max(...totals))];
}

export function createSevensAI(random: () => number = Math.random): AIStrategy<SevensState, SevensAction> {
  return {
    chooseAction(state: SevensState, seat: number, difficulty: Difficulty): SevensAction {
      const actions = engine.legalActions(state, seat);
      if (actions.length === 1) return actions[0];
      if (difficulty === 'easy') return actions[Math.floor(random() * actions.length)];
      if (difficulty === 'normal') return greedy(state, seat, actions);
      return search(state, seat, actions, random);
    },
  };
}
