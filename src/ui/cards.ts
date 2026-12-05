import type { Card, Rank, Suit, SuitCard } from '../core/cards';
import './cards.css';

const SUIT_NAMES: Record<Suit, string> = { spade: '黑桃', heart: '紅心', diamond: '方塊', club: '梅花' };
const RANK_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

/** 花色圖形，以原點為中心、約 100×100 */
const SUIT_SHAPES: Record<Suit, string> = {
  spade: '<path d="M0-48C10-30 48-8 48 17C48 34 36 43 24 43C14 43 7 38 4 31C5 40 9 46 16 50H-16C-9 46-5 40-4 31C-7 38-14 43-24 43C-36 43-48 34-48 17C-48-8-10-30 0-48Z"/>',
  heart: '<path d="M0 46C-10 30-48 8-48-18C-48-35-36-46-23-46C-12-46-3-39 0-29C3-39 12-46 23-46C36-46 48-35 48-18C48 8 10 30 0 46Z"/>',
  diamond: '<path d="M0-50C10-33 25-16 40 0C25 16 10 33 0 50C-10 33-25 16-40 0C-25-16-10-33 0-50Z"/>',
  club: '<circle cy="-26" r="22"/><circle cx="-26" cy="12" r="22"/><circle cx="26" cy="12" r="22"/><path d="M-14-12H14L10 8L4 16C5 34 9 44 17 50H-17C-9 44-5 34-4 16L-10 8Z"/>',
};

const L = 82;
const C = 125;
const R = 168;
const sides = (...rows: number[]): [number, number][] => rows.flatMap((y): [number, number][] => [[L, y], [R, y]]);
const middle = (...rows: number[]): [number, number][] => rows.map((y) => [C, y]);
const FOUR_ROWS = [78, 143, 207, 272];

/** 2–10 依真實撲克牌的點位排列 */
const PIPS: Record<number, [number, number][]> = {
  2: middle(78, 272),
  3: middle(78, 175, 272),
  4: sides(78, 272),
  5: [...sides(78, 272), ...middle(175)],
  6: sides(78, 175, 272),
  7: [...sides(78, 175, 272), ...middle(126)],
  8: [...sides(78, 175, 272), ...middle(126, 224)],
  9: [...sides(...FOUR_ROWS), ...middle(175)],
  10: [...sides(...FOUR_ROWS), ...middle(110, 240)],
};

const pip = (suit: Suit, x: number, y: number, size: number, flip = false): string =>
  `<g transform="translate(${x} ${y}) scale(${size / 100})${flip ? ' rotate(180)' : ''}">${SUIT_SHAPES[suit]}</g>`;

/** 上半部畫一次，旋轉 180 度成為下半部 */
const mirrored = (half: string): string => `${half}<g transform="rotate(180 125 175)">${half}</g>`;

const face = (label: string, tone: string, body: string): string =>
  `<svg class="card ${tone}" viewBox="0 0 250 350" role="img" aria-label="${label}"><rect class="card-face" x="2" y="2" width="246" height="346" rx="16"/>${body}</svg>`;

const EYES = '<g class="card-ink-fill"><circle cx="115" cy="100" r="2.8"/><circle cx="135" cy="100" r="2.8"/></g><path class="card-line" d="M109 93q6-4 11 0M130 93q5-4 11 0M125 101l-3 12h5"/>';
const head = `<ellipse class="card-skin" cx="125" cy="103" rx="24" ry="29"/>${EYES}`;

const robe = '<path class="card-main" d="M60 175L66 148Q74 132 101 127L125 140L149 127Q176 132 184 148L190 175Z"/>'
  + '<path class="card-gold" d="M101 127L125 140L149 127L146 142L125 175L104 142Z"/>'
  + '<path class="card-alt" d="M117 148L125 142L133 148L125 168Z"/>'
  + '<path class="card-alt" d="M70 150L88 138L98 175H76ZM180 150L162 138L152 175H174Z"/>';

const PORTRAITS: Record<11 | 12 | 13, string> = {
  // J：羽毛軟帽與長戟
  11: `${robe}`
    + '<path class="card-gold" d="M178 52h5v123h-5z"/><path class="card-steel" d="M180 44L189 64L183 62Q198 70 192 88Q188 76 178 78V62L171 64Z"/>'
    + '<path class="card-hair" d="M98 88Q90 122 104 130L110 112ZM152 88Q160 122 146 130L140 112Z"/>'
    + head
    + '<path class="card-line" d="M117 120q8 4 16 0"/>'
    + '<path class="card-alt" d="M95 86Q94 58 128 60Q160 62 157 86Q126 76 95 86Z"/><path class="card-gold" d="M97 80Q126 71 155 80L156 87Q126 77 96 87Z"/>'
    + '<path class="card-main" d="M110 64Q101 40 83 46Q93 50 94 60Q101 57 102 68Q106 67 110 71Z"/>',
  // Q：長髮、后冠與手持花朵
  12: '<path class="card-hair" d="M96 84Q80 120 88 150H108L112 110ZM154 84Q170 120 162 150H142L138 110Z"/>'
    + robe + head
    + '<path class="card-red" d="M119 119q6-4 12 0q-6 6-12 0Z"/>'
    + '<path class="card-gold" d="M99 80L96 58L110 69L117 52L125 66L133 52L140 69L154 58L151 80Q125 70 99 80Z"/>'
    + '<g class="card-alt"><circle cx="96" cy="56" r="4"/><circle cx="117" cy="50" r="4"/><circle cx="133" cy="50" r="4"/><circle cx="154" cy="56" r="4"/></g>'
    + '<path class="card-stem" d="M72 175Q68 145 74 116"/><g class="card-red"><circle cx="74" cy="104" r="7"/><circle cx="64" cy="112" r="7"/><circle cx="84" cy="112" r="7"/><circle cx="68" cy="122" r="7"/><circle cx="80" cy="122" r="7"/></g><circle class="card-gold" cx="74" cy="114" r="6"/>',
  // K：王冠、鬍鬚與寶劍
  13: '<path class="card-steel" d="M174 56L180 44L186 56V138H174Z"/><path class="card-gold" d="M164 138h32v8h-32zM176 146h8v29h-8z"/>'
    + '<path class="card-hair" d="M99 86Q86 112 98 130L108 108ZM151 86Q164 112 152 130L142 108Z"/>'
    + robe + head
    + '<path class="card-hair" d="M101 108Q104 146 125 154Q146 146 149 108Q140 122 133 115Q125 111 117 115Q110 122 101 108Z"/><path class="card-line" d="M118 123q7 3 14 0"/>'
    + '<path class="card-gold" d="M97 80L94 50L110 64L125 44L140 64L156 50L153 80Z"/><path class="card-main" d="M97 74h56v8H97z"/>'
    + '<g class="card-alt"><circle cx="110" cy="72" r="3"/><circle cx="125" cy="64" r="5"/><circle cx="140" cy="72" r="3"/></g>',
};

