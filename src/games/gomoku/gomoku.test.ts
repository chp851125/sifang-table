import { describe, expect, it } from 'vitest';
import type { Difficulty, GameConfig, RuleValue } from '../../core/types';
import { createGomokuAI } from './ai';
import { BLACK, gomokuEngine as engine, isForbidden, WHITE, type GomokuState } from './engine';
import { BOARD_SIZE } from './rules';

const at = (x: number, y: number): number => y * BOARD_SIZE + x;

function config(rules: Record<string, RuleValue> = {}): GameConfig {
  return { gameId: 'gomoku', difficulty: 'easy', mode: 'chips', bet: 100, hint: false, spectate: false, rules };
}

function position(black: number[], white: number[], toMove: typeof BLACK | typeof WHITE = BLACK, rules = {}): GomokuState {
  const state = engine.createInitialState(config(rules));
  for (const i of black) state.board[i] = BLACK;
  for (const i of white) state.board[i] = WHITE;
  return { ...state, toMove };
}

const row = (xs: number[], y: number): number[] => xs.map((x) => at(x, y));

describe('五子棋規則', () => {
  it('黑先下，輪流走子且不修改原狀態', () => {
    const start = engine.createInitialState(config());
    const next = engine.applyAction(start, 0, at(7, 7));
    expect(start.board[at(7, 7)]).toBe(0);
    expect(next.board[at(7, 7)]).toBe(BLACK);
    expect(engine.currentSeat(next)).toBe(1);
    expect(() => engine.applyAction(next, 1, at(7, 7))).toThrow();
  });

  it('玩家執白時由電腦座位先下', () => {
    expect(engine.currentSeat(engine.createInitialState(config({ playerColor: 'white' })))).toBe(1);
  });

  it('連五獲勝並結算', () => {
    const end = engine.applyAction(position(row([3, 4, 5, 6], 7), []), 0, at(7, 7));
    expect(engine.isFinished(end)).toBe(true);
    expect(end.winLine).toHaveLength(5);
    expect(engine.result(end).unitScores).toEqual([1, -1]);
  });

  it('不跨行連線', () => {
    const end = engine.applyAction(position([at(12, 0), at(13, 0), at(14, 0), at(0, 1)], []), 0, at(1, 1));
    expect(engine.isFinished(end)).toBe(false);
  });

  it('無禁手時長連也算勝', () => {
    const end = engine.applyAction(position(row([2, 3, 4, 6, 7], 7), []), 0, at(5, 7));
    expect(end.winner).toBe(BLACK);
  });
});

describe('禁手', () => {
  const board = (black: number[], white: number[] = []): number[] => position(black, white).board;

  it('長連、三三、四四', () => {
    expect(isForbidden(board(row([2, 3, 4, 6, 7], 7)), at(5, 7))).toBe(true);
    expect(isForbidden(board([at(5, 7), at(6, 7), at(7, 5), at(7, 6)]), at(7, 7))).toBe(true);
    expect(isForbidden(board([...row([4, 5, 6], 7), at(7, 4), at(7, 5), at(7, 6)]), at(7, 7))).toBe(true);
    // 同一線上的雙四
    expect(isForbidden(board(row([3, 5, 6, 9], 7)), at(7, 7))).toBe(true);
  });

  it('四三、單一活四、被擋的三不算禁手', () => {
    expect(isForbidden(board([...row([4, 5, 6], 7), at(7, 5), at(7, 6)]), at(7, 7))).toBe(false);
    expect(isForbidden(board(row([4, 5, 6], 7)), at(7, 7))).toBe(false);
    expect(isForbidden(board([at(5, 7), at(6, 7), at(7, 5), at(7, 6)], [at(4, 7)]), at(7, 7))).toBe(false);
  });

  it('恰好五連優先於禁手', () => {
    const black = [...row([3, 4, 5, 6], 7), at(7, 4), at(7, 5), at(7, 6), at(8, 8), at(9, 9)];
    expect(isForbidden(board(black), at(7, 7))).toBe(false);
  });

  it('開啟禁手時黑不可下禁手點，白不受限', () => {
    const black = [at(5, 7), at(6, 7), at(7, 5), at(7, 6)];
    const state = position(black, [], BLACK, { forbidden: true });
    expect(engine.legalActions(state, 0)).not.toContain(at(7, 7));
    expect(engine.legalActions(position(black, [], BLACK), 0)).toContain(at(7, 7));
  });
});

describe('五子棋 AI', () => {
  const ai = createGomokuAI(() => 0);
  const levels: Difficulty[] = ['easy', 'normal', 'hard'];

  it('能贏就贏', () => {
    const state = position(row([3, 4, 5, 6], 7), [at(2, 7), ...row([3, 4, 5, 6], 9)]);
    for (const level of levels) expect(ai.chooseAction(state, 0, level)).toBe(at(7, 7));
  });

  it('擋住對手的四', () => {
    const state = position(row([3, 4, 5, 6], 7), [at(2, 7), at(8, 8), at(9, 9)], WHITE);
    for (const level of levels) expect(ai.chooseAction(state, 1, level)).toBe(at(7, 7));
  });

  it('困難：擋住對手的活三', () => {
    const state = position(row([5, 6, 7], 7), [at(5, 9), at(10, 10)], WHITE);
    expect([at(4, 7), at(8, 7)]).toContain(ai.chooseAction(state, 1, 'hard'));
  });

  it('各難度對戰到終局皆走合法步（含禁手）', () => {
    for (const level of levels) {
      let state = engine.createInitialState(config({ forbidden: true }));
      while (!engine.isFinished(state)) {
        const seat = engine.currentSeat(state);
        state = engine.applyAction(state, seat, ai.chooseAction(state, seat, level));
      }
      expect(state.winner).not.toBeNull();
    }
  }, 60000);
});
