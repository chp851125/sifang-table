import type { BoardGameEngine } from '../../core/engine';
import type { GameConfig } from '../../core/types';
import { BOARD_SIZE } from './rules';

export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;
export type Stone = typeof BLACK | typeof WHITE;

export interface GomokuState {
  board: number[];
  toMove: Stone;
  blackSeat: number;
  forbidden: boolean;
  /** null = 進行中；0 = 和局 */
  winner: Stone | 0 | null;
  winLine: number[];
  lastMove: number | null;
}

const DIRECTIONS = [[1, 0], [0, 1], [1, 1], [1, -1]] as const;
type Direction = (typeof DIRECTIONS)[number];

export const other = (stone: Stone): Stone => (stone === BLACK ? WHITE : BLACK);

function step(index: number, [dx, dy]: Direction, distance: number): number {
  const x = (index % BOARD_SIZE) + dx * distance;
  const y = Math.floor(index / BOARD_SIZE) + dy * distance;
  return x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE ? y * BOARD_SIZE + x : -1;
}

/** 通過 index 的同色連線（index 視為 color，不論實際內容） */
function run(board: number[], index: number, color: Stone, dir: Direction): number[] {
  const line = [index];
  for (const sign of [1, -1]) {
    for (let d = 1; ; d++) {
      const next = step(index, dir, d * sign);
      if (next < 0 || board[next] !== color) break;
      if (sign > 0) line.push(next);
      else line.unshift(next);
    }
  }
  return line;
}

/** 在 index 落子後的勝利連線；禁手規則下黑棋僅恰好五連算勝 */
export function winningLine(board: number[], index: number, color: Stone, forbidden: boolean): number[] | null {
  const exact = forbidden && color === BLACK;
  for (const dir of DIRECTIONS) {
    const line = run(board, index, color, dir);
    if (exact ? line.length === 5 : line.length >= 5) return line;
  }
  return null;
}

/** 黑棋在 dir 方向、包含 index 的「四」（以組成的四顆子區分） */
function fours(board: number[], index: number, dir: Direction): Set<string> {
  const found = new Set<string>();
  for (let d = -4; d <= 4; d++) {
    const gap = step(index, dir, d);
    if (gap < 0 || board[gap] !== EMPTY) continue;
    board[gap] = BLACK;
    const line = run(board, gap, BLACK, dir);
    board[gap] = EMPTY;
    if (line.length === 5 && line.includes(index)) found.add(line.filter((i) => i !== gap).join());
  }
  return found;
}

/** 是否為活三：補一手（且該手非禁手）可成活四 */
function isOpenThree(board: number[], index: number, dir: Direction): boolean {
  for (let d = -4; d <= 4; d++) {
    const gap = step(index, dir, d);
    if (gap < 0 || board[gap] !== EMPTY) continue;
    board[gap] = BLACK;
    const line = run(board, gap, BLACK, dir);
    const openFour =
      line.length === 4 &&
      line.includes(index) &&
      [step(line[0], dir, -1), step(line[3], dir, 1)].every(
        (end) => end >= 0 && board[end] === EMPTY && run(board, end, BLACK, dir).length === 5,
      );
    board[gap] = EMPTY;
    if (openFour && !isForbidden(board, gap)) return true;
  }
  return false;
}

/** 黑棋禁手判定（index 必須為空點）；恰好五連優先於禁手 */
export function isForbidden(board: number[], index: number): boolean {
  if (winningLine(board, index, BLACK, true)) return false;
  if (DIRECTIONS.some((dir) => run(board, index, BLACK, dir).length > 5)) return true;
  board[index] = BLACK;
  let fourCount = 0;
  let threeCount = 0;
  for (const dir of DIRECTIONS) {
    const count = fours(board, index, dir).size;
    fourCount += count;
    if (count === 0 && isOpenThree(board, index, dir)) threeCount++;
  }
  board[index] = EMPTY;
  return fourCount >= 2 || threeCount >= 2;
}

export function isLegal(board: number[], index: number, color: Stone, forbidden: boolean): boolean {
  if (board[index] !== EMPTY) return false;
  return !(forbidden && color === BLACK && isForbidden([...board], index));
}

export function seatColor(state: GomokuState, seat: number): Stone {
  return seat === state.blackSeat ? BLACK : WHITE;
}

export const gomokuEngine: BoardGameEngine<GomokuState, number> = {
  createInitialState(config: GameConfig): GomokuState {
    return {
      board: new Array<number>(BOARD_SIZE * BOARD_SIZE).fill(EMPTY),
      toMove: BLACK,
      blackSeat: config.rules.playerColor === 'white' ? 1 : 0,
      forbidden: config.rules.forbidden === true,
      winner: null,
      winLine: [],
      lastMove: null,
    };
  },
  currentSeat: (state) => (state.toMove === BLACK ? state.blackSeat : 1 - state.blackSeat),
  legalActions(state, seat) {
    if (state.winner !== null || seat !== this.currentSeat(state)) return [];
    return state.board.flatMap((_, i) => (isLegal(state.board, i, state.toMove, state.forbidden) ? [i] : []));
  },
  applyAction(state, seat, index) {
    if (state.winner !== null || seat !== this.currentSeat(state) || !isLegal(state.board, index, state.toMove, state.forbidden)) {
      throw new Error(`不合法的落子：${index}`);
    }
    const board = [...state.board];
    board[index] = state.toMove;
    const line = winningLine(board, index, state.toMove, state.forbidden);
    const next: GomokuState = {
      ...state,
      board,
      toMove: other(state.toMove),
      winner: line ? state.toMove : null,
      winLine: line ?? [],
      lastMove: index,
    };
    // 下一手無處可下（棋盤已滿，或黑棋只剩禁手點）即和局
    if (!line && !board.some((_, i) => isLegal(board, i, next.toMove, next.forbidden))) next.winner = 0;
    return next;
  },
  isFinished: (state) => state.winner !== null,
  result(state) {
    if (!state.winner) return { unitScores: [0, 0] };
    const score = seatColor(state, 0) === state.winner ? 1 : -1;
    return { unitScores: [score, -score] };
  },
};
