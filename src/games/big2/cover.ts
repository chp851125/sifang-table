const card = (x: number, y: number, angle: number, rank: string, suit: string, color: string): string =>
  `<g transform="rotate(${angle} 42 140)"><rect x="${x}" y="${y}" width="28" height="40" rx="3" fill="var(--ivory)" stroke="var(--wood-dark)"/><g text-anchor="middle" font-weight="700" fill="${color}"><text x="${x + 8}" y="${y + 13}" font-size="11">${rank}</text><text x="${x + 8}" y="${y + 25}" font-size="11">${suit}</text></g></g>`;

const RED = 'var(--mark)';
const BLACK = 'var(--stone-black)';

export const big2Cover = `<svg viewBox="0 0 84 120" aria-hidden="true">
  <rect width="84" height="120" fill="var(--wood-dark)"/>
  <rect x="4" y="4" width="76" height="112" fill="none" stroke="var(--brass)" stroke-width="2"/>
  <text x="42" y="30" text-anchor="middle" font-size="19" font-weight="700" fill="var(--ivory)">大老二</text>
  <rect x="8" y="40" width="68" height="74" fill="var(--felt)"/>
  ${card(28, 60, -24, '2', '♣', BLACK)}${card(28, 60, -8, '2', '♦', RED)}${card(28, 60, 8, '2', '♥', RED)}${card(28, 60, 24, '2', '♠', BLACK)}
</svg>`;
