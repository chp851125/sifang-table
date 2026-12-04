import type { Difficulty, GameConfig } from './types';

/** 各座位的單位得分，index = 座位；座位 0 = 人類玩家 */
export interface GameResult { unitScores: number[]; }

export interface GameEngine<S, A> {
  createInitialState(config: GameConfig): S;
  currentSeat(state: S): number;
  legalActions(state: S, seat: number): A[];
  /** 必須回傳新的 state，不可原地修改 */
  applyAction(state: S, seat: number, action: A): S;
  isFinished(state: S): boolean;
  result(state: S): GameResult;
}

export interface AIStrategy<S, A> {
  chooseAction(state: S, seat: number, difficulty: Difficulty): A;
}

/** 棋類沿用同一套介面（seats = 2） */
export type BoardGameEngine<S, M> = GameEngine<S, M>;
