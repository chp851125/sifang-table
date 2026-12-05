import type { SuitCard } from '../../core/cards';
import type { AIStrategy } from '../../core/engine';
import type { Difficulty } from '../../core/types';
import { fullDeck, shuffle } from '../sevens/engine';
import { applyUnchecked, big2Engine as engine, legalPlays, rankOrder, sameCard, sortHand, type Big2Action, type Big2State, type Combo } from './engine';

const SAMPLES = 40;
const CANDIDATES = 6;
/** 跟牌時最佳出法仍低於此分就 Pass */
const PASS_SCORE = -2;
/** 對手剩這麼少張時全力壓制 */
const DANGER = 3;
const TWO = 12;
const ACE = 11;

/** 手牌好壞：出完所需手數越少、控制牌越多越好 */
function handValue(hand: readonly SuitCard[]): number {
  const counts = Array<number>(13).fill(0);
  for (const c of hand) counts[rankOrder(c.rank)]++;
  let turns = 0;
  // 只在不太拆對子時組順子
  for (let start = 0; start <= 7; start++) {
    const run = counts.slice(start, start + 5);
    if (run.every((n) => n > 0) && run.filter((n) => n === 1).length >= 4) {
      for (let r = start; r < start + 5; r++) counts[r]--;
      turns++;
    }
  }
  let singles = 0;
  let pairs = 0;
  let triples = 0;
  let quads = 0;
  let weak = 0;
  counts.forEach((n, rank) => {
    if (n === 1) {
      singles++;
      weak += TWO - rank;
    } else if (n === 2) pairs++;
    else if (n === 3) triples++;
    else if (n === 4) quads++;
  });
  const houses = Math.min(triples, pairs);
  turns += houses + (pairs - houses) + 2 * (triples - houses) + quads + Math.max(0, singles - quads);
  const control = hand.reduce((sum, c) => sum + (rankOrder(c.rank) === TWO ? 5 : rankOrder(c.rank) === ACE ? 1.5 : 0), 0);
  return -10 * turns - 0.4 * weak + control + 12 * quads;
}

function scorer(state: Big2State, seat: number): (combo: Combo) => number {
  const hand = state.hands[seat];
  const before = handValue(hand);
  const danger = state.hands.some((other, s) => s !== seat && other.length <= DANGER);
  const nextLast = state.hands[(seat + 1) % state.hands.length].length === 1;
  return (combo) => {
    const rest = hand.filter((c) => !combo.cards.includes(c) && !combo.cards.some((p) => sameCard(p, c)));
    if (rest.length === 0) return Infinity;
    const top = rankOrder(combo.cards[combo.cards.length - 1].rank);
    let score = handValue(rest) - before + (danger ? 0.8 : -0.4) * top;
    if (!state.trick) score += 3 * combo.cards.length;
    // 下家只剩一張時避免放小單張
    if (nextLast && combo.type === 'single') score += 3 * top - 40;
    return score;
  };
}

function ranked(state: Big2State, seat: number): { action: Big2Action; score: number }[] {
  const score = scorer(state, seat);
  const list: { action: Big2Action; score: number }[] = legalPlays(state, seat).map((combo) => ({ action: { kind: 'play', cards: combo.cards }, score: score(combo) }));
  const danger = state.hands.some((other, s) => s !== seat && other.length <= DANGER);
  if (state.trick || list.length === 0) list.push({ action: { kind: 'pass' }, score: danger ? -1000 : PASS_SCORE });
  return list.sort((a, b) => b.score - a.score);
}

const greedy = (state: Big2State, seat: number): Big2Action => ranked(state, seat)[0].action;

/** 依公開資訊隨機分配看不到的牌（不偷看他家手牌） */
function determinize(state: Big2State, seat: number, random: () => number): Big2State {
  const known = [...state.hands[seat], ...state.gone];
  const unseen = shuffle(fullDeck().filter((card) => !known.some((c) => sameCard(c, card))), random);
  let used = 0;
  const hands = state.hands.map((hand, s) => (s === seat ? hand : sortHand(unseen.slice(used, (used += hand.length)))));
  return { ...state, hands };
}

function rollout(state: Big2State, seat: number): number {
  let current = state;
  while (!engine.isFinished(current)) current = applyUnchecked(current, current.toMove, greedy(current, current.toMove));
  return engine.result(current).unitScores[seat];
}

function search(state: Big2State, seat: number, random: () => number): Big2Action {
  const list = ranked(state, seat);
  if (list[0].score === Infinity) return list[0].action;
  const candidates = list.slice(0, CANDIDATES).map((c) => c.action);
  const pass = list.find((c) => c.action.kind === 'pass');
  if (pass && !candidates.includes(pass.action)) candidates.push(pass.action);
  // 同分時依啟發式排序
  const totals = candidates.map((_, i) => -i * 1e-3);
  for (let n = 0; n < SAMPLES; n++) {
    const world = determinize(state, seat, random);
    candidates.forEach((action, i) => {
      totals[i] += rollout(applyUnchecked(world, seat, action), seat);
    });
  }
  return candidates[totals.indexOf(Math.max(...totals))];
}

export function createBig2AI(random: () => number = Math.random): AIStrategy<Big2State, Big2Action> {
  return {
    chooseAction(state: Big2State, seat: number, difficulty: Difficulty): Big2Action {
      const actions = engine.legalActions(state, seat);
      if (actions.length === 1) return actions[0];
      if (difficulty === 'easy') {
        // 能出就隨便出
        const plays = actions.filter((a) => a.kind === 'play');
        return plays[Math.floor(random() * plays.length)];
      }
      if (difficulty === 'normal') return greedy(state, seat);
      return search(state, seat, random);
    },
  };
}
