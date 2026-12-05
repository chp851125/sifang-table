import type { AIStrategy } from '../../core/engine';
import type { Difficulty } from '../../core/types';
import { EMPTY, inCheck, moveFrom, moveTo, PAWN, pseudoMoves, RED, xiangqiEngine as engine, type Side, type XiangqiState } from './engine';
import { CELLS, FILES } from './rules';

const WIN = 1e6;
/** 依兵種索引：空、將、士、象、馬、車、炮、兵 */
const VALUE = [0, 0, 200, 200, 400, 900, 450, 100];
const NORMAL_DEPTH = 2;
const HARD_DEPTH = 8;
const HARD_TIME_MS = 1500;
const QUIESCE_DEPTH = 6;

/** 位置分：兵過河與推進、馬炮車的活躍度 */
function placement(type: number, x: number, advance: number): number {
  const center = 4 - Math.abs(x - 4);
  switch (type) {
    case PAWN:
      // advance 9 = 敵方底線，老兵價值降低
      if (advance < 5) return (advance - 3) * 10;
      return advance === 9 ? 40 : 80 + (advance - 5) * 20 + center * 8;
    case 4:
      return center * 8 + Math.min(advance, 7) * 6 - (advance === 0 ? 20 : 0);
    case 5:
      return center * 3 + advance * 4;
    case 6:
      return center * 4 + (advance === 2 ? 10 : 0);
    case 2:
    case 3:
      return x === 4 ? 10 : 0;
    case 1:
      return -advance * 15;
    default:
      return 0;
  }
}

/** 以 side 的角度評分 */
export function evaluate(board: readonly number[], side: Side): number {
  let score = 0;
  for (let i = 0; i < CELLS; i++) {
    const piece = board[i];
    if (piece === EMPTY) continue;
    const type = Math.abs(piece);
    const y = Math.floor(i / FILES);
    const value = VALUE[type] + placement(type, i % FILES, piece * RED > 0 ? 9 - y : y);
    score += piece > 0 ? value : -value;
  }
  return score * side;
}

/** 吃大子、用小子吃的走法先搜 */
function ordered(board: readonly number[], moves: number[], first?: number): number[] {
  const rank = (move: number): number => {
    if (move === first) return 1e9;
    const victim = Math.abs(board[moveTo(move)]);
    if (victim === EMPTY) return 0;
    return 10000 + (victim === 1 ? WIN : VALUE[victim]) * 10 - VALUE[Math.abs(board[moveFrom(move)])];
  };
  return moves
    .map((move) => ({ move, rank: rank(move) }))
    .sort((a, b) => b.rank - a.rank)
    .map((m) => m.move);
}

class Timeout extends Error {}

interface Search {
  board: number[];
  deadline: number;
  nodes: number;
}

/** 走一步、評分、復原；自陷將軍時回傳 null */
function tryMove(search: Search, move: number, side: Side, score: () => number): number | null {
  const { board } = search;
  const from = moveFrom(move);
  const to = moveTo(move);
  const captured = board[to];
  board[to] = board[from];
  board[from] = EMPTY;
  try {
    return inCheck(board, side) ? null : score();
  } finally {
    board[from] = board[to];
    board[to] = captured;
  }
}

/** 只延伸吃子，避免在換子中途評分 */
function quiesce(search: Search, side: Side, alpha: number, beta: number, depth: number): number {
  const stand = evaluate(search.board, side);
  if (depth === 0 || stand >= beta) return stand;
  if (stand > alpha) alpha = stand;
  const captures = pseudoMoves(search.board, side).filter((m) => search.board[moveTo(m)] !== EMPTY);
  for (const move of ordered(search.board, captures)) {
    const score = tryMove(search, move, side, () => -quiesce(search, -side as Side, -beta, -alpha, depth - 1));
    if (score === null) continue;
    if (score >= beta) return score;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(search: Search, side: Side, depth: number, alpha: number, beta: number): number {
  if ((++search.nodes & 255) === 0 && Date.now() > search.deadline) throw new Timeout();
  if (depth === 0) return quiesce(search, side, alpha, beta, QUIESCE_DEPTH);
  let moved = false;
  for (const move of ordered(search.board, pseudoMoves(search.board, side))) {
    const score = tryMove(search, move, side, () => -negamax(search, -side as Side, depth - 1, -beta, -alpha));
    if (score === null) continue;
    moved = true;
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  // 無子可走即負（將死與困斃相同），越快取勝越好
  return moved ? alpha : -WIN - depth;
}

export function createXiangqiAI(random: () => number = Math.random, timeLimit = HARD_TIME_MS): AIStrategy<XiangqiState, number> {
  const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)];

  /** 逐層加深；超時則沿用上一層的結果 */
  function searchBest(state: XiangqiState, seat: number, maxDepth: number, budget: number, noise: number): number {
    const side = state.toMove;
    const roots = ordered(state.board, engine.legalActions(state, seat)).map((move) => ({ move, after: engine.applyAction(state, seat, move) }));
    const search: Search = { board: [...state.board], deadline: Infinity, nodes: 0 };
    let best = roots[0].move;
    const deadline = Date.now() + budget;
    for (let depth = 1; depth <= maxDepth; depth++) {
      let top = -Infinity;
      let found = best;
      try {
        for (const { move, after } of [...roots].sort((a, b) => Number(b.move === best) - Number(a.move === best))) {
          let score: number;
          if (after.winner !== null) {
            // 含重複局面與長將的判定
            score = after.winner === 0 ? 0 : after.winner * side * (WIN + maxDepth);
          } else {
            const jitter = noise > 0 ? random() * noise : 0;
            const alpha = noise > 0 ? -Infinity : top;
            score = tryMove(search, move, side, () => -negamax(search, -side as Side, depth - 1, -Infinity, -alpha))! + jitter;
          }
          if (score > top) {
            top = score;
            found = move;
          }
        }
      } catch (error) {
        if (!(error instanceof Timeout)) throw error;
        break;
      }
      best = found;
      if (top >= WIN || Date.now() > deadline) break;
      // 第一層一定搜完，之後才受時間限制
      search.deadline = deadline;
    }
    return best;
  }

  return {
    chooseAction(state: XiangqiState, seat: number, difficulty: Difficulty): number {
      if (difficulty === 'normal') return searchBest(state, seat, NORMAL_DEPTH, Infinity, 20);
      if (difficulty === 'hard') return searchBest(state, seat, HARD_DEPTH, timeLimit, 0);
      // 新手傾向：多半隨機走，有時貪吃最大的子
      const moves = engine.legalActions(state, seat);
      const captures = moves.filter((m) => state.board[moveTo(m)] !== EMPTY);
      if (captures.length > 0 && random() < 0.6) return ordered(state.board, captures)[0];
      return pick(moves);
    },
  };
}
