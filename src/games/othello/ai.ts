import type { AIStrategy } from '../../core/engine';
import type { Difficulty } from '../../core/types';
import { countDiscs, EMPTY, flips, other, validMoves, type Disc, type OthelloState } from './engine';

const WIN = 1e6;
const SEARCH_DEPTH = 5;
/** 剩餘空格不超過此數時改為完整搜到終局 */
const ENDGAME_EMPTIES = 10;
const MOBILITY = 8;

// prettier-ignore
const WEIGHTS = [
  100, -20, 10,  5,  5, 10, -20, 100,
  -20, -40, -2, -2, -2, -2, -40, -20,
   10,  -2,  5,  1,  1,  5,  -2,  10,
    5,  -2,  1,  1,  1,  1,  -2,   5,
    5,  -2,  1,  1,  1,  1,  -2,   5,
   10,  -2,  5,  1,  1,  5,  -2,  10,
  -20, -40, -2, -2, -2, -2, -40, -20,
  100, -20, 10,  5,  5, 10, -20, 100,
];

/** 角與其相鄰三格：角一旦有子，相鄰格就不再危險 */
const CORNERS = [
  [0, 1, 8, 9],
  [7, 6, 15, 14],
  [56, 57, 48, 49],
  [63, 62, 55, 54],
];

function positional(board: number[], color: Disc): number {
  let score = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] !== EMPTY) score += board[i] === color ? WEIGHTS[i] : -WEIGHTS[i];
  }
  for (const [corner, ...near] of CORNERS) {
    if (board[corner] === EMPTY) continue;
    for (const i of near) {
      if (board[i] !== EMPTY) score -= board[i] === color ? WEIGHTS[i] : -WEIGHTS[i];
    }
  }
  return score;
}

function evaluate(board: number[], color: Disc): number {
  return positional(board, color) + MOBILITY * (validMoves(board, color).length - validMoves(board, other(color)).length);
}

function play(board: number[], index: number, color: Disc): number[] {
  const next = [...board];
  for (const i of [index, ...flips(board, index, color)]) next[i] = color;
  return next;
}

/** 位置好的先搜，提高剪枝效率 */
const ordered = (moves: number[]): number[] => moves.sort((a, b) => WEIGHTS[b] - WEIGHTS[a]);

/** depth = Infinity 時搜到終局，只看子數差 */
function negamax(board: number[], color: Disc, depth: number, alpha: number, beta: number, passed = false): number {
  if (depth === 0) return evaluate(board, color);
  const moves = ordered(validMoves(board, color));
  if (moves.length === 0) {
    if (!passed) return -negamax(board, other(color), depth, -beta, -alpha, true);
    const diff = countDiscs(board, color) - countDiscs(board, other(color));
    return diff === 0 ? 0 : Math.sign(diff) * WIN + diff;
  }
  for (const index of moves) {
    const score = -negamax(play(board, index, color), other(color), depth - 1, -beta, -alpha);
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
}

function searchBest(board: number[], color: Disc): number {
  const moves = ordered(validMoves(board, color));
  const depth = countDiscs(board, EMPTY) <= ENDGAME_EMPTIES ? Infinity : SEARCH_DEPTH;
  let best = moves[0];
  let alpha = -Infinity;
  for (const index of moves) {
    const score = -negamax(play(board, index, color), other(color), depth - 1, -Infinity, -alpha);
    if (score > alpha) {
      alpha = score;
      best = index;
    }
  }
  return best;
}

export function createOthelloAI(random: () => number = Math.random): AIStrategy<OthelloState, number> {
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  const best = (moves: number[], score: (index: number) => number): number => {
    const scored = moves.map((index) => ({ index, score: score(index) }));
    const top = Math.max(...scored.map((m) => m.score));
    return pick(scored.filter((m) => m.score === top)).index;
  };
  return {
    chooseAction(state: OthelloState, _seat: number, difficulty: Difficulty): number {
      const { board, toMove: color } = state;
      const moves = validMoves(board, color);
      if (difficulty === 'easy') {
        // 新手傾向：一半隨機，一半貪吃最多子
        return random() < 0.5 ? pick(moves) : best(moves, (i) => flips(board, i, color).length);
      }
      if (difficulty === 'normal') {
        return best(moves, (i) => positional(play(board, i, color), color));
      }
      return searchBest(board, color);
    },
  };
}
