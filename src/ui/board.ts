import './board.css';

const NS = 'http://www.w3.org/2000/svg';
const GAP = 40;

function el(name: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

export interface PointBoardView {
  /** 每個交叉點的棋子：0 空、1 黑、2 白 */
  stones: readonly number[];
  last: number | null;
  hint: number | null;
  highlight: readonly number[];
  blocked: readonly number[];
  enabled: boolean;
}

export interface PointBoardOptions {
  size: number;
  /** 星位索引 */
  stars: readonly number[];
  onSelect(index: number): void;
}

/** 交叉點落子的正方形棋盤；回傳重繪函式 */
export function createPointBoard(container: HTMLElement, options: PointBoardOptions): (view: PointBoardView) => void {
  const { size } = options;
  const total = size * GAP;
  const px = (index: number): number => (index % size) * GAP + GAP / 2;
  const py = (index: number): number => Math.floor(index / size) * GAP + GAP / 2;

  const circle = (index: number, r: number, className: string): SVGElement => el('circle', { cx: px(index), cy: py(index), r, class: className });

  const svg = el('svg', { viewBox: `0 0 ${total} ${total}`, class: 'board', role: 'img', 'aria-label': '棋盤' });
  const first = GAP / 2;
  const end = total - GAP / 2;
  for (let i = 0; i < size; i++) {
    const at = i * GAP + GAP / 2;
    svg.append(el('line', { x1: first, y1: at, x2: end, y2: at, class: 'board-line' }));
    svg.append(el('line', { x1: at, y1: first, x2: at, y2: end, class: 'board-line' }));
  }
  for (const star of options.stars) svg.append(circle(star, 4, 'board-star'));

  const layer = el('g', {});
  const targets = el('g', {});
  for (let index = 0; index < size * size; index++) {
    targets.append(el('rect', { x: px(index) - GAP / 2, y: py(index) - GAP / 2, width: GAP, height: GAP, class: 'board-target', 'data-index': index }));
  }
  svg.append(layer, targets);
  svg.addEventListener('click', (event) => {
    const index = (event.target as Element).getAttribute('data-index');
    if (index !== null) options.onSelect(Number(index));
  });
  container.replaceChildren(svg);

  return (view) => {
    const nodes: SVGElement[] = [];
    view.stones.forEach((stone, index) => {
      if (stone !== 0) nodes.push(circle(index, 17, stone === 1 ? 'stone stone-black' : 'stone stone-white'));
    });
    for (const index of view.blocked) {
      nodes.push(el('path', { d: `M${px(index) - 7} ${py(index) - 7}l14 14m0-14l-14 14`, class: 'board-blocked' }));
    }
    for (const index of view.highlight) nodes.push(circle(index, 17, 'board-highlight'));
    if (view.last !== null) nodes.push(circle(view.last, 5, 'board-last'));
    if (view.hint !== null) nodes.push(circle(view.hint, 15, 'board-hint'));
    layer.replaceChildren(...nodes);
    svg.classList.toggle('board-enabled', view.enabled);
  };
}

export interface CellBoardView {
  /** 每格的棋子：0 空、1 黑、2 白 */
  stones: readonly number[];
  last: number | null;
  hint: number | null;
  /** 可落子的格子 */
  legal: readonly number[];
  enabled: boolean;
}

export interface CellBoardOptions {
  size: number;
  onSelect(index: number): void;
}

/** 格內落子的正方形綠絨棋盤；回傳重繪函式 */
export function createCellBoard(container: HTMLElement, options: CellBoardOptions): (view: CellBoardView) => void {
  const { size } = options;
  const total = size * GAP;
  const circle = (index: number, r: number, className: string): SVGElement =>
    el('circle', { cx: (index % size) * GAP + GAP / 2, cy: Math.floor(index / size) * GAP + GAP / 2, r, class: className });

  const svg = el('svg', { viewBox: `0 0 ${total} ${total}`, class: 'board board-cells', role: 'img', 'aria-label': '棋盤' });
  for (let i = 0; i <= size; i++) {
    svg.append(el('line', { x1: 0, y1: i * GAP, x2: total, y2: i * GAP, class: 'board-line' }));
    svg.append(el('line', { x1: i * GAP, y1: 0, x2: i * GAP, y2: total, class: 'board-line' }));
  }

  const layer = el('g', {});
  const targets = el('g', {});
  for (let index = 0; index < size * size; index++) {
    targets.append(el('rect', { x: (index % size) * GAP, y: Math.floor(index / size) * GAP, width: GAP, height: GAP, class: 'board-target', 'data-index': index }));
  }
  svg.append(layer, targets);
  svg.addEventListener('click', (event) => {
    const index = (event.target as Element).getAttribute('data-index');
    if (index !== null) options.onSelect(Number(index));
  });
  container.replaceChildren(svg);

  return (view) => {
    const nodes: SVGElement[] = [];
    view.stones.forEach((stone, index) => {
      if (stone !== 0) nodes.push(circle(index, 16, stone === 1 ? 'stone stone-black' : 'stone stone-white'));
    });
    for (const index of view.legal) nodes.push(circle(index, 5, 'board-legal'));
    if (view.last !== null) nodes.push(circle(view.last, 4, 'board-last'));
    if (view.hint !== null) nodes.push(circle(view.hint, 15, 'board-hint board-hint-cell'));
    layer.replaceChildren(...nodes);
    svg.classList.toggle('board-enabled', view.enabled);
  };
}
