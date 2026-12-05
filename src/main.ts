import './style.css';
import './lobby/lobby.css';
import { ChipManager } from './core/chips';
import { getGame } from './core/registry';
import type { GameId } from './core/types';
import { renderSetup } from './lobby/setup';
import { renderShelf } from './lobby/shelf';

const root = document.querySelector<HTMLDivElement>('#app')!;
const chips = new ChipManager('chips');

function showLobby(): void {
  renderShelf(root, {
    chips: chips.balance,
    onSelect: showSetup,
    onRestart: () => {
      chips.reset();
      showLobby();
    },
  });
  window.scrollTo(0, 0);
}

function showSetup(id: GameId): void {
  renderSetup(root, {
    game: getGame(id),
    chips,
    onBack: showLobby,
    onStart: () => {}, // 各遊戲實作步驟接上牌局／棋局畫面
  });
  window.scrollTo(0, 0);
}

showLobby();
