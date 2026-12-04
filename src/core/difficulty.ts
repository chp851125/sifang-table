import type { Difficulty, Mode } from './types';

export const BETS = [100, 500, 1000] as const;

export const MAX_BET: Record<Difficulty, number> = { easy: 100, normal: 500, hard: 1000 };

export function allowedBets(d: Difficulty, mode: Mode): number[] {
  if (mode === 'unlimited') return [...BETS];
  return BETS.filter((bet) => bet <= MAX_BET[d]);
}
