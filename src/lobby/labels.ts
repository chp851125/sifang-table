import type { Mode } from '../core/types';

export const MODE_LABEL: Record<Mode, string> = { chips: '籌碼模式', unlimited: '無限金錢模式' };

export const balanceText = (mode: Mode, balance: number): string => (mode === 'unlimited' ? '∞' : balance.toLocaleString('zh-TW'));
