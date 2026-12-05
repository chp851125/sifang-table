import { toChipDelta } from '../../core/settlement';
import { createXiangqiBoard, type XiangqiPiece } from '../../ui/board';
import type { GameContext } from '../../ui/screen';
import { createXiangqiAI } from './ai';
import { KING, moveFrom, moveTo, RED, seatSide, xiangqiEngine as engine, type EndReason, type XiangqiState } from './engine';

const HUMAN = 0;
const AI_DELAY = 500;
const DIFFICULTY_LABEL = { easy: '簡單', normal: '普通', hard: '困難' };
/** 依兵種索引 */
const RED_CHARS = ['', '帥', '仕', '相', '傌', '俥', '炮', '兵'];
const BLACK_CHARS = ['', '將', '士', '象', '馬', '車', '砲', '卒'];
const REASON_LABEL: Record<EndReason, string> = {
  checkmate: '將死',
  stalemate: '困斃',
  perpetual: '長將判負',
  repetition: '重複局面',
  quiet: '六十回合無吃子',
  material: '雙方皆無攻擊子力',
};

const pieceView = (piece: number): XiangqiPiece | null =>
  piece === 0 ? null : { char: (piece > 0 ? RED_CHARS : BLACK_CHARS)[Math.abs(piece)], red: piece > 0 };

export function mountXiangqi(root: HTMLElement, { config, chips, onExit }: GameContext): void {
  const ai = createXiangqiAI();
  const unlimited = config.mode === 'unlimited';
  let bet = config.bet;
  let state: XiangqiState;
  let selected: number | null = null;
  let hintOn = config.hint;
  let hint: number | null = null;
  let message = '';
  let timer: number | undefined;

  root.innerHTML = `
    <main class="screen">
      <header class="topbar">
        <button type="button" class="btn" data-action="exit">← 回大廳</button>
        <h1>中國象棋</h1>
        <span class="chips">籌碼 <strong data-balance></strong></span>
      </header>
      <div class="board-game board-tall">
        <p class="muted" data-info></p>
        <p class="status" role="status"></p>
        <div class="board-frame wood-frame" data-board></div>
        <p class="muted" data-hint-text></p>
        <div class="board-actions">
          <label><input type="checkbox" data-hint${hintOn ? ' checked' : ''}> 提示（虛線圈為推薦走法）</label>
          <button type="button" class="btn btn-primary" data-action="again" hidden>再來一局</button>
        </div>
      </div>
    </main>`;

  const find = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const again = find<HTMLButtonElement>('[data-action="again"]');
  const draw = createXiangqiBoard(find('[data-board]'), select);

  const isHumanTurn = (): boolean => !engine.isFinished(state) && engine.currentSeat(state) === HUMAN;

  const movesFrom = (from: number): number[] => engine.legalActions(state, HUMAN).filter((m) => moveFrom(m) === from);

  const endpoints = (move: number | null): number[] => (move === null ? [] : [moveFrom(move), moveTo(move)]);

  function turnText(): string {
    const check = state.check ? '將軍！' : '';
    return check + (isHumanTurn() ? '輪到你走' : '電腦思考中…');
  }

  function render(): void {
    const human = isHumanTurn();
    draw({
      pieces: state.board.map(pieceView),
      selected,
      targets: selected === null ? [] : movesFrom(selected).map(moveTo),
      last: endpoints(state.lastMove),
      hint: endpoints(hint),
      check: state.check ? state.board.indexOf(KING * state.toMove) : null,
      enabled: human,
      flipped: seatSide(state, HUMAN) !== RED,
    });
    const color = seatSide(state, HUMAN) === RED ? '紅方（先手）' : '黑方（後手）';
    find('[data-info]').textContent = `難度：${DIFFICULTY_LABEL[config.difficulty]}・底注 ${bet}・你執${color}`;
    find('[data-balance]').textContent = unlimited ? '∞' : chips.balance.toLocaleString('zh-TW');
    find('.status').textContent = message || turnText();
    find('[data-hint-text]').textContent =
      hint === null ? '' : `推薦：${pieceView(state.board[moveFrom(hint)])!.char}${state.board[moveTo(hint)] === 0 ? ' 移動到虛線圈位置' : ` 吃 ${pieceView(state.board[moveTo(hint)])!.char}`}`;
    again.hidden = !engine.isFinished(state);
  }

  function finish(): void {
    const score = engine.result(state).unitScores[HUMAN];
    const delta = toChipDelta(score, bet);
    chips.apply(delta);
    const outcome = score > 0 ? '你贏了！' : score < 0 ? '電腦獲勝' : '和局';
    const change = unlimited || delta === 0 ? '籌碼不變' : `籌碼 ${delta > 0 ? '+' : ''}${delta}`;
    message = `${REASON_LABEL[state.reason!]}，${outcome}（${change}）`;
    if (!unlimited && chips.isGameOver()) message += '　籌碼不足，遊戲結束。請回大廳按「重新開始」。';
    again.disabled = !unlimited && chips.isGameOver();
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
      timer = window.setTimeout(showHint, 100);
    }
  }

  function showHint(): void {
    if (!isHumanTurn()) return;
    hint = ai.chooseAction(state, HUMAN, 'hard');
    render();
  }

  /** 點自己的棋子選取，再點目標位置走子 */
  function select(index: number): void {
    if (!isHumanTurn()) return;
    const move = selected === null ? undefined : movesFrom(selected).find((m) => moveTo(m) === index);
    if (move !== undefined) {
      state = engine.applyAction(state, HUMAN, move);
      advance();
      return;
    }
    selected = index !== selected && movesFrom(index).length > 0 ? index : null;
    render();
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
  again.addEventListener('click', () => {
    const next = chips.resolveBet(config.bet, config.difficulty);
    if (!unlimited && next === null) return;
    if (!unlimited) bet = next!;
    start();
  });
  find('[data-action="exit"]').addEventListener('click', () => {
    window.clearTimeout(timer);
    onExit();
  });
  start();
}
