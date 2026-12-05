import type { Card } from '../core/cards';
import { cardBackSvg, cardSvg } from './cards';
import './table.css';

export interface TableSeat {
  name: string;
  /** 手牌張數（電腦座位顯示牌背用） */
  count: number;
  /** 附註，例如得分 */
  info?: string;
  /** 輪到此座位 */
  active?: boolean;
  /** 提供時電腦座位亮牌（觀戰、結算） */
  cards?: readonly Card[];
  /** 出牌區：本輪打出的牌 */
  played?: readonly Card[];
  /** 出牌區文字，例如「不要」 */
  note?: string;
}

export interface TableAction {
  id: string;
  label: string;
  primary?: boolean;
  disabled?: boolean;
}

export interface TableView {
  /** 座位 0 = 玩家（下方），其餘依出牌順序逆時針排列 */
  seats: readonly TableSeat[];
  hand: readonly Card[];
  selected?: readonly number[];
  hint?: readonly number[];
  /** 目前不可出的手牌 */
  blocked?: readonly number[];
  enabled: boolean;
  /** 桌面中央的遊戲自訂內容（HTML） */
  center?: string;
  /** center 佔滿中央區域，不顯示各座位出牌區 */
  fullCenter?: boolean;
  actions?: readonly TableAction[];
}

export interface TableOptions {
  onCard(index: number): void;
  onAction(id: string): void;
  /** 提供時可將手牌往上拖曳直接出牌 */
  onDragUp?(index: number): void;
}

/** 往上拖超過此距離（px）放開即出牌 */
const DRAG_DISTANCE = 40;

function enableDragUp(table: HTMLElement, onDragUp: (index: number) => void): void {
  let drag: { card: HTMLButtonElement; id: number; x: number; y: number; moved: boolean } | null = null;
  let swallowClick = false;

  table.addEventListener('pointerdown', (event) => {
    const card = (event.target as Element).closest<HTMLButtonElement>('[data-card]');
    if (!card || card.disabled || event.button !== 0) return;
    drag = { card, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    card.setPointerCapture(event.pointerId);
  });
  table.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.moved ||= Math.hypot(dx, dy) > 8;
    if (!drag.moved) return;
    drag.card.classList.add('table-card-dragging');
    drag.card.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return;
    const { card, y, moved } = drag;
    drag = null;
    card.classList.remove('table-card-dragging');
    card.style.transform = '';
    if (!moved) return;
    // 拖曳放開後瀏覽器仍會送出 click，需略過
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false));
    if (event.type === 'pointerup' && y - event.clientY > DRAG_DISTANCE) onDragUp(Number(card.dataset.card));
  };
  table.addEventListener('pointerup', end);
  table.addEventListener('pointercancel', end);
  table.addEventListener(
    'click',
    (event) => {
      if (swallowClick) event.stopImmediatePropagation();
    },
    true,
  );
}

const POSITIONS: Record<number, string[]> = {
  3: ['bottom', 'right', 'left'],
  4: ['bottom', 'right', 'top', 'left'],
};

const slot = (content: string): string => `<span class="table-slot">${content}</span>`;

const fan = (cards: readonly string[]): string => `<div class="table-fan">${cards.map(slot).join('')}</div>`;

const nameplate = ({ name, count, info, active }: TableSeat): string =>
  `<div class="table-name${active ? ' table-name-active' : ''}"${active ? ' aria-current="true"' : ''}><strong>${name}</strong><span class="table-info">${[`${count} 張`, ...(info?.split('・') ?? [])].map((part) => `<span>${part}</span>`).join('')}</span></div>`;

function opponent(seat: TableSeat, position: string): string {
  const cards = seat.cards ? seat.cards.map(cardSvg) : Array<string>(seat.count).fill(cardBackSvg());
  return `<div class="table-seat table-at-${position}">${nameplate(seat)}${fan(cards)}</div>`;
}

function playArea(seat: TableSeat, position: string): string {
  const note = seat.note ? `<span class="table-note">${seat.note}</span>` : '';
  return `<div class="table-play table-at-${position}">${seat.played?.length ? fan(seat.played.map(cardSvg)) : note}</div>`;
}

function handHtml(view: TableView): string {
  const cards = view.hand.map((card, index) => {
    const selected = view.selected?.includes(index) ?? false;
    const classes = ['table-slot', 'table-card'];
    if (selected) classes.push('table-card-selected');
    if (view.hint?.includes(index)) classes.push('table-card-hint');
    const blocked = view.blocked?.includes(index) ?? false;
    if (blocked) classes.push('table-card-blocked');
    const disabled = !view.enabled || blocked ? ' disabled' : '';
    return `<button type="button" class="${classes.join(' ')}" data-card="${index}" aria-pressed="${selected}"${disabled}>${cardSvg(card)}</button>`;
  });
  return `<div class="table-fan table-hand">${cards.join('')}</div>`;
}

function actionsHtml(actions: readonly TableAction[]): string {
  return actions
    .map(({ id, label, primary, disabled }) => `<button type="button" class="btn${primary ? ' btn-primary' : ''}" data-table-action="${id}"${disabled ? ' disabled' : ''}>${label}</button>`)
    .join('');
}

/** 3 或 4 人牌桌；回傳重繪函式 */
export function createCardTable(container: HTMLElement, options: TableOptions): (view: TableView) => void {
  const table = document.createElement('div');
  table.className = 'card-table';
  if (options.onDragUp) {
    table.classList.add('card-table-drag');
    enableDragUp(table, options.onDragUp);
  }
  table.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    const { card, tableAction } = button.dataset;
    if (card !== undefined) options.onCard(Number(card));
    else if (tableAction !== undefined) options.onAction(tableAction);
  });
  container.replaceChildren(table);

  return (view) => {
    const positions = POSITIONS[view.seats.length];
    const [me, ...others] = view.seats;
    const focused = table.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    const refocus = focused?.dataset.card !== undefined
      ? `[data-card="${focused.dataset.card}"]`
      : focused?.dataset.tableAction !== undefined ? `[data-table-action="${focused.dataset.tableAction}"]` : null;

    table.innerHTML = `<div class="table-felt wood-frame">
        ${others.map((seat, i) => opponent(seat, positions[i + 1])).join('')}
        <div class="table-center${view.fullCenter ? ' table-center-full' : ''}">
          ${view.fullCenter ? '' : view.seats.map((seat, i) => playArea(seat, positions[i])).join('')}
          <div class="table-middle">${view.center ?? ''}</div>
        </div>
        <div class="table-seat table-at-bottom">${handHtml(view)}${nameplate(me)}</div>
      </div>
      <div class="table-actions">${actionsHtml(view.actions ?? [])}</div>`;

    if (refocus) table.querySelector<HTMLElement>(refocus)?.focus();
  };
}
