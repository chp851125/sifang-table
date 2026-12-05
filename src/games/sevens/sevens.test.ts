import { describe, expect, it } from 'vitest';
import type { Rank, Suit, SuitCard } from '../../core/cards';
import type { Difficulty, GameConfig, RuleValue } from '../../core/types';
import { createSevensAI } from './ai';
import { createSevensEngine, sevensEngine as engine, winners, type SevensState } from './engine';

function config(rules: Record<string, RuleValue> = {}): GameConfig {
  return { gameId: 'sevens', difficulty: 'easy', mode: 'chips', bet: 100, hint: false, spectate: false, rules };
}

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

const card = (suit: Suit, rank: number): SuitCard => ({ suit, rank: rank as Rank });

function position(hands: SuitCard[][], patch: Partial<SevensState> = {}): SevensState {
  return { ...engine.createInitialState(config()), hands, toMove: 0, ...patch };
}

function finished(covered: SuitCard[][]): SevensState {
  return position([[], [], [], []], { covered });
}

function playOut(seed: number, levels: Difficulty[], rules: Record<string, RuleValue> = {}): SevensState {
  const game = createSevensEngine(seeded(seed));
  const ai = createSevensAI(seeded(seed + 1));
  let state = game.createInitialState(config(rules));
  while (!game.isFinished(state)) {
    const seat = game.currentSeat(state);
    state = game.applyAction(state, seat, ai.chooseAction(state, seat, levels[seat]));
  }
  return state;
}

describe('排七規則', () => {
  it('每家 13 張，持黑桃 7 者先出且只能出黑桃 7', () => {
    const state = createSevensEngine(seeded(5)).createInitialState(config());
    expect(state.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    expect(engine.legalActions(state, state.toMove)).toEqual([{ kind: 'play', card: card('spade', 7) }]);
  });

  it('有牌必出，只能接兩端或開新的 7', () => {
    const state = position([[card('spade', 5), card('spade', 8), card('heart', 7), card('heart', 9)], [], [], []], {
      lanes: { spade: { low: 7, high: 7 }, heart: null, club: null, diamond: null },
    });
    expect(engine.legalActions(state, 0)).toEqual([
      { kind: 'play', card: card('spade', 8) },
      { kind: 'play', card: card('heart', 7) },
    ]);
    expect(() => engine.applyAction(state, 0, { kind: 'cover', card: card('spade', 5) })).toThrow();
  });

  it('無牌可出時任選一張蓋下', () => {
    const state = position([[card('heart', 2), card('club', 12)], [], [], []], {
      lanes: { spade: { low: 7, high: 7 }, heart: null, club: null, diamond: null },
    });
    expect(engine.legalActions(state, 0).map((a) => a.kind)).toEqual(['cover', 'cover']);
    const next = engine.applyAction(state, 0, { kind: 'cover', card: card('club', 12) });
    expect(next.covered[0]).toEqual([card('club', 12)]);
    expect(next.toMove).toBe(1);
    expect(state.covered[0]).toEqual([]);
  });

  it('封門開啟時，打出 A 後該花色另一端不能再接', () => {
    const patch = { lanes: { spade: { low: 1, high: 8 }, heart: null, club: null, diamond: null } };
    const hands = [[card('spade', 9)], [], [], []];
    expect(engine.legalActions(position(hands, patch), 0)[0].kind).toBe('play');
    expect(engine.legalActions(position(hands, { ...patch, seal: true }), 0)[0].kind).toBe('cover');
  });

  it('最低點者向各家收點差 ÷ 10', () => {
    const state = finished([[card('spade', 2)], [card('heart', 12)], [card('club', 13), card('club', 9)], [card('diamond', 5)]]);
    expect(engine.result(state).unitScores).toEqual([3.3, -1, -2, -0.3].map((v) => expect.closeTo(v)));
  });

  it('同分最低者均分', () => {
    const state = finished([[], [], [card('club', 10)], [card('diamond', 10)]]);
    expect(engine.result(state).unitScores).toEqual([1, 1, -1, -1]);
  });

  it('全蓋者反勝且金額加倍', () => {
    const all = Array.from({ length: 13 }, (_, i) => card(i < 6 ? 'heart' : 'club', i + 1));
    const state = finished([all, [], [], []]);
    expect(winners(state)).toEqual({ seats: [0], allCover: true });
    expect(engine.result(state).unitScores[0]).toBeCloseTo((91 * 3 * 2) / 10);
    expect(engine.result(state).unitScores[1]).toBeCloseTo((-91 * 2) / 10);
  });
});

describe('排七 AI', () => {
  it('三種難度都能下完整局（含封門），總分為零', () => {
    for (const seal of [false, true]) {
      const state = playOut(11, ['easy', 'normal', 'hard', 'normal'], { seal });
      expect(state.hands.flat()).toEqual([]);
      expect(engine.result(state).unitScores.reduce((a, b) => a + b, 0)).toBeCloseTo(0);
    }
  });

  it('普通強於簡單', () => {
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) total += engine.result(playOut(seed * 97, ['normal', 'easy', 'easy', 'easy'])).unitScores[0];
    expect(total).toBeGreaterThan(0);
  });

  it('困難強於簡單', () => {
    let total = 0;
    for (let seed = 1; seed <= 8; seed++) total += engine.result(playOut(seed * 131, ['hard', 'easy', 'easy', 'easy'])).unitScores[0];
    expect(total).toBeGreaterThan(0);
  }, 30000);
});
