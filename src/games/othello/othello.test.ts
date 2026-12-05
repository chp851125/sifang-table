import { describe, expect, it } from 'vitest';
import type { Difficulty, GameConfig, RuleValue } from '../../core/types';
import { createOthelloAI } from './ai';
import { BLACK, countDiscs, EMPTY, othelloEngine as engine, WHITE, type Disc, type OthelloState } from './engine';
import { BOARD_SIZE } from './rules';

const at = (x: number, y: number): number => y * BOARD_SIZE + x;

function config(rules: Record<string, RuleValue> = {}): GameConfig {
  return { gameId: 'othello', difficulty: 'easy', mode: 'chips', bet: 100, hint: false, spectate: false, rules };
}

function position(black: number[], white: number[], toMove: Disc = BLACK): OthelloState {
  const state = engine.createInitialState(config());
  state.board.fill(EMPTY);
  for (const i of black) state.board[i] = BLACK;
  for (const i of white) state.board[i] = WHITE;
  return { ...state, toMove };
}

describe('黑白棋規則', () => {
  it('開局黑先，有四個合法步', () => {
    const start = engine.createInitialState(config());
    expect(engine.legalActions(start, 0).sort((a, b) => a - b)).toEqual([at(3, 2), at(2, 3), at(5, 4), at(4, 5)]);
  });

  it('玩家執白時由電腦座位先下', () => {
    expect(engine.currentSeat(engine.createInitialState(config({ playerColor: 'white' })))).toBe(1);
  });

  it('落子翻轉夾住的棋子且不修改原狀態', () => {
    const start = engine.createInitialState(config());
    const next = engine.applyAction(start, 0, at(3, 2));
    expect(next.board[at(3, 3)]).toBe(BLACK);
    expect(countDiscs(next.board, BLACK)).toBe(4);
    expect(countDiscs(next.board, WHITE)).toBe(1);
    expect(countDiscs(start.board, BLACK)).toBe(2);
    expect(() => engine.applyAction(start, 0, at(0, 0))).toThrow();
  });

  it('多方向同時翻轉，不跨行', () => {
    const next = engine.applyAction(position([at(2, 0), at(0, 2), at(7, 7)], [at(1, 0), at(0, 1)]), 0, at(0, 0));
    expect(countDiscs(next.board, WHITE)).toBe(0);
    expect(() => engine.applyAction(position([at(1, 1)], [at(7, 0)]), 0, at(6, 0))).toThrow();
  });

  it('對手無處可下時跳過', () => {
    const state = position([at(0, 0), at(0, 7)], [at(1, 0), at(1, 7)]);
    const next = engine.applyAction(state, 0, at(2, 0));
    expect(next.passed).toBe(WHITE);
    expect(engine.currentSeat(next)).toBe(0);
    expect(engine.isFinished(next)).toBe(false);
  });

  it('雙方皆無處可下時子多者勝並結算', () => {
    const end = engine.applyAction(position([at(0, 0)], [at(1, 0)]), 0, at(2, 0));
    expect(end.winner).toBe(BLACK);
    expect(engine.result(end).unitScores).toEqual([1, -1]);
  });

  it('子數相同為和局', () => {
    const end = engine.applyAction(position([at(0, 0)], [at(1, 0), at(5, 5), at(7, 5), at(5, 7)]), 0, at(2, 0));
    expect(end.winner).toBe(0);
    expect(engine.result(end).unitScores).toEqual([0, 0]);
  });
});

describe('黑白棋 AI', () => {
  const levels: Difficulty[] = ['easy', 'normal', 'hard'];

  it('普通與困難會佔角', () => {
    const state = position([at(2, 0), at(3, 4)], [at(1, 0), at(3, 3)]);
    for (const level of ['normal', 'hard'] as const) {
      expect(createOthelloAI(() => 0).chooseAction(state, 0, level)).toBe(at(0, 0));
    }
  });

  it('各難度對戰到終局皆走合法步', () => {
    for (const level of levels) {
      let seed = 7;
      const ai = createOthelloAI(() => (seed = (seed * 48271) % 2147483647) / 2147483647);
      let state = engine.createInitialState(config());
      while (!engine.isFinished(state)) {
        const seat = engine.currentSeat(state);
        state = engine.applyAction(state, seat, ai.chooseAction(state, seat, level));
      }
      expect(state.winner).not.toBeNull();
    }
  }, 60000);
});
