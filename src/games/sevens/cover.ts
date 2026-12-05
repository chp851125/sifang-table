const card = (x: number, y: number, rank: string, suit: string, color: string): string =>
  `<g><rect x="${x}" y="${y}" width="22" height="30" rx="3" fill="var(--ivory)" stroke="var(--wood-dark)"/><g text-anchor="middle" font-weight="700" fill="${color}"><text x="${x + 11}" y="${y + 13}" font-size="11">${rank}</text><text x="${x + 11}" y="${y + 26}" font-size="13">${suit}</text></g></g>`;

const RED = 'var(--mark)';
const BLACK = 'var(--stone-black)';

export const sevensCover = `<svg viewBox="0 0 84 120" aria-hidden="true">
  <rect width="84" height="120" fill="var(--wood)"/>
  <rect x="4" y="4" width="76" height="112" fill="none" stroke="var(--brass)" stroke-width="2"/>
  <text x="42" y="30" text-anchor="middle" font-size="21" font-weight="700" fill="var(--ivory)">排七</text>
  <rect x="8" y="40" width="68" height="74" fill="var(--felt)"/>
  ${card(31, 43, '8', '♠', BLACK)}${card(10, 62, '7', '♥', RED)}${card(31, 62, '7', '♠', BLACK)}${card(52, 62, '7', '♦', RED)}${card(31, 81, '6', '♠', BLACK)}
</svg>`;
