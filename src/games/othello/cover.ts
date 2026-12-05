const lines = [8, 25, 42, 59, 76]
  .map((v) => `<path d="M8 ${v + 38}H76M${v} 46V114"/>`)
  .join('');

const disc = (col: number, row: number, fill: string): string =>
  `<circle cx="${16.5 + col * 17}" cy="${54.5 + row * 17}" r="6.5" fill="var(--${fill})" stroke="var(--wood-dark)"/>`;

export const othelloCover = `<svg viewBox="0 0 84 120" aria-hidden="true">
  <rect width="84" height="120" fill="var(--wood)"/>
  <rect x="4" y="4" width="76" height="112" fill="none" stroke="var(--brass)" stroke-width="2"/>
  <text x="42" y="30" text-anchor="middle" font-size="19" font-weight="700" fill="var(--ivory)">黑白棋</text>
  <rect x="8" y="46" width="68" height="68" fill="var(--felt)"/>
  <g stroke="var(--wood-dark)" stroke-width="1">${lines}</g>
  ${disc(1, 1, 'ivory')}${disc(2, 2, 'ivory')}${disc(2, 1, 'stone-black')}${disc(1, 2, 'stone-black')}
  ${disc(3, 2, 'stone-black')}${disc(0, 1, 'ivory')}
</svg>`;
