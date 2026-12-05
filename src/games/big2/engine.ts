import type { Rank, Suit, SuitCard } from '../../core/cards';
import type { GameEngine } from '../../core/engine';
import type { GameConfig } from '../../core/types';
import { fullDeck, shuffle } from '../sevens/engine';
import { CARDS_PER_UNIT, DOUBLE_FROM, FULL_HAND_MULTIPLIER, HAND_SIZE, SEATS } from './rules';

/** 花色由小到大 */
const SUIT_ORDER: readonly Suit[] = ['club', 'diamond', 'heart', 'spade'];

/** 3 = 0 … A = 11、2 = 12 */
export const rankOrder = (rank: Rank): number => (rank + 10) % 13;
export const cardValue = ({ suit, rank }: SuitCard): number => rankOrder(rank) * 4 + SUIT_ORDER.indexOf(suit);
export const sortHand = (hand: SuitCard[]): SuitCard[] => hand.sort((a, b) => cardValue(a) - cardValue(b));
export const sameCard = (a: SuitCard, b: SuitCard): boolean => a.suit === b.suit && a.rank === b.rank;
const isOpener = (c: SuitCard): boolean => c.suit === 'club' && c.rank === 3;

export type ComboType = 'single' | 'pair' | 'straight' | 'fullhouse' | 'quads' | 'sflush';

export interface Combo {
  type: ComboType;
  cards: SuitCard[];
  /** 同牌型比大小用 */
  power: number;
}

/** 順子由小到大；最後一個點數是比花色的關鍵張 */
const STRAIGHTS: readonly (readonly Rank[])[] = [
  [1, 2, 3, 4, 5],
  [3, 4, 5, 6, 7], [4, 5, 6, 7, 8], [5, 6, 7, 8, 9], [6, 7, 8, 9, 10],
  [7, 8, 9, 10, 11], [8, 9, 10, 11, 12], [9, 10, 11, 12, 13], [10, 11, 12, 13, 1],
  [3, 4, 5, 6, 2],
];
/** 2-3-4-5-6 以 2 比花色 */
const keyRank = (index: number): Rank => (index === STRAIGHTS.length - 1 ? 2 : STRAIGHTS[index][4]);
const straightRanks = (index: number): readonly Rank[] => (index === STRAIGHTS.length - 1 ? [2, 3, 4, 5, 6] : STRAIGHTS[index]);

const suitOrder = (card: SuitCard): number => SUIT_ORDER.indexOf(card.suit);

export function classify(cards: readonly SuitCard[]): Combo | null {
  const sorted = sortHand([...cards]);
  const make = (type: ComboType, power: number): Combo => ({ type, cards: sorted, power });
  const counts = new Map<Rank, number>();
  for (const c of sorted) counts.set(c.rank, (counts.get(c.rank) ?? 0) + 1);
  if (sorted.length === 1) return make('single', cardValue(sorted[0]));
  if (sorted.length === 2) return counts.size === 1 ? make('pair', cardValue(sorted[1])) : null;
  if (sorted.length !== 5) return null;
  if (counts.size === 2) {
    const [rank, count] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return make(count === 4 ? 'quads' : 'fullhouse', rankOrder(rank));
  }
  if (counts.size !== 5) return null;
  const index = STRAIGHTS.findIndex((_, i) => straightRanks(i).every((r) => counts.has(r)));
  if (index < 0) return null;
  const flush = sorted.every((c) => c.suit === sorted[0].suit);
  const key = sorted.find((c) => c.rank === keyRank(index))!;
  return make(flush ? 'sflush' : 'straight', index * 4 + suitOrder(key));
}

export function beats(a: Combo, b: Combo, bomb: boolean): boolean {
  if (a.type === b.type) return a.power > b.power;
  if (!bomb) return false;
  if (a.type === 'sflush') return true;
  return a.type === 'quads' && b.type !== 'sflush';
}

function subsets<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, i) => subsets(items.slice(i + 1), size - 1).map((rest) => [item, ...rest]));
}

/** 手牌可組出的所有牌型 */
export function combos(hand: readonly SuitCard[]): Combo[] {
  const byRank = new Map<Rank, SuitCard[]>();
  for (const c of hand) byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c]);
  const groups = [...byRank.values()];
  const found: Combo[] = [];
  const add = (cards: SuitCard[]): void => {
    found.push(classify(cards)!);
  };
  for (const c of hand) add([c]);
  for (const group of groups) subsets(group, 2).forEach(add);
  for (let i = 0; i < STRAIGHTS.length; i++) {
    let runs: SuitCard[][] = [[]];
    for (const rank of straightRanks(i)) runs = runs.flatMap((run) => (byRank.get(rank) ?? []).map((c) => [...run, c]));
    runs.forEach(add);
  }
  for (const group of groups) {
    if (group.length < 3) continue;
    for (const other of groups) {
      if (other === group) continue;
      for (const triple of subsets(group, 3)) for (const pair of subsets(other, 2)) add([...triple, ...pair]);
    }
    if (group.length === 4) for (const c of hand) if (c.rank !== group[0].rank) add([...group, c]);
  }
  return found;
}

export type Big2Action = { kind: 'play'; cards: SuitCard[] } | { kind: 'pass' };

export interface Big2Options {
  twoDouble: boolean;
  passLock: boolean;
  bomb: boolean;
  noTwoEnd: boolean;
}

export interface Big2State {
  hands: SuitCard[][];
  /** 已打出的牌 */
  gone: SuitCard[];
  toMove: number;
  /** 桌面上待壓的牌；null = 自由出牌 */
  trick: { seat: number; combo: Combo } | null;
  passed: boolean[];
  /** 各座位本輪最近一次的動作 */
  last: (Big2Action | null)[];
  options: Big2Options;
}

