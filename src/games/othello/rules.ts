import type { RuleDef } from '../../core/types';

export const BOARD_SIZE = 8;

export const OTHELLO_RULES: RuleDef[] = [
  {
    type: 'select',
    key: 'playerColor',
    label: '執棋顏色',
    options: [
      { value: 'black', label: '執黑（先手）' },
      { value: 'white', label: '執白（後手）' },
    ],
    default: 'black',
  },
];
