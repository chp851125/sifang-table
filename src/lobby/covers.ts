import type { GameMeta } from '../core/types';
import { GAME_MODULES } from '../games';

const PLACEHOLDER_COLORS = ['#ffb3c7', '#9fd0ff', '#ffe36e', '#b8f0c8', '#e3d4ff', '#ffd0a8'];

/** 已實作的遊戲用自繪 SVG 封面，其餘以純色方塊占位 */
export function coverHtml(game: GameMeta, index: number): string {
  const color = PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length];
  const cover = GAME_MODULES[game.id]?.cover;
  if (cover) return `<span class="box" style="--box:var(--felt)"><span class="box-art">${cover}</span></span>`;
  return `<span class="box" style="--box:${color}"><span class="box-face">${game.name}</span></span>`;
}