const corner = (suit: Suit, rank: Rank): string => {
  const label = RANK_LABELS[rank - 1];
  return `<text class="card-rank${rank === 10 ? ' card-rank-ten' : ''}" x="25" y="43">${label}</text>${pip(suit, 25, 64, 28)}`;
};

function center({ suit, rank }: SuitCard): string {
  if (rank === 1) {
    return suit === 'spade'
      ? `<circle class="card-ring" cx="125" cy="175" r="76"/><circle class="card-ring" cx="125" cy="175" r="68"/>${pip(suit, 125, 175, 104)}`
      : pip(suit, 125, 175, 90);
  }
  if (rank <= 10) return PIPS[rank].map(([x, y]) => pip(suit, x, y, 40, y > 175)).join('');
  const half = `${PORTRAITS[rank as 11 | 12 | 13]}${pip(suit, 66, 59, 22)}`;
  return `<rect class="card-panel" x="48" y="38" width="154" height="274"/>${mirrored(half)}<path class="card-line" d="M48 175H202"/><rect class="card-frame" x="48" y="38" width="154" height="274"/>`;
}

function jokerSvg(kind: 'big' | 'small'): string {
  const name = kind === 'big' ? '大王' : '小王';
  const index = `<text class="card-joker-index" x="25" y="42">${name[0]}</text><text class="card-joker-index" x="25" y="74">王</text>`;
  const jester = '<path class="card-main" d="M125 150Q100 92 58 118Q92 124 92 172H158Q158 124 192 118Q150 92 125 150Z"/>'
    + '<path class="card-alt" d="M104 172Q96 96 125 72Q154 96 146 172Z"/>'
    + '<g class="card-gold"><circle cx="58" cy="118" r="9"/><circle cx="192" cy="118" r="9"/><circle cx="125" cy="70" r="9"/><path d="M90 168h70v14H90z"/></g>'
    + '<ellipse class="card-skin" cx="125" cy="212" rx="31" ry="32"/>'
    + '<g class="card-ink-fill"><circle cx="113" cy="205" r="3.5"/><circle cx="137" cy="205" r="3.5"/></g><circle class="card-red" cx="125" cy="217" r="6"/><path class="card-line" d="M108 227q17 17 34 0"/>'
    + '<path class="card-gold" d="M90 240L104 264L114 248L125 270L136 248L146 264L160 240Q125 258 90 240Z"/>';
  return face(name, kind === 'big' ? 'card-warm' : 'card-cool', `${mirrored(index)}${jester}`);
}

/** 撲克牌正面 */
export function cardSvg(card: Card): string {
  if ('joker' in card) return jokerSvg(card.joker);
  const { suit, rank } = card;
  const tone = suit === 'heart' || suit === 'diamond' ? 'card-warm' : 'card-cool';
  return face(`${SUIT_NAMES[suit]}${RANK_LABELS[rank - 1]}`, tone, `${center(card)}${mirrored(corner(suit, rank))}`);
}

/** 桌面排列用的大字牌面，縮小後仍清楚 */
export function cardIndexSvg({ suit, rank }: SuitCard): string {
  const tone = suit === 'heart' || suit === 'diamond' ? 'card-warm' : 'card-cool';
  const label = RANK_LABELS[rank - 1];
  return face(`${SUIT_NAMES[suit]}${label}`, tone, `<text class="card-big-rank${rank === 10 ? ' card-big-ten' : ''}" x="125" y="160">${label}</text>${pip(suit, 125, 255, 130)}`);
}

const lattice = [0, 1, 2, 3, 4, 5, 6]
  .flatMap((row) => [0, 1, 2, 3, 4].map((col) => pip('diamond', 53 + col * 36, 49 + row * 42, 26)))
  .join('');

/** 撲克牌背面 */
export function cardBackSvg(): string {
  return '<svg class="card card-back" viewBox="0 0 250 350" role="img" aria-label="牌背"><rect class="card-face" x="2" y="2" width="246" height="346" rx="16"/>'
    + `<rect class="card-back-field" x="16" y="16" width="218" height="318" rx="8"/><g class="card-back-lattice">${lattice}</g>`
    + '<rect class="card-frame" x="24" y="24" width="202" height="302" rx="5"/><circle class="card-back-medal" cx="125" cy="175" r="42"/>'
    + `<g class="card-back-emblem">${pip('spade', 125, 157, 24)}${pip('heart', 143, 175, 24)}${pip('club', 125, 193, 24)}${pip('diamond', 107, 175, 24)}</g></svg>`;
}
