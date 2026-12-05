import { START_CHIPS } from '../core/chips';
import type { Mode } from '../core/types';
import { MODE_LABEL } from './labels';

const NOTE: Record<Mode, string> = {
  chips: `起始 ${START_CHIPS.toLocaleString('zh-TW')}，所有遊戲共用；底注受難度上限限制`,
  unlimited: '不計破產，底注不受難度限制',
};

/** 入口：選定模式後整個大廳沿用，按「重新開始」才能重選 */
export function renderEntry(root: HTMLElement, onSelect: (mode: Mode) => void): void {
  const buttons = (Object.keys(MODE_LABEL) as Mode[])
    .map((mode) => `<button type="button" class="btn entry-mode" data-mode="${mode}"><strong>${MODE_LABEL[mode]}</strong><small>${NOTE[mode]}</small></button>`)
    .join('');
  root.innerHTML = `
    <main class="screen entry">
      <h1>棋牌遊戲合集</h1>
      <div class="entry-modes wood-frame">${buttons}</div>
    </main>`;
  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((button) => {
    button.addEventListener('click', () => onSelect(button.dataset.mode as Mode));
  });
}
