import type { RuleDef } from '../../core/types';

export const FILES = 9;
export const RANKS = 10;
export const CELLS = FILES * RANKS;
/** 同一局面出現第幾次時判定 */
export const REPEAT_LIMIT = 3;
/** 連續無吃子達此半回合數判和 */
export const QUIET_LIMIT = 120;

export const XIANGQI_RULES: RuleDef[] = [
  {
    type: 'select',
    key: 'playerColor',
    label: '執棋顏色',
    options: [
      { value: 'red', label: '執紅（先手）' },
      { value: 'black', label: '執黑（後手）' },
    ],
    default: 'red',
  },
  { type: 'toggle', key: 'perpetualCheck', label: '長將判負', note: '關閉時重複局面一律和局', default: true },
];
