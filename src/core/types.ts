export type Difficulty = 'easy' | 'normal' | 'hard';
export type Mode = 'chips' | 'unlimited';
export type Category = 'cards' | 'mahjong' | 'board';
export type GameId =
  | 'big2' | 'sevens' | 'gongzhu' | 'landlord' | 'thirteen' | 'four-color'
  | 'tw-mahjong' | 'jp-mahjong'
  | 'gomoku' | 'othello' | 'xiangqi' | 'anqi';
export type RuleValue = boolean | number | string;
export type RuleDef =
  | { type: 'toggle'; key: string; label: string; note?: string; default: boolean }
  | { type: 'select'; key: string; label: string; options: { value: string; label: string }[]; default: string };
export interface GameMeta {
  id: GameId;
  name: string;
  category: Category;
  seats: number;
  engineType: 'seat' | 'board';
}
export interface GameConfig {
  gameId: GameId;
  difficulty: Difficulty;
  mode: Mode;
  bet: number;
  hint: boolean;
  spectate: boolean;
  rules: Record<string, RuleValue>;
}
