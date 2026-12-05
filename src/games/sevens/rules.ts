import type { RuleDef } from '../../core/types';

export const SEATS = 4;
export const HAND_SIZE = 13;
/** 籌碼 = 點差 × 底注 ÷ 此數 */
export const POINTS_PER_UNIT = 10;
/** 全蓋（13 張全部蓋牌）者反勝時的倍數 */
export const ALL_COVER_MULTIPLIER = 2;

export const SEVENS_RULES: RuleDef[] = [
  { type: 'toggle', key: 'seal', label: '封門', note: '某花色打出 A 或 K 後，該花色整門封住', default: false },
];
