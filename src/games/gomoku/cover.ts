const lines = [14, 28, 42, 56, 70]
  .map((v) => `<path d="M14 ${v + 34}H70M${v} 48V104"/>`)
  .join('');

const stone = (x: number, y: number, fill: string): string =>
  `<circle cx="${x}" cy="${y}" r="6.5" fill="var(--${fill})" stroke="var(--wood-dark)"/>`;

export const gomokuCover = `<svg viewBox="0 0 84 120" aria-hidden="true">
  <rect width="84" height="120" fill="var(--felt)"/>
  <rect x="4" y="4" width="76" height="112" fill="none" stroke="var(--brass)" stroke-width="2"/>
  <text x="42" y="28" text-anchor="middle" font-size="19" font-weight="700" fill="var(--ivory)">五子棋</text>
  <rect x="8" y="42" width="68" height="68" rx="2" fill="var(--board)"/>
  <g stroke="var(--wood-dark)" stroke-width="1">${lines}</g>
  ${[14, 28, 42, 56, 70].map((v) => stone(v, 118 - v, 'stone-black')).join('')}
  ${stone(28, 62, 'ivory')}${stone(42, 62, 'ivory')}${stone(56, 76, 'ivory')}${stone(28, 76, 'ivory')}
</svg>`;
