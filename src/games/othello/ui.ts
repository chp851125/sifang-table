import { toChipDelta } from '../../core/settlement';
import { createCellBoard } from '../../ui/board';
import type { GameContext } from '../../ui/screen';
import { createOthelloAI } from './ai';
import { BLACK, countDiscs, othelloEngine as engine, seatColor, WHITE, type OthelloState } from './engine';
import { BOARD_SIZE } from './rules';

const HUMAN = 0;
const AI_DELAY = 600;
const DIFFICULTY_LABEL = { easy: '簡單', normal: '普通', hard: '困難' };

export function mountOthello(root: HTMLElement, { config, chips, onExit }: GameContext): void {
  const ai = createOthelloAI();
  const unlimited = config.mode === 'unlimited';
  let bet = config.bet;
  let state: OthelloState;
  let hintOn = config.hint;
  let hint: number | null = null;
  let message = '';
  let timer: number | undefined;

  root.innerHTML = `
    <main class="screen">
      <header class="topbar">
        <button type="button" class="btn" data-action="exit">← 回大廳</button>
        <h1>黑白棋</h1>
        <span class="chips">籌碼 <strong data-balance></strong></span>
      </header>
      <div class="board-game">
        <p class="muted" data-info></p>
        <p class="muted" data-score></p>
        <p class="status" role="status"></p>
        <div class="board-frame wood-frame" data-board></div>
        <div class="board-actions">
          <label><input type="checkbox" data-hint${hintOn ? ' checked' : ''}> 提示（虛線圈為推薦走法）</label>
          <button type="button" class="btn btn-primary" data-action="again" hidden>再來一局</button>
        </div>
      </div>
    </main>`;

  const find = <T extends HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  const again = find<HTMLButtonElement>('[data-action="again"]');
  const draw = createCellBoard(find('[data-board]'), { size: BOARD_SIZE, onSelect: play });

  const isHumanTurn = (): boolean => !engine.isFinished(state) && engine.currentSeat(state) === HUMAN;

  function turnText(): string {
    if (isHumanTurn()) return state.passed ? '電腦無處可下，仍輪到你' : '輪到你下';
    return state.passed ? '你無處可下，電腦繼續下…' : '電腦思考中…';
  }

  function render(): void {
    const human = isHumanTurn();
    draw({
      stones: state.board,
      last: state.lastMove,
      hint,
      legal: human ? engine.legalActions(state, HUMAN) : [],
      enabled: human,
    });
    const color = seatColor(state, HUMAN) === BLACK ? '黑棋（先手）' : '白棋（後手）';
    find('[data-info]').textContent = `難度：${DIFFICULTY_LABEL[config.difficulty]}・底注 ${bet}・你執${color}`;
    find('[data-score]').textContent = `黑 ${countDiscs(state.board, BLACK)}：白 ${countDiscs(state.board, WHITE)}`;
    find('[data-balance]').textContent = unlimited ? '∞' : chips.balance.toLocaleString('zh-TW');
    find('.status').textContent = message || turnText();
    again.hidden = !engine.isFinished(state);
  }

  function finish(): void {
    const score = engine.result(state).unitScores[HUMAN];
    const delta = toChipDelta(score, bet);
    chips.apply(delta);
    const outcome = score > 0 ? '你贏了！' : score < 0 ? '電腦獲勝' : '和局';
    const change = unlimited || delta === 0 ? '籌碼不變' : `籌碼 ${delta > 0 ? '+' : ''}${delta}`;
    message = `${outcome}（${change}）`;
    if (!unlimited && chips.isGameOver()) message += '　籌碼不足，遊戲結束。請回大廳按「重新開始」。';
    again.disabled = !unlimited && chips.isGameOver();
  }

  /** 讓畫面先更新再讓 AI 運算 */
  function advance(): void {
    window.clearTimeout(timer);
    hint = null;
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
      }, state.passed ? AI_DELAY * 2 : AI_DELAY);
    } else if (hintOn) {
      timer = window.setTimeout(showHint, 50);
    }
  }

  function showHint(): void {
    if (!isHumanTurn()) return;
    hint = ai.chooseAction(state, HUMAN, 'hard');
    render();
  }

  function play(index: number): void {
    if (!isHumanTurn() || !engine.legalActions(state, HUMAN).includes(index)) return;
    state = engine.applyAction(state, HUMAN, index);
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
