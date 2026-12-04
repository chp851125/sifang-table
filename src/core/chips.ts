import { allowedBets, BETS } from './difficulty';
import type { Difficulty, Mode } from './types';

export const START_CHIPS = 10000;

export class ChipManager {
  private readonly mode: Mode;
  private chips = START_CHIPS;

  constructor(mode: Mode) {
    this.mode = mode;
  }

  get balance(): number {
    return this.chips;
  }

  reset(): void {
    this.chips = START_CHIPS;
  }

  resolveBet(selected: number, d: Difficulty): number | null {
    const limit = this.mode === 'chips' ? Math.min(selected, this.chips) : selected;
    const bets = allowedBets(d, this.mode).filter((bet) => bet <= limit);
    return bets.length > 0 ? Math.max(...bets) : null;
  }

  apply(delta: number): void {
    if (this.mode === 'unlimited') return;
    this.chips = Math.max(0, this.chips + delta);
  }

  isGameOver(): boolean {
    return this.mode === 'chips' && this.chips < BETS[0];
  }
}
