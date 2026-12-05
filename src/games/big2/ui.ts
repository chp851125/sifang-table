import type { Suit, SuitCard } from '../../core/cards';
import { toChipDelta } from '../../core/settlement';
import type { GameContext } from '../../ui/screen';
import { createCardTable, type TableSeat } from '../../ui/table';
import { createBig2AI } from './ai';
import { big2Engine as engine, isLegal, sameCard, type Big2Action, type Big2State, type ComboType } from './engine';
import './big2.css';

const HUMAN = 0;
const AI_DELAY = 700;
const NAMES = ['你', '電腦甲', '電腦乙', '電腦丙'];
const DIFFICULTY_LABEL = { easy: '簡單', normal: '普通', hard: '困難' };
const SUIT_LABEL: Record<Suit, string> = { spade: '♠', heart: '♥', club: '♣', diamond: '♦' };
const RANK_LABEL = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const TYPE_LABEL: Record<ComboType, string> = { single: '單張', pair: '對子', straight: '順子', fullhouse: '葫蘆', quads: '鐵支', sflush: '同花順' };

const cardName = ({ suit, rank }: SuitCard): string => `${SUIT_LABEL[suit]}${RANK_LABEL[rank - 1]}`;
const actionName = (action: Big2Action): string => (action.kind === 'pass' ? 'Pass' : `出 ${action.cards.map(cardName).join(' ')}`);

export function mountBig2(root: HTMLElement, { config, chips, onExit }: GameContext): void {
  const ai = createBig2AI();
  const unlimited = config.mode === 'unlimited';
  let bet = config.bet;
  let state: Big2State;
  let selected: number[] = [];
  let hintOn = config.hint;
  let hint: Big2Action | null = null;
  let message = '';
  let timer: number | undefined;

  root.innerHTML = `
    <main class="screen big2">
      <header class="topbar">
        <button type="button" class="btn" data-action="exit">← 回大廳</button>
        <h1>大老二</h1>
        <span class="chips">籌碼 <strong data-balance></strong></span>
      </header>
      <p class="muted" data-info></p>
      <p class="big2-status" role="status"></p>
      <div data-table></div>
      <label class="big2-hint"><input type="checkbox" data-hint${hintOn ? ' checked' : ''}> 提示（虛線框為推薦出牌）</label>
    </main>`;

  const find = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const draw = createCardTable(find('[data-table]'), { onCard: select, onAction: act });

  const isHumanTurn = (): boolean => !engine.isFinished(state) && engine.currentSeat(state) === HUMAN;
  const chosen = (): Big2Action => ({ kind: 'play', cards: selected.map((i) => state.hands[HUMAN][i]) });

  function turnText(): string {
    if (!isHumanTurn()) return `${NAMES[engine.currentSeat(state)]}思考中…`;
    let text = state.gone.length === 0 ? '你先出，首手須含 ♣3' : state.trick ? '輪到你跟牌' : '輪到你領出';
    if (selected.length > 0 && !isLegal(state, HUMAN, chosen())) text += '（選的牌不能出）';
    return hint ? `${text}（建議 ${actionName(hint)}）` : text;
  }

  function centerHtml(): string {
    const { trick } = state;
    const text = trick ? `待壓：${TYPE_LABEL[trick.combo.type]}<br><small>${NAMES[trick.seat]}出的牌</small>` : '自由出牌';
    return engine.isFinished(state) ? '' : `<span class="table-note big2-trick">${text}</span>`;
  }

  function seatView(seat: number): TableSeat {
    const done = engine.isFinished(state);
    const last = state.last[seat];
    return {
      name: NAMES[seat],
      count: state.hands[seat].length,
      active: !done && engine.currentSeat(state) === seat,
      cards: done ? state.hands[seat] : undefined,
      played: last?.kind === 'play' ? last.cards : [],
      note: last?.kind === 'pass' ? 'Pass' : undefined,
    };
  }

  function render(): void {
    const human = isHumanTurn();
    const done = engine.isFinished(state);
    const hand = state.hands[HUMAN];
    const canRestart = unlimited || !chips.isGameOver();
    const hinted = hint?.kind === 'play' ? hint.cards.map((card) => hand.findIndex((c) => sameCard(c, card))) : [];
    draw({
      seats: NAMES.map((_, seat) => seatView(seat)),
      hand,
      selected,
      hint: hinted,
      enabled: human,
      center: centerHtml(),
      actions: done
        ? [{ id: 'again', label: '再來一局', primary: true, disabled: !canRestart }]
        : [
            { id: 'play', label: '出牌', primary: true, disabled: !human || selected.length === 0 || !isLegal(state, HUMAN, chosen()) },
            { id: 'pass', label: 'Pass', disabled: !human || !isLegal(state, HUMAN, { kind: 'pass' }) },
            { id: 'clear', label: '取消選取', disabled: selected.length === 0 },
          ],
    });
    const { bomb, passLock, noTwoEnd, twoDouble } = state.options;
    const rules = [twoDouble && '剩 2 加倍', passLock && 'Pass 鎖定', bomb && '鐵支壓牌', noTwoEnd && '末手禁 2'].filter(Boolean);
    find('[data-info]').textContent = [`難度：${DIFFICULTY_LABEL[config.difficulty]}`, `底注 ${bet}`, ...rules].join('・');
    find('[data-balance]').textContent = unlimited ? '∞' : chips.balance.toLocaleString('zh-TW');
    find('.big2-status').textContent = message || turnText();
  }

  function finish(): void {
    const { unitScores } = engine.result(state);
    const delta = Math.round(toChipDelta(unitScores[HUMAN], bet));
    const before = chips.balance;
    chips.apply(delta);
    const winner = state.hands.findIndex((hand) => hand.length === 0);
    const actual = chips.balance - before;
    const change = unlimited || actual === 0 ? '籌碼不變' : `籌碼 ${actual > 0 ? '+' : ''}${actual}`;
    message = `${NAMES[winner]}獲勝（${change}）`;
    if (!unlimited && chips.isGameOver()) message += '　籌碼不足，遊戲結束。請回大廳按「重新開始」。';
  }

  /** 讓畫面先更新再讓 AI 運算 */
  function advance(): void {
    window.clearTimeout(timer);
    hint = null;
    if (engine.isFinished(state)) {
      selected = [];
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

  /** 非自己回合也可先選牌 */
  function select(index: number): void {
    selected = selected.includes(index) ? selected.filter((i) => i !== index) : [...selected, index];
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
    if (id === 'clear') {
      selected = [];
      render();
      return;
    }
    if (!isHumanTurn()) return;
    const action: Big2Action = id === 'pass' ? { kind: 'pass' } : chosen();
    if (!isLegal(state, HUMAN, action)) return;
    state = engine.applyAction(state, HUMAN, action);
    selected = [];
    advance();
  }

  function start(): void {
    message = '';
    selected = [];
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
