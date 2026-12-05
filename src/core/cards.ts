export type Suit = 'spade' | 'heart' | 'diamond' | 'club';
/** 1 = A、11 = J、12 = Q、13 = K */
export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;
export type SuitCard = { suit: Suit; rank: Rank };
export type JokerCard = { joker: 'big' | 'small' };
export type Card = SuitCard | JokerCard;