/** 最後一手不能是 2；若所有人手上只剩 2 則解除，避免僵局 */
function endsWithTwo(state: Big2State, seat: number, cards: readonly SuitCard[]): boolean {
  return state.options.noTwoEnd
    && cards.length === state.hands[seat].length
    && cards.some((c) => c.rank === 2)
    && state.hands.some((hand) => hand.some((c) => c.rank !== 2));
}

/** combo 的牌須已在手上 */
function allowed(state: Big2State, seat: number, combo: Combo): boolean {
  if (state.gone.length === 0 && !combo.cards.some(isOpener)) return false;
  if (state.trick && !beats(combo, state.trick.combo, state.options.bomb)) return false;
  return !endsWithTwo(state, seat, combo.cards);
}

export function legalPlays(state: Big2State, seat: number): Combo[] {
  return combos(state.hands[seat]).filter((combo) => allowed(state, seat, combo));
}

function actionsFor(state: Big2State, seat: number): Big2Action[] {
  const plays: Big2Action[] = legalPlays(state, seat).map((combo) => ({ kind: 'play', cards: combo.cards }));
  // 領出時只有在無牌可合法打出（僅剩不可收尾的 2）時才能 Pass
  if (state.trick || plays.length === 0) plays.push({ kind: 'pass' });
  return plays;
}

export function isLegal(state: Big2State, seat: number, action: Big2Action): boolean {
  if (seat !== state.toMove || finished(state)) return false;
  if (action.kind === 'pass') return state.trick !== null || legalPlays(state, seat).length === 0;
  const hand = state.hands[seat];
  const held = action.cards.every((card, i) => hand.some((c) => sameCard(c, card)) && action.cards.findIndex((c) => sameCard(c, card)) === i);
  const combo = held ? classify(action.cards) : null;
  return combo !== null && allowed(state, seat, combo);
}

/** 換下一位；繞回出牌者代表其他人都不要，開新一輪 */
function passTurn(state: Big2State, from: number): Big2State {
  let next = (from + 1) % SEATS;
  if (!state.trick) return { ...state, toMove: next };
  while (next !== state.trick.seat && state.options.passLock && state.passed[next]) next = (next + 1) % SEATS;
  if (next !== state.trick.seat) return { ...state, toMove: next };
  return { ...state, toMove: next, trick: null, passed: state.passed.map(() => false) };
}

export function applyUnchecked(state: Big2State, seat: number, action: Big2Action): Big2State {
  // 新一輪開始時清掉上一輪的出牌區
  const last = state.last.map((a, s) => (s === seat ? action : state.trick ? a : null));
  if (action.kind === 'pass') {
    const passed = state.passed.map((p, s) => p || (s === seat && state.trick !== null));
    return passTurn({ ...state, passed, last }, seat);
  }
  const combo = classify(action.cards)!;
  const hands = state.hands.map((hand, s) => (s === seat ? hand.filter((c) => !combo.cards.some((p) => sameCard(p, c))) : hand));
  const passed = state.options.passLock ? state.passed : state.passed.map(() => false);
  const next = { ...state, hands, last, passed, gone: [...state.gone, ...combo.cards], trick: { seat, combo } };
  return hands[seat].length === 0 ? next : passTurn(next, seat);
}

const finished = (state: Big2State): boolean => state.hands.some((hand) => hand.length === 0);

/** 輸家要付的單位數 */
export function penalty(hand: readonly SuitCard[], twoDouble: boolean): number {
  const n = hand.length;
  const size = n === HAND_SIZE ? FULL_HAND_MULTIPLIER : n >= DOUBLE_FROM ? 2 : 1;
  const twos = twoDouble ? 2 ** hand.filter((c) => c.rank === 2).length : 1;
  return (n * size * twos) / CARDS_PER_UNIT;
}

function unitScores(state: Big2State): number[] {
  const scores = state.hands.map((hand) => -penalty(hand, state.options.twoDouble) || 0);
  const winner = state.hands.findIndex((hand) => hand.length === 0);
  scores[winner] = -scores.reduce((sum, s) => sum + s, 0);
  return scores;
}

export function createBig2Engine(random: () => number = Math.random): GameEngine<Big2State, Big2Action> {
  return {
    createInitialState(config: GameConfig): Big2State {
      const deck = shuffle(fullDeck(), random);
      const hands = Array.from({ length: SEATS }, (_, seat) => sortHand(deck.slice(seat * HAND_SIZE, (seat + 1) * HAND_SIZE)));
      const { twoDouble, passLock, bomb, noTwoEnd } = config.rules;
      return {
        hands,
        gone: [],
        toMove: hands.findIndex((hand) => hand.some(isOpener)),
        trick: null,
        passed: hands.map(() => false),
        last: hands.map(() => null),
        options: { twoDouble: twoDouble !== false, passLock: passLock !== false, bomb: bomb !== false, noTwoEnd: noTwoEnd === true },
      };
    },
    currentSeat: (state) => state.toMove,
    legalActions: (state, seat) => (seat === state.toMove && !finished(state) ? actionsFor(state, seat) : []),
    applyAction(state, seat, action) {
      if (!isLegal(state, seat, action)) throw new Error('不合法的動作');
      return applyUnchecked(state, seat, action);
    },
    isFinished: finished,
    result: (state) => ({ unitScores: finished(state) ? unitScores(state) : state.hands.map(() => 0) }),
  };
}

export const big2Engine = createBig2Engine();
