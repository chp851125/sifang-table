import type { RuleDef } from '../../core/types';

export const SEATS = 4;
export const HAND_SIZE = 13;
/** 籌碼 = 剩牌張數（含倍數）× 底注 ÷ 此數 */
export const CARDS_PER_UNIT = 10;
/** 剩牌達此張數加倍 */
export const DOUBLE_FROM = 10;
/** 13 張全沒出的倍數 */
export const FULL_HAND_MULTIPLIER = 3;

export const BIG2_RULES: RuleDef[] = [
  { type: 'toggle', key: 'twoDouble', label: '剩 2 加倍', note: '輸家手上每剩一張 2，賠付再 ×2', default: true },
  { type: 'toggle', key: 'passLock', label: 'Pass 後鎖到下輪', note: '喊 Pass 後本輪不能再出牌', default: true },
  { type: 'toggle', key: 'bomb', label: '鐵支／同花順可壓任何牌', note: '同花順大於鐵支', default: true },
  { type: 'toggle', key: 'noTwoEnd', label: '最後一手不能是 2', note: '出完手牌的那一手不可含 2', default: false },
];
