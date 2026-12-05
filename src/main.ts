import './style.css';
import './lobby/lobby.css';
import { ChipManager } from './core/chips';
import { getGame } from './core/registry';
import type { GameId } from './core/types';
import { GAME_MODULES } from './games';
import { renderEntry } from './lobby/entry';
import { renderSetup } from './lobby/setup';
import { renderShelf } from './lobby/shelf';

const root = document.querySelector<HTMLDivElement>('#app')!;
let chips: ChipManager;

function showEntry(): void {
  renderEntry(root, (mode) => {
    chips = new ChipManager(mode);
    showLobby();
  });
  window.scrollTo(0, 0);
}

function showLobby(): void {
  renderShelf(root, {
    mode: chips.mode,
    chips: chips.balance,
    onSelect: showSetup,
    onRestart: showEntry,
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

showEntry();
