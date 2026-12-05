import type { BoardGameEngine } from '../../core/engine';
import type { GameConfig } from '../../core/types';
import { CELLS, FILES, QUIET_LIMIT, RANKS, REPEAT_LIMIT } from './rules';

export const EMPTY = 0;
/** 棋子 = 兵種 × 顏色（紅正、黑負） */
export const KING = 1;
export const ADVISOR = 2;
export const ELEPHANT = 3;
export const HORSE = 4;
export const ROOK = 5;
export const CANNON = 6;
export const PAWN = 7;
export const RED = 1;
export const BLACK = -1;
export type Side = typeof RED | typeof BLACK;
export type EndReason = 'checkmate' | 'stalemate' | 'perpetual' | 'repetition' | 'quiet' | 'material';

export interface XiangqiState {
  /** 列 0 在上（黑方底線） */
  board: number[];
  toMove: Side;
  redSeat: number;
  perpetualCheck: boolean;
  /** null = 進行中；0 = 和局 */
  winner: Side | 0 | null;
  reason: EndReason | null;
  /** 走法 = from × 90 + to */
  lastMove: number | null;
  check: boolean;
  /** 最後一次吃子後的局面紀錄；check = 走到此局面的那一手是否將軍 */
  history: { key: string; check: boolean }[];
}

export const encodeMove = (from: number, to: number): number => from * CELLS + to;
export const moveFrom = (move: number): number => Math.floor(move / CELLS);
export const moveTo = (move: number): number => move % CELLS;
export const sideOf = (piece: number): Side | 0 => Math.sign(piece) as Side | 0;

const ORTHOGONAL = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
/** [dx, dy, 馬腳 dx, 馬腳 dy] */
const HORSE_STEPS = [
  [1, 2, 0, 1], [-1, 2, 0, 1], [1, -2, 0, -1], [-1, -2, 0, -1],
  [2, 1, 1, 0], [2, -1, 1, 0], [-2, 1, -1, 0], [-2, -1, -1, 0],
];

const onBoard = (x: number, y: number): boolean => x >= 0 && x < FILES && y >= 0 && y < RANKS;
const inPalace = (x: number, y: number, side: Side): boolean => x >= 3 && x <= 5 && onBoard(x, y) && (side === RED ? y >= 7 : y <= 2);
const ownHalf = (y: number, side: Side): boolean => (side === RED ? y >= 5 : y <= 4);

/** 不考慮自己是否被將軍的走法 */
export function pseudoMoves(board: readonly number[], side: Side): number[] {
  const moves: number[] = [];
  for (let from = 0; from < CELLS; from++) {
    const piece = board[from];
    if (sideOf(piece) !== side) continue;
    const x = from % FILES;
    const y = Math.floor(from / FILES);
    const add = (tx: number, ty: number): void => {
      const to = ty * FILES + tx;
      if (sideOf(board[to]) !== side) moves.push(encodeMove(from, to));
    };
    switch (Math.abs(piece)) {
      case KING:
        for (const [dx, dy] of ORTHOGONAL) if (inPalace(x + dx, y + dy, side)) add(x + dx, y + dy);
        break;
      case ADVISOR:
        for (const [dx, dy] of DIAGONAL) if (inPalace(x + dx, y + dy, side)) add(x + dx, y + dy);
        break;
      case ELEPHANT:
        for (const [dx, dy] of DIAGONAL) {
          const tx = x + dx * 2;
          const ty = y + dy * 2;
          if (onBoard(tx, ty) && ownHalf(ty, side) && board[(y + dy) * FILES + x + dx] === EMPTY) add(tx, ty);
        }
        break;
      case HORSE:
        for (const [dx, dy, lx, ly] of HORSE_STEPS) {
          if (onBoard(x + dx, y + dy) && board[(y + ly) * FILES + x + lx] === EMPTY) add(x + dx, y + dy);
        }
        break;
      case ROOK:
      case CANNON: {
        const cannon = Math.abs(piece) === CANNON;
        for (const [dx, dy] of ORTHOGONAL) {
          let tx = x + dx;
          let ty = y + dy;
          while (onBoard(tx, ty) && board[ty * FILES + tx] === EMPTY) {
            add(tx, ty);
            tx += dx;
            ty += dy;
          }
          if (cannon) {
            // 越過炮架後的第一個棋子才可吃
            do {
              tx += dx;
              ty += dy;
            } while (onBoard(tx, ty) && board[ty * FILES + tx] === EMPTY);
          }
          if (onBoard(tx, ty)) add(tx, ty);
        }
        break;
      }
      case PAWN: {
        const forward = side === RED ? -1 : 1;
        if (onBoard(x, y + forward)) add(x, y + forward);
        if (!ownHalf(y, side)) {
          if (x > 0) add(x - 1, y);
          if (x < FILES - 1) add(x + 1, y);
        }
        break;
      }
    }
  }
  return moves;
}

