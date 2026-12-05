import type { Suit, SuitCard } from '../../core/cards';
import { toChipDelta } from '../../core/settlement';
import { cardIndexSvg } from '../../ui/cards';
import type { GameContext } from '../../ui/screen';
import { createCardTable, type TableSeat } from '../../ui/table';
import { createSevensAI } from './ai';
import { coveredPoints, isPlayable, isSealed, sameCard, sevensEngine as engine, SUITS, winners, type SevensAction, type SevensState } from './engine';
import './sevens.css';

const HUMAN = 0;
const AI_DELAY = 700;
const NAMES = ['你', '電腦甲', '電腦乙', '電腦丙'];
const DIFFICULTY_LABEL = { easy: '簡單', normal: '普通', hard: '困難' };
const SUIT_LABEL: Record<Suit, string> = { spade: '♠', heart: '♥', club: '♣', diamond: '♦' };
const RANK_LABEL = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const cardName = ({ suit, rank }: SuitCard): string => `${SUIT_LABEL[suit]}${RANK_LABEL[rank - 1]}`;

/** 各花色一列，依 A–K 排在固定位置（窄螢幕改為直欄） */
function boardHtml(state: SevensState): string {
  const rows = SUITS.map((suit) => {
    const lane = state.lanes[suit];
    const ranks = lane ? Array.from({ length: lane.high - lane.low + 1 }, (_, i) => lane.low + i) : [];
    const cards = ranks.map((value) => {
      const card = { suit, rank: value as SuitCard['rank'] };
      const latest = state.last.some((a) => a?.kind === 'play' && sameCard(a.card, card));
      return `<span class="sevens-card${latest ? ' sevens-latest' : ''}" style="--i:${value - 1}">${cardIndexSvg(card)}</span>`;
    });
    const empty = lane ? '' : `<span class="sevens-card sevens-empty" style="--i:6">${SUIT_LABEL[suit]}</span>`;
    const sealed = isSealed(state, suit) ? '<span class="sevens-sealed">封</span>' : '';
    return `<div class="sevens-row">${empty}${cards.join('')}${sealed}</div>`;
  });
  return `<div class="sevens-board">${rows.join('')}</div>`;
}

