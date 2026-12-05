import './style.css';
import './lobby/lobby.css';
import { ChipManager } from './core/chips';
import { getGame } from './core/registry';
import type { GameId } from './core/types';
import { GAME_MODULES } from './games';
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
    onStart: (config) => {
      GAME_MODULES[config.gameId]?.mount(root, { config, chips, onExit: showLobby });
      window.scrollTo(0, 0);
    },
  });
  window.scrollTo(0, 0);
}

showLobby();
