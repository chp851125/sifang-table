import { describe, expect, it } from 'vitest';
import type { Difficulty, GameConfig, RuleValue } from '../../core/types';
import { createXiangqiAI } from './ai';
import {
  ADVISOR, BLACK, CANNON, ELEPHANT, EMPTY, encodeMove, HORSE, inCheck, KING, legalMoves, moveFrom, moveTo,
  PAWN, positionKey, RED, ROOK, xiangqiEngine as engine, type Side, type XiangqiState,
} from './engine';
import { CELLS, FILES } from './rules';

const at = (x: number, y: number): number => y * FILES + x;

function config(rules: Record<string, RuleValue> = {}): GameConfig {
  return { gameId: 'xiangqi', difficulty: 'easy', mode: 'chips', bet: 100, hint: false, spectate: false, rules };
}

function position(pieces: [number, number][], toMove: Side = RED, rules: Record<string, RuleValue> = {}): XiangqiState {
  const board = new Array<number>(CELLS).fill(EMPTY);
  for (const [index, piece] of pieces) board[index] = piece;
  const state = engine.createInitialState(config(rules));
  return { ...state, board, toMove, history: [{ key: positionKey(board, toMove), check: false }] };
}

const targets = (state: XiangqiState, from: number): number[] =>
  legalMoves(state.board, state.toMove).filter((m) => moveFrom(m) === from).map(moveTo).sort((a, b) => a - b);

const KINGS: [number, number][] = [[at(3, 9), KING], [at(5, 0), -KING]];

function play(state: XiangqiState, moves: [number, number][]): XiangqiState {
  return moves.reduce((s, [from, to]) => engine.applyAction(s, engine.currentSeat(s), encodeMove(from, to)), state);
}

describe('中國象棋規則', () => {
  it('開局紅先，有 44 個合法步', () => {
    expect(engine.legalActions(engine.createInitialState(config()), 0)).toHaveLength(44);
  });

  it('玩家執黑時由電腦座位先下', () => {
    expect(engine.currentSeat(engine.createInitialState(config({ playerColor: 'black' })))).toBe(1);
  });

  it('走子不修改原狀態，不合法步丟出錯誤', () => {
    const start = engine.createInitialState(config());
    const next = engine.applyAction(start, 0, encodeMove(at(7, 7), at(4, 7)));
    expect(next.board[at(4, 7)]).toBe(CANNON);
    expect(start.board[at(7, 7)]).toBe(CANNON);
    expect(() => engine.applyAction(start, 0, encodeMove(at(0, 9), at(0, 5)))).toThrow();
  });

  it('蹩馬腳與塞象眼', () => {
    const state = position([...KINGS, [at(1, 9), HORSE], [at(1, 8), PAWN], [at(6, 9), ELEPHANT], [at(7, 8), PAWN]]);
    expect(targets(state, at(1, 9))).toEqual([at(3, 8)]);
    expect(targets(state, at(6, 9))).toEqual([at(4, 7)]);
  });

  it('象不過河、士與將不出九宮', () => {
    const state = position([...KINGS, [at(2, 5), ELEPHANT], [at(3, 7), ADVISOR]]);
    expect(targets(state, at(2, 5))).toEqual([at(0, 7), at(4, 7)]);
    expect(targets(state, at(3, 7))).toEqual([at(4, 8)]);
    expect(targets(state, at(3, 9))).toEqual([at(3, 8), at(4, 9)]);
  });

  it('炮隔一子吃子', () => {
    const state = position([...KINGS, [at(0, 9), CANNON], [at(0, 6), PAWN], [at(0, 2), -ROOK]]);
    expect(targets(state, at(0, 9))).toContain(at(0, 2));
    expect(targets(state, at(0, 9))).not.toContain(at(0, 6));
    expect(targets(state, at(0, 9))).not.toContain(at(0, 3));
  });

  it('兵過河後才能橫走', () => {
    const state = position([...KINGS, [at(0, 6), PAWN], [at(7, 4), PAWN]]);
    expect(targets(state, at(0, 6))).toEqual([at(0, 5)]);
    expect(targets(state, at(7, 4))).toEqual([at(7, 3), at(6, 4), at(8, 4)]);
  });

  it('將帥不可照面', () => {
    const state = position([[at(4, 9), KING], [at(4, 0), -KING], [at(4, 5), ROOK]]);
    expect(targets(state, at(4, 5)).every((to) => to % FILES === 4)).toBe(true);
    expect(inCheck(position([[at(4, 9), KING], [at(4, 0), -KING]]).board, RED)).toBe(true);
  });

  it('將死判勝並結算', () => {
    const state = position([[at(3, 9), KING], [at(4, 0), -KING], [at(0, 1), ROOK], [at(8, 5), ROOK]]);
    const next = play(state, [[at(8, 5), at(8, 0)]]);
    expect([next.winner, next.reason]).toEqual([RED, 'checkmate']);
    expect(engine.result(next).unitScores).toEqual([1, -1]);
  });

  const cycle: [number, number][] = [
    [at(0, 1), at(0, 0)], [at(4, 0), at(4, 1)], [at(0, 0), at(0, 1)], [at(4, 1), at(4, 0)],
  ];
  const checking = (rules: Record<string, RuleValue> = {}): XiangqiState => {
    const state = position([[at(3, 9), KING], [at(4, 0), -KING], [at(0, 1), ROOK]], RED, rules);
    return play(state, [...cycle, ...cycle]);
  };

  it('長將方判負，關閉開關則和局', () => {
    expect([checking().winner, checking().reason]).toEqual([BLACK, 'perpetual']);
    expect([checking({ perpetualCheck: false }).winner, checking({ perpetualCheck: false }).reason]).toEqual([0, 'repetition']);
  });

  it('雙方皆無攻擊子力判和', () => {
    const state = position([...KINGS, [at(3, 8), ADVISOR], [at(8, 5), -ROOK]]);
    const next = play(state, [[at(3, 8), at(4, 9)]]);
    expect(next.winner).toBeNull();
    const bare = play(position([[at(3, 9), KING], [at(5, 0), -KING], [at(3, 8), -ROOK]]), [[at(3, 9), at(3, 8)]]);
    expect([bare.winner, bare.reason]).toEqual([0, 'material']);
  });
});

describe('中國象棋 AI', () => {
  const ai = createXiangqiAI(() => 0.5, 500);

  it.each<Difficulty>(['easy', 'normal', 'hard'])('%s 回傳合法步', (difficulty) => {
    const start = engine.createInitialState(config());
    expect(engine.legalActions(start, 0)).toContain(ai.chooseAction(start, 0, difficulty));
  });

  it.each<Difficulty>(['normal', 'hard'])('%s 會吃無根的車', (difficulty) => {
    const state = position([...KINGS, [at(0, 9), ROOK], [at(0, 3), -ROOK], [at(8, 3), -PAWN]]);
    expect(ai.chooseAction(state, 0, difficulty)).toBe(encodeMove(at(0, 9), at(0, 3)));
  });

  it('困難能找到一步殺', () => {
    const state = position([[at(3, 9), KING], [at(4, 0), -KING], [at(0, 1), ROOK], [at(8, 5), ROOK]]);
    expect(play(state, []).winner).toBeNull();
    const move = ai.chooseAction(state, 0, 'hard');
    expect(engine.applyAction(state, 0, move).winner).toBe(RED);
  });
});
