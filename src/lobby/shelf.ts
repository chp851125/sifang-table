import { CATEGORY_LABEL, GAMES, gamesByCategory } from '../core/registry';
import type { Category, GameId } from '../core/types';
import { coverHtml } from './covers';

const CATEGORIES: Category[] = ['cards', 'mahjong', 'board'];

export interface ShelfOptions {
  chips: number;
  onSelect(id: GameId): void;
  onRestart(): void;
}

export function renderShelf(root: HTMLElement, options: ShelfOptions): void {
  const shelves = CATEGORIES.map((category) => {
    const games = gamesByCategory(category);
    const boxes = games
      .map(
        (game) =>
          `<li><button type="button" class="box-button" data-game="${game.id}" aria-label="${game.name}">${coverHtml(game, GAMES.indexOf(game))}</button></li>`,
      )
      .join('');
    return `
      <section class="shelf">
        <h2 class="shelf-sign">${CATEGORY_LABEL[category]}<small>${games.length} 款</small></h2>
        <ul class="shelf-row">${boxes}</ul>
      </section>`;
  }).join('');

  root.innerHTML = `
    <main class="screen">
      <header class="topbar">
        <h1>棋牌遊戲合集</h1>
        <div class="topbar-side">
          <span class="chips">目前籌碼 <strong>${options.chips.toLocaleString('zh-TW')}</strong></span>
          <button type="button" class="btn" data-action="restart">重新開始</button>
        </div>
      </header>
      <div class="bookcase wood-frame">${shelves}</div>
    </main>`;

  root.querySelectorAll<HTMLButtonElement>('[data-game]').forEach((button) => {
    button.addEventListener('click', () => options.onSelect(button.dataset.game as GameId));
  });
  root.querySelector('[data-action="restart"]')!.addEventListener('click', () => options.onRestart());
}
