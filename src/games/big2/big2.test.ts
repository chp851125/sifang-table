import { describe, expect, it } from 'vitest';
import type { Rank, Suit, SuitCard } from '../../core/cards';
import type { Difficulty, GameConfig, RuleValue } from '../../core/types';
import { createBig2AI } from './ai';
import { beats, big2Engine as engine, classify, createBig2Engine, isLegal, legalPlays, penalty, type Big2Action, type Big2State } from './engine';

function config(rules: Record<string, RuleValue> = {}): GameConfig {
  return { gameId: 'big2', difficulty: 'easy', mode: 'chips', bet: 100, hint: false, spectate: false, rules };
}

function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
}

const SUITS: Record<string, Suit> = { S: 'spade', H: 'heart', D: 'diamond', C: 'club' };
/** 例：'S2 H10 C3' */
const cards = (text: string): SuitCard[] =>
  text.split(' ').map((t) => ({ suit: SUITS[t[0]], rank: ({ A: 1, J: 11, Q: 12, K: 13 }[t.slice(1)] ?? Number(t.slice(1))) as Rank }));
const combo = (text: string) => classify(cards(text))!;
const play = (text: string): Big2Action => ({ kind: 'play', cards: cards(text) });
const pass: Big2Action = { kind: 'pass' };

function position(hands: string[], rules: Record<string, RuleValue> = {}): Big2State {
  return { ...engine.createInitialState(config(rules)), hands: hands.map(cards), gone: cards('C3'), toMove: 0 };
}

const run = (state: Big2State, ...actions: Big2Action[]): Big2State => actions.reduce((s, a) => engine.applyAction(s, s.toMove, a), state);

function playOut(seed: number, levels: Difficulty[], rules: Record<string, RuleValue> = {}): Big2State {
  const game = createBig2Engine(seeded(seed));
  const ai = createBig2AI(seeded(seed + 1));
  let state = game.createInitialState(config(rules));
  for (let n = 0; !game.isFinished(state); n++) {
    if (n > 500) throw new Error('牌局沒有結束');
    const seat = game.currentSeat(state);
    state = game.applyAction(state, seat, ai.chooseAction(state, seat, levels[seat]));
  }
  return state;
}

describe('大老二牌型', () => {
  it('辨識合法牌型', () => {
    expect(combo('S5').type).toBe('single');
    expect(combo('S5 H5').type).toBe('pair');
    expect(combo('S3 H4 D5 C6 S7').type).toBe('straight');
    expect(combo('S3 H3 D3 C6 S6').type).toBe('fullhouse');
    expect(combo('S3 H3 D3 C3 S6').type).toBe('quads');
    expect(combo('S3 S4 S5 S6 S7').type).toBe('sflush');
    for (const bad of ['S5 H6', 'S5 H5 D5', 'SJ HQ DK CA S2', 'SQ HK DA C2 S3', 'S3 S5 S7 S9 SJ']) expect(classify(cards(bad))).toBeNull();
  });

  it('2 最大、3 最小，同點比花色', () => {
    expect(beats(combo('C2'), combo('SA'), false)).toBe(true);
    expect(beats(combo('S5'), combo('H5'), false)).toBe(true);
    expect(beats(combo('D5'), combo('H5'), false)).toBe(false);
    expect(beats(combo('S9 C9'), combo('H9 D9'), false)).toBe(true);
  });

  it('順子大小：23456 最大、A2345 最小', () => {
    const order = ['SA S2 H3 S4 S5', 'C3 C4 C5 C6 H7', 'C10 CJ CQ CK HA', 'C2 H3 C4 C5 C6'].map(combo);
    for (let i = 1; i < order.length; i++) expect(beats(order[i], order[i - 1], false)).toBe(true);
  });

  it('鐵支與同花順壓任何牌型受開關控制', () => {
    const quads = combo('S3 H3 D3 C3 S6');
    const flush = combo('C3 C4 C5 C6 C7');
    expect(beats(quads, combo('S2'), true)).toBe(true);
    expect(beats(flush, quads, true)).toBe(true);
    expect(beats(quads, flush, true)).toBe(false);
    expect(beats(quads, combo('S2'), false)).toBe(false);
  });
});

describe('大老二流程', () => {
  it('持梅花 3 者先出且首手須含它', () => {
    const state = engine.createInitialState(config());
    expect(state.hands.every((h) => h.length === 13)).toBe(true);
    expect(legalPlays(state, state.toMove).every((c) => c.cards.some((x) => x.suit === 'club' && x.rank === 3))).toBe(true);
  });

  const hands = ['S4 S9 SK', 'H5 HK HA', 'D6 D10 DA', 'C7 CJ CA'];

  it('Pass 鎖定：本輪不能再出，其他人都 Pass 後由出牌者領出', () => {
    let state = run(position(hands), play('S4'), pass, play('D6'), play('C7'), play('S9'));
    expect(state.toMove).toBe(2);
    state = run(state, play('D10'), pass, pass);
    expect(state.trick).toBeNull();
    expect(state.toMove).toBe(2);
    expect(isLegal(state, 2, pass)).toBe(false);
  });

  it('Pass 不鎖定：下次輪到仍可出', () => {
    const state = run(position(hands, { passLock: false }), play('S4'), pass, play('D6'), play('C7'), play('S9'));
    expect(state.toMove).toBe(1);
    expect(isLegal(state, 1, play('HK'))).toBe(true);
  });

  it('最後一手不能是 2；只剩 2 時領出可 Pass', () => {
    const state = position(['S2', 'H5', 'D6', 'C7'], { noTwoEnd: true });
    expect(engine.legalActions(state, 0)).toEqual([pass]);
    expect(run(state, pass).toMove).toBe(1);
    expect(isLegal(position(['S2', 'H5', 'D6', 'C7']), 0, play('S2'))).toBe(true);
  });

  it('結算：剩牌張數、10 張以上與 13 張加倍、剩 2 加倍', () => {
    const nine = cards('C3 C4 C5 C6 C7 C8 C9 C10 CJ');
    expect(penalty(nine, true)).toBe(0.9);
    expect(penalty([...nine, ...cards('S2')], true)).toBe(4);
    expect(penalty([...nine, ...cards('S2')], false)).toBe(2);
    expect(penalty([...nine, ...cards('CQ CK CA DA')], true)).toBe(3.9);
    const done = run(position(['S4', 'H5 HK', 'D2', 'C7']), play('S4'));
    expect(engine.result(done).unitScores).toEqual([0.5, -0.2, -0.2, -0.1]);
  });
});

describe('大老二 AI', () => {
  it('三階都能依規則打完整局且分數總和為 0', () => {
    for (let seed = 1; seed <= 3; seed++) {
      const state = playOut(seed, ['easy', 'normal', 'hard', 'normal'], { noTwoEnd: seed === 2, passLock: seed !== 3 });
      expect(engine.result(state).unitScores.reduce((a, b) => a + b)).toBeCloseTo(0);
    }
  }, 60000);

  it('普通明顯強於簡單', () => {
    let total = 0;
    for (let seed = 1; seed <= 60; seed++) total += engine.result(playOut(seed * 17, ['normal', 'easy', 'easy', 'easy'])).unitScores[0];
    expect(total).toBeGreaterThan(0);
  });

  it('困難對普通不吃虧', () => {
    let total = 0;
    for (let seed = 1; seed <= 12; seed++) total += engine.result(playOut(seed * 31, ['hard', 'normal', 'normal', 'normal'])).unitScores[0];
    expect(total).toBeGreaterThan(0);
  }, 120000);
});
