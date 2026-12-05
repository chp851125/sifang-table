const lines =
  [50, 62, 74, 86, 98, 110].map((y) => `<path d="M12 ${y}H72"/>`).join('') +
  [12, 24, 36, 48, 60, 72].map((x) => `<path d="M${x} 50V74M${x} 86V110"/>`).join('');

const piece = (x: number, y: number, char: string, color: string): string =>
  `<circle cx="${x}" cy="${y + 1.5}" r="12" fill="var(--wood-dark)"/>
  <circle cx="${x}" cy="${y}" r="12" fill="var(--ivory)" stroke="var(--wood)"/>
  <circle cx="${x}" cy="${y}" r="9.5" fill="none" stroke="var(--${color})"/>
  <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="13" font-weight="700" fill="var(--${color})">${char}</text>`;

export const xiangqiCover = `<svg viewBox="0 0 84 120" aria-hidden="true">
  <rect width="84" height="120" fill="var(--wood)"/>
  <rect x="4" y="4" width="76" height="112" fill="none" stroke="var(--brass)" stroke-width="2"/>
  <text x="42" y="30" text-anchor="middle" font-size="17" font-weight="700" fill="var(--ivory)">中國象棋</text>
  <rect x="8" y="46" width="68" height="68" fill="var(--board)"/>
  <g stroke="var(--wood-dark)" stroke-width="1" fill="none">${lines}<path d="M12 74V86M72 74V86"/></g>
  ${piece(30, 64, '將', 'stone-black')}${piece(54, 96, '帥', 'mark')}
</svg>`;
