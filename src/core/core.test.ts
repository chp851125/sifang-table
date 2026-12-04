import { describe, expect, it } from 'vitest';
import { ChipManager } from './chips';
import { allowedBets } from './difficulty';
import { GAMES, gamesByCategory } from './registry';
import { toChipDelta } from './settlement';

describe('allowedBets', () => {
  it('依難度限制底注', () => {
    expect(allowedBets('easy', 'chips')).toEqual([100]);
    expect(allowedBets('normal', 'chips')).toEqual([100, 500]);
    expect(allowedBets('hard', 'chips')).toEqual([100, 500, 1000]);
  });

  it('無限金錢模式不受難度限制', () => {
    expect(allowedBets('easy', 'unlimited')).toEqual([100, 500, 1000]);
  });
});

describe('ChipManager', () => {
  it('籌碼模式：降注、破產與重置', () => {
    const m = new ChipManager('chips');
    expect(m.balance).toBe(10000);
    expect(m.resolveBet(1000, 'hard')).toBe(1000);
    m.apply(-9400);
    expect(m.resolveBet(1000, 'hard')).toBe(500);
    m.apply(-550);
    expect(m.resolveBet(100, 'easy')).toBeNull();
    expect(m.isGameOver()).toBe(true);
    m.apply(-999999);
    expect(m.balance).toBe(0);
    m.reset();
    expect(m.balance).toBe(10000);
  });

  it('無限金錢模式：籌碼不變、不會結束', () => {
    const m = new ChipManager('unlimited');
    m.apply(-5000);
    expect(m.balance).toBe(10000);
    expect(m.isGameOver()).toBe(false);
  });
});

describe('settlement', () => {
  it('單位得分乘底注', () => {
    expect(toChipDelta(-1, 500)).toBe(-500);
  });
});

describe('registry', () => {
  it('共 12 款且 id 不重複', () => {
    expect(GAMES).toHaveLength(12);
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(12);
  });

  it('各分類款數', () => {
    expect(gamesByCategory('cards')).toHaveLength(6);
    expect(gamesByCategory('mahjong')).toHaveLength(2);
    expect(gamesByCategory('board')).toHaveLength(4);
  });
});
