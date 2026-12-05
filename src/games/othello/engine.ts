import type { BoardGameEngine } from '../../core/engine';
import type { GameConfig } from '../../core/types';
import { BOARD_SIZE } from './rules';

export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export type Disc = typeof BLACK | typeof WHITE;

export interface OthelloState {
  board: number[];
  toMove: Disc;
  blackSeat: number;
  /** null = 進行中；0 = 和局 */
  winner: Disc | 0 | null;
  lastMove: number | null;
  /** 上一手之後因無處可下而被跳過的一方 */
  passed: Disc | null;
}

const CELLS = BOARD_SIZE * BOARD_SIZE;

/** 每格往八個方向延伸的格子序列（短於 2 格的方向不可能翻子） */
const RAYS: number[][][] = Array.from({ length: CELLS }, (_, index) => {
  const rays: number[][] = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    const ray: number[] = [];
    let x = (index % BOARD_SIZE) + dx;
    let y = Math.floor(index / BOARD_SIZE) + dy;
    while (x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE) {
      ray.push(y * BOARD_SIZE + x);
      x += dx;
      y += dy;
    }
    if (ray.length >= 2) rays.push(ray);
  }
  return rays;
});

export const other = (disc: Disc): Disc => (disc === BLACK ? WHITE : BLACK);

/** 在 index 落子會翻轉的棋子；空陣列代表不合法 */
export function flips(board: readonly number[], index: number, color: Disc): number[] {
  const found: number[] = [];
  if (board[index] !== EMPTY) return found;
  const opponent = other(color);
  for (const ray of RAYS[index]) {
    let n = 0;
    while (n < ray.length && board[ray[n]] === opponent) n++;
    if (n > 0 && n < ray.length && board[ray[n]] === color) found.push(...ray.slice(0, n));
  }
  return found;
}

export function validMoves(board: readonly number[], color: Disc): number[] {
  const moves: number[] = [];
  for (let i = 0; i < CELLS; i++) if (flips(board, i, color).length > 0) moves.push(i);
  return moves;
}

export function countDiscs(board: readonly number[], color: number): number {
  return board.reduce((n, disc) => (disc === color ? n + 1 : n), 0);
}

export function seatColor(state: OthelloState, seat: number): Disc {
  return seat === state.blackSeat ? BLACK : WHITE;
}

export const othelloEngine: BoardGameEngine<OthelloState, number> = {
  createInitialState(config: GameConfig): OthelloState {
    const board = new Array<number>(CELLS).fill(EMPTY);
    const mid = BOARD_SIZE / 2;
    const at = (x: number, y: number): number => y * BOARD_SIZE + x;
    board[at(mid - 1, mid - 1)] = board[at(mid, mid)] = WHITE;
    board[at(mid, mid - 1)] = board[at(mid - 1, mid)] = BLACK;
    return {
      board,
      toMove: BLACK,
      blackSeat: config.rules.playerColor === 'white' ? 1 : 0,
      winner: null,
      lastMove: null,
      passed: null,
    };
  },
  currentSeat: (state) => (state.toMove === BLACK ? state.blackSeat : 1 - state.blackSeat),
  legalActions(state, seat) {
    if (state.winner !== null || seat !== this.currentSeat(state)) return [];
    return validMoves(state.board, state.toMove);
  },
  applyAction(state, seat, index) {
    const turned = state.winner === null && seat === this.currentSeat(state) ? flips(state.board, index, state.toMove) : [];
    if (turned.length === 0) throw new Error(`不合法的落子：${index}`);
    const board = [...state.board];
    for (const i of [index, ...turned]) board[i] = state.toMove;
    const opponent = other(state.toMove);
    const next: OthelloState = { ...state, board, toMove: opponent, lastMove: index, passed: null };
    if (validMoves(board, opponent).length > 0) return next;
    if (validMoves(board, state.toMove).length > 0) return { ...next, toMove: state.toMove, passed: opponent };
    // 雙方皆無處可下：子多者勝
    const diff = countDiscs(board, BLACK) - countDiscs(board, WHITE);
    return { ...next, winner: diff > 0 ? BLACK : diff < 0 ? WHITE : 0 };
  },
  isFinished: (state) => state.winner !== null,
  result(state) {
    if (!state.winner) return { unitScores: [0, 0] };
    const score = seatColor(state, 0) === state.winner ? 1 : -1;
    return { unitScores: [score, -score] };
  },
};
