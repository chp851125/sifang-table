import type { ChipManager } from '../core/chips';
import type { GameConfig, RuleDef } from '../core/types';

export interface GameContext {
  config: GameConfig;
  chips: ChipManager;
  onExit(): void;
}

export interface GameModule {
  /** 盒面 SVG */
  cover: string;
  rules: RuleDef[];
  mount(root: HTMLElement, context: GameContext): void;
}