export function mountSevens(root: HTMLElement, { config, chips, onExit }: GameContext): void {
  const ai = createSevensAI();
  const unlimited = config.mode === 'unlimited';
  let bet = config.bet;
  let state: SevensState;
  let selected: number | null = null;
  let hintOn = config.hint;
  let hint: SevensAction | null = null;
  let message = '';
  let timer: number | undefined;

  root.innerHTML = `
    <main class="screen sevens">
      <header class="topbar">
        <button type="button" class="btn" data-action="exit">← 回大廳</button>
        <h1>排七</h1>
        <span class="chips">籌碼 <strong data-balance></strong></span>
      </header>
      <p class="muted" data-info></p>
      <p class="sevens-status" role="status"></p>
      <div data-table></div>
      <label class="sevens-hint"><input type="checkbox" data-hint${hintOn ? ' checked' : ''}> 提示（虛線框為推薦出牌）・手牌往上拖曳即可出牌</label>
    </main>`;

  const find = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const draw = createCardTable(find('[data-table]'), { onCard: select, onAction: act, onDragUp: playCard });

  const isHumanTurn = (): boolean => !engine.isFinished(state) && engine.currentSeat(state) === HUMAN;
  const mustCover = (): boolean => !state.hands[HUMAN].some((card) => isPlayable(state, card));

  function turnText(): string {
    if (!isHumanTurn()) return `${NAMES[engine.currentSeat(state)]}思考中…`;
    const text = mustCover() ? '無牌可出，請選一張蓋下' : '輪到你出牌';
    return hint ? `${text}（建議${hint.kind === 'play' ? '出' : '蓋'} ${cardName(hint.card)}）` : text;
  }

  function seatView(seat: number): TableSeat {
    const done = engine.isFinished(state);
    const covered = state.covered[seat];
    const last = state.last[seat];
    const points = `（${coveredPoints(covered)} 點）`;
    const lastText = !last ? '' : last.kind === 'play' ? `・出 ${cardName(last.card)}` : '・蓋牌';
    return {
      name: NAMES[seat],
      count: state.hands[seat].length,
      info: done ? `蓋 ${covered.length} 張${points}` : `蓋 ${covered.length} 張${seat === HUMAN ? points : ''}${lastText}`,
      active: !done && engine.currentSeat(state) === seat,
      // 結算時攤開各家蓋牌
      cards: done ? covered : undefined,
    };
  }

  function render(): void {
    const human = isHumanTurn();
    const done = engine.isFinished(state);
    const hand = done ? state.covered[HUMAN] : state.hands[HUMAN];
    const indexOf = (card: SuitCard): number => hand.findIndex((c) => sameCard(c, card));
    const cover = human && mustCover();
    const canRestart = unlimited || !chips.isGameOver();
    draw({
      seats: NAMES.map((_, seat) => seatView(seat)),
      hand,
      selected: selected === null ? [] : [selected],
      hint: hint ? [indexOf(hint.card)] : [],
      blocked: human && !cover ? hand.flatMap((card, i) => (isPlayable(state, card) ? [] : [i])) : [],
      enabled: human,
      center: boardHtml(state),
      fullCenter: true,
      actions: done
        ? [{ id: 'again', label: '再來一局', primary: true, disabled: !canRestart }]
        : [{ id: 'confirm', label: cover ? '蓋牌' : '出牌', primary: true, disabled: !human || selected === null }],
    });
    find('[data-info]').textContent = `難度：${DIFFICULTY_LABEL[config.difficulty]}・底注 ${bet}${state.seal ? '・封門' : ''}`;
    find('[data-balance]').textContent = unlimited ? '∞' : chips.balance.toLocaleString('zh-TW');
    find('.sevens-status').textContent = message || turnText();
  }

  function finish(): void {
    const delta = Math.round(toChipDelta(engine.result(state).unitScores[HUMAN], bet));
    chips.apply(delta);
    const { seats, allCover } = winners(state);
    const names = seats.map((seat) => NAMES[seat]).join('、');
    const change = unlimited || delta === 0 ? '籌碼不變' : `籌碼 ${delta > 0 ? '+' : ''}${delta}`;
    message = `${allCover ? `${names}全蓋反勝，加倍！` : `${names}獲勝`}（${change}）`;
    if (!unlimited && chips.isGameOver()) message += '　籌碼不足，遊戲結束。請回大廳按「重新開始」。';
  }

  /** 讓畫面先更新再讓 AI 運算 */
  function advance(): void {
    window.clearTimeout(timer);
    hint = null;
    selected = null;
    if (engine.isFinished(state)) {
      finish();
      render();
      return;
    }
    render();
    const seat = engine.currentSeat(state);
    if (seat !== HUMAN) {
      timer = window.setTimeout(() => {
        state = engine.applyAction(state, seat, ai.chooseAction(state, seat, config.difficulty));
        advance();
      }, AI_DELAY);
    } else if (hintOn) {
      timer = window.setTimeout(showHint, 50);
    }
  }

  function showHint(): void {
    if (!isHumanTurn()) return;
    hint = ai.chooseAction(state, HUMAN, 'hard');
    render();
  }

  function select(index: number): void {
    if (!isHumanTurn()) return;
    selected = selected === index ? null : index;
    render();
  }

  function act(id: string): void {
    if (id === 'again') {
      const next = chips.resolveBet(config.bet, config.difficulty);
      if (!unlimited && next === null) return;
      if (!unlimited) bet = next!;
      start();
      return;
    }
    if (selected !== null) playCard(selected);
  }

  /** 打出手牌；無牌可出時為蓋牌 */
  function playCard(index: number): void {
    if (!isHumanTurn()) return;
    const card = state.hands[HUMAN][index];
    const action = engine.legalActions(state, HUMAN).find((a) => sameCard(a.card, card));
    if (!action) return;
    state = engine.applyAction(state, HUMAN, action);
    advance();
  }

  function start(): void {
    message = '';
    state = engine.createInitialState(config);
    advance();
  }

  find<HTMLInputElement>('[data-hint]').addEventListener('change', (event) => {
    hintOn = (event.target as HTMLInputElement).checked;
    if (!isHumanTurn()) return;
    window.clearTimeout(timer);
    hint = null;
    if (hintOn) showHint();
    else render();
  });
  find('[data-action="exit"]').addEventListener('click', () => {
    window.clearTimeout(timer);
    onExit();
  });
  start();
}
