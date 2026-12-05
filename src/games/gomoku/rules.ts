import type { RuleDef } from '../../core/types';

export const BOARD_SIZE = 15;

export const GOMOKU_RULES: RuleDef[] = [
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
  { type: 'toggle', key: 'forbidden', label: '黑棋禁手', note: '禁三三、四四、長連', default: false },
];