/** side 的將帥是否受攻擊（含將帥照面） */
export function inCheck(board: readonly number[], side: Side): boolean {
  const king = board.indexOf(KING * side);
  if (king < 0) return true;
  const x = king % FILES;
  const y = Math.floor(king / FILES);
  const enemy = -side;
  const at = (tx: number, ty: number): number => board[ty * FILES + tx];

  for (const [dx, dy] of ORTHOGONAL) {
    let screens = 0;
    for (let tx = x + dx, ty = y + dy; onBoard(tx, ty) && screens < 2; tx += dx, ty += dy) {
      const piece = at(tx, ty);
      if (piece === EMPTY) continue;
      if (screens === 0 && (piece === ROOK * enemy || (dx === 0 && piece === KING * enemy))) return true;
      if (screens === 1 && piece === CANNON * enemy) return true;
      screens++;
    }
  }
  for (const [dx, dy, lx, ly] of HORSE_STEPS) {
    // 反推：敵馬在 (x-dx, y-dy)，馬腳緊鄰該馬
    const hx = x - dx;
    const hy = y - dy;
    if (onBoard(hx, hy) && at(hx, hy) === HORSE * enemy && at(hx + lx, hy + ly) === EMPTY) return true;
  }
  const behind = y + (side === RED ? -1 : 1);
  if (onBoard(x, behind) && at(x, behind) === PAWN * enemy) return true;
  return (x > 0 && at(x - 1, y) === PAWN * enemy) || (x < FILES - 1 && at(x + 1, y) === PAWN * enemy);
}

export function isSafeMove(board: number[], move: number, side: Side): boolean {
  const from = moveFrom(move);
  const to = moveTo(move);
  const captured = board[to];
  board[to] = board[from];
  board[from] = EMPTY;
  const safe = !inCheck(board, side);
  board[from] = board[to];
  board[to] = captured;
  return safe;
}

export function legalMoves(board: readonly number[], side: Side): number[] {
  const work = [...board];
  return pseudoMoves(work, side).filter((move) => isSafeMove(work, move, side));
}

export const positionKey = (board: readonly number[], toMove: Side): string => `${toMove}:${board.join(',')}`;

const BACK_RANK = [ROOK, HORSE, ELEPHANT, ADVISOR, KING, ADVISOR, ELEPHANT, HORSE, ROOK];

function initialBoard(): number[] {
  const board = new Array<number>(CELLS).fill(EMPTY);
  for (const [side, back, cannons, pawns] of [[BLACK, 0, 2, 3], [RED, 9, 7, 6]]) {
    BACK_RANK.forEach((type, x) => (board[back * FILES + x] = type * side));
    for (const x of [1, 7]) board[cannons * FILES + x] = CANNON * side;
    for (const x of [0, 2, 4, 6, 8]) board[pawns * FILES + x] = PAWN * side;
  }
  return board;
}

export function seatSide(state: XiangqiState, seat: number): Side {
  return seat === state.redSeat ? RED : BLACK;
}

/** 重複局面：循環中僅一方每手都將軍則該方負，否則和局 */
function judgeRepetition(state: XiangqiState): { winner: Side | 0; reason: EndReason } | null {
  const { history } = state;
  const last = history.length - 1;
  const same = history.flatMap((entry, i) => (entry.key === history[last].key ? [i] : []));
  if (same.length < REPEAT_LIMIT) return null;
  const first = same[same.length - REPEAT_LIMIT];
  const allCheck = (parity: number): boolean => history.every((entry, i) => i <= first || (last - i) % 2 !== parity || entry.check);
  const mover = -state.toMove as Side;
  const moverChecks = allCheck(0);
  const otherChecks = allCheck(1);
  if (state.perpetualCheck && moverChecks !== otherChecks) {
    return { winner: moverChecks ? state.toMove : mover, reason: 'perpetual' };
  }
  return { winner: 0, reason: 'repetition' };
}

function judge(state: XiangqiState): { winner: Side | 0; reason: EndReason } | null {
  if (legalMoves(state.board, state.toMove).length === 0) {
    return { winner: -state.toMove as Side, reason: state.check ? 'checkmate' : 'stalemate' };
  }
  if (!state.board.some((piece) => Math.abs(piece) >= HORSE)) return { winner: 0, reason: 'material' };
  const repeated = judgeRepetition(state);
  if (repeated) return repeated;
  if (state.history.length > QUIET_LIMIT) return { winner: 0, reason: 'quiet' };
  return null;
}

export const xiangqiEngine: BoardGameEngine<XiangqiState, number> = {
  createInitialState(config: GameConfig): XiangqiState {
    const board = initialBoard();
    return {
      board,
      toMove: RED,
      redSeat: config.rules.playerColor === 'black' ? 1 : 0,
      perpetualCheck: config.rules.perpetualCheck !== false,
      winner: null,
      reason: null,
      lastMove: null,
      check: false,
      history: [{ key: positionKey(board, RED), check: false }],
    };
  },
  currentSeat: (state) => (state.toMove === RED ? state.redSeat : 1 - state.redSeat),
  legalActions(state, seat) {
    if (state.winner !== null || seat !== this.currentSeat(state)) return [];
    return legalMoves(state.board, state.toMove);
  },
  applyAction(state, seat, move) {
    if (!this.legalActions(state, seat).includes(move)) throw new Error(`不合法的走法：${move}`);
    const board = [...state.board];
    const captured = board[moveTo(move)];
    board[moveTo(move)] = board[moveFrom(move)];
    board[moveFrom(move)] = EMPTY;
    const toMove = -state.toMove as Side;
    const check = inCheck(board, toMove);
    const entry = { key: positionKey(board, toMove), check };
    const next: XiangqiState = {
      ...state,
      board,
      toMove,
      check,
      lastMove: move,
      history: captured === EMPTY ? [...state.history, entry] : [entry],
    };
    return { ...next, ...judge(next) };
  },
  isFinished: (state) => state.winner !== null,
  result(state) {
    if (!state.winner) return { unitScores: [0, 0] };
    const score = seatSide(state, 0) === state.winner ? 1 : -1;
    return { unitScores: [score, -score] };
  },
};
