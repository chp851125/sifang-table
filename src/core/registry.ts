import type { Category, GameId, GameMeta } from './types';

export const CATEGORY_LABEL: Record<Category, string> = { cards: '牌類', mahjong: '麻將', board: '棋類' };

export const GAMES: GameMeta[] = [
  { id: 'big2', name: '大老二', category: 'cards', seats: 4, engineType: 'seat' },
  { id: 'sevens', name: '排七', category: 'cards', seats: 4, engineType: 'seat' },
  { id: 'gongzhu', name: '拱豬', category: 'cards', seats: 4, engineType: 'seat' },
  { id: 'landlord', name: '鬥地主', category: 'cards', seats: 3, engineType: 'seat' },
  { id: 'thirteen', name: '十三支', category: 'cards', seats: 4, engineType: 'seat' },
  { id: 'four-color', name: '四色牌', category: 'cards', seats: 4, engineType: 'seat' },
  { id: 'tw-mahjong', name: '台灣麻將', category: 'mahjong', seats: 4, engineType: 'seat' },
  { id: 'jp-mahjong', name: '日本麻將', category: 'mahjong', seats: 4, engineType: 'seat' },
  { id: 'gomoku', name: '五子棋', category: 'board', seats: 2, engineType: 'board' },
  { id: 'othello', name: '黑白棋', category: 'board', seats: 2, engineType: 'board' },
  { id: 'xiangqi', name: '中國象棋', category: 'board', seats: 2, engineType: 'board' },
  { id: 'anqi', name: '暗棋', category: 'board', seats: 2, engineType: 'board' },
];

export function getGame(id: GameId): GameMeta {
  const game = GAMES.find((g) => g.id === id);
  if (!game) throw new Error(`找不到遊戲：${id}`);
  return game;
}

export function gamesByCategory(c: Category): GameMeta[] {
  return GAMES.filter((g) => g.category === c);
}
