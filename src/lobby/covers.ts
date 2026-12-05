import type { GameMeta } from '../core/types';

const PLACEHOLDER_COLORS = ['#8c3b32', '#2f5273', '#7a5c1e', '#4d6b3a', '#5e3d66', '#2d6466'];

/** 占位封面：純色方塊；各遊戲的 SVG 封面於該遊戲的實作步驟替換 */
export function coverHtml(game: GameMeta, index: number): string {
  const color = PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length];
  return `<span class="box" style="--box:${color}"><span class="box-face">${game.name}</span></span>`;
}
