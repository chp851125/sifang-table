import type { AIStrategy } from '../../core/engine';
import type { Difficulty } from '../../core/types';
import { EMPTY, isLegal, other, winningLine, type GomokuState, type Stone } from './engine';
import { BOARD_SIZE } from './rules';

const CELLS = BOARD_SIZE * BOARD_SIZE;
const WIN = 1e9;
const SEARCH_DEPTH = 4;
const SEARCH_WIDTH = 10;
/** 依窗內同色子數給分：落子點評估、輪走方、非輪走方 */
const POINT_SCORE = [1, 12, 120, 1500, 100000];
const MOVER_SCORE = [0, 1, 12, 200, 20000];
const WAITER_SCORE = [0, 1, 10, 100, 3000];

/** 棋盤上所有可能連五的五格窗 */
const WINDOWS: number[][] = [];
const WINDOWS_AT: number[][][] = Array.from({ length: CELLS }, () => []);
for (let y = 0; y < BOARD_SIZE; y++) {
  for (let x = 0; x < BOARD_SIZE; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const endX = x + dx * 4;
      const endY = y + dy * 4;
      if (endX >= BOARD_SIZE || endY < 0 || endY >= BOARD_SIZE) continue;
      const cells = [0, 1, 2, 3, 4].map((d) => (y + dy * d) * BOARD_SIZE + x + dx * d);
      WINDOWS.push(cells);
      for (const cell of cells) WINDOWS_AT[cell].push(cells);
    }
  }
}

function count(board: number[], cells: number[], color: Stone): [own: number, opp: number] {
  let own = 0;
  let opp = 0;
  for (const i of cells) {
    if (board[i] === color) own++;
    else if (board[i] !== EMPTY) opp++;
  }
  return [own, opp];
}

function pointScore(board: number[], index: number, color: Stone, defense: number): number {
  let score = 0;
  for (const cells of WINDOWS_AT[index]) {
    const [own, opp] = count(board, cells, color);
    if (opp === 0) score += POINT_SCORE[own];
    if (own === 0) score += POINT_SCORE[opp] * defense;
  }
  return score;
}

/** 既有棋子兩格內的空點；空盤回傳天元 */
function nearby(board: number[]): number[] {
  const found = new Set<number>();
  board.forEach((stone, i) => {
    if (stone === EMPTY) return;
    const x = i % BOARD_SIZE;
    const y = Math.floor(i / BOARD_SIZE);
    for (let ny = Math.max(0, y - 2); ny <= Math.min(BOARD_SIZE - 1, y + 2); ny++) {
      for (let nx = Math.max(0, x - 2); nx <= Math.min(BOARD_SIZE - 1, x + 2); nx++) {
        if (board[ny * BOARD_SIZE + nx] === EMPTY) found.add(ny * BOARD_SIZE + nx);
      }
    }
  });
  if (found.size > 0) return [...found];
  const center = Math.floor(CELLS / 2);
  return board[center] === EMPTY ? [center] : [];
}

function ranked(board: number[], color: Stone, forbidden: boolean, defense: number): { index: number; score: number }[] {
  let pool = nearby(board).filter((i) => isLegal(board, i, color, forbidden));
  if (pool.length === 0) pool = board.flatMap((_, i) => (isLegal(board, i, color, forbidden) ? [i] : []));
  return pool.map((index) => ({ index, score: pointScore(board, index, color, defense) })).sort((a, b) => b.score - a.score);
}

/** color 下一手即可連五的點 */
function winningMoves(board: number[], color: Stone, forbidden: boolean): number[] {
  const found = new Set<number>();
  for (const cells of WINDOWS) {
    const [own, opp] = count(board, cells, color);
    if (own !== 4 || opp !== 0) continue;
    const gap = cells.find((i) => board[i] === EMPTY)!;
    if (winningLine(board, gap, color, forbidden)) found.add(gap);
  }
  return [...found];
}

function evaluate(board: number[], mover: Stone): number {
  let score = 0;
  for (const cells of WINDOWS) {
    const [own, opp] = count(board, cells, mover);
    if (opp === 0) score += MOVER_SCORE[own];
    else if (own === 0) score -= WAITER_SCORE[opp];
  }
  return score;
}

/** 需要擋住對手時只考慮擋點，否則取評分最高的幾手 */
function searchMoves(board: number[], color: Stone, forbidden: boolean): number[] {
  const blocks = winningMoves(board, other(color), forbidden).filter((i) => isLegal(board, i, color, forbidden));
  if (blocks.length > 0) return blocks;
  return ranked(board, color, forbidden, 0.9).slice(0, SEARCH_WIDTH).map((m) => m.index);
}

function negamax(board: number[], color: Stone, forbidden: boolean, depth: number, alpha: number, beta: number): number {
  if (winningMoves(board, color, forbidden).length > 0) return WIN + depth;
  if (depth === 0) return evaluate(board, color);
  const moves = searchMoves(board, color, forbidden);
  if (moves.length === 0) return 0;
  for (const index of moves) {
    board[index] = color;
    const score = -negamax(board, other(color), forbidden, depth - 1, -beta, -alpha);
    board[index] = EMPTY;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
}

function searchBest(board: number[], color: Stone, forbidden: boolean): number {
  const moves = searchMoves(board, color, forbidden);
  let best = moves[0];
  let alpha = -Infinity;
  for (const index of moves) {
    board[index] = color;
    const score = -negamax(board, other(color), forbidden, SEARCH_DEPTH - 1, -Infinity, -alpha);
    board[index] = EMPTY;
    if (score > alpha) {
      alpha = score;
      best = index;
    }
  }
  return best;
}

export function createGomokuAI(random: () => number = Math.random): AIStrategy<GomokuState, number> {
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];
  return {
    chooseAction(state: GomokuState, _seat: number, difficulty: Difficulty): number {
      const board = [...state.board];
      const { toMove: color, forbidden } = state;
      const wins = winningMoves(board, color, forbidden);
      if (wins.length > 0) return wins[0];

      if (difficulty === 'easy') {
        // 偶爾漏看對手的四，且在前幾名中隨機挑
        const blocks = winningMoves(board, other(color), forbidden).filter((i) => isLegal(board, i, color, forbidden));
        if (blocks.length > 0 && random() < 0.7) return blocks[0];
        return pick(ranked(board, color, forbidden, 0.4).slice(0, 6)).index;
      }
      if (difficulty === 'normal') {
        const blocks = winningMoves(board, other(color), forbidden).filter((i) => isLegal(board, i, color, forbidden));
        if (blocks.length > 0) return blocks[0];
        const moves = ranked(board, color, forbidden, 0.8);
        return pick(moves.filter((m) => m.score === moves[0].score)).index;
      }
      return searchBest(board, color, forbidden);
    },
  };
}
