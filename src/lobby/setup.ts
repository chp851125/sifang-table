import { ChipManager } from '../core/chips';
import { allowedBets, BETS, MAX_BET } from '../core/difficulty';
import { CATEGORY_LABEL, GAMES } from '../core/registry';
import type { Difficulty, GameConfig, GameMeta, Mode, RuleDef, RuleValue } from '../core/types';
import { GAME_MODULES } from '../games';
import { coverHtml } from './covers';

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: '簡單', normal: '普通', hard: '困難' };
const MODE_LABEL: Record<Mode, string> = { chips: '籌碼模式', unlimited: '無限金錢模式' };

export interface SetupOptions {
  game: GameMeta;
  chips: ChipManager;
  onBack(): void;
  onStart(config: GameConfig): void;
}

function scoringText(game: GameMeta): string {
  if (game.engineType === 'board') return '贏家得底注、輸家扣底注、和局不變';
  if (game.id === 'jp-mahjong') return '點數轉換為籌碼';
  if (game.id === 'tw-mahjong' || game.id === 'four-color') return '台數 × 底注';
  return '依規則計分 × 底注';
}

function hintText(game: GameMeta): string {
  if (game.category === 'board') return '顯示推薦走法';
  if (game.category === 'mahjong') return '顯示聽牌與台數／役說明';
  return '顯示推薦出牌';
}

function choices<T extends string | number>(name: string, values: readonly T[], label: (v: T) => string, checked: T): string {
  return values
    .map(
      (value) =>
        `<label class="choice"><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}><span>${label(value)}</span></label>`,
    )
    .join('');
}

function ruleHtml(rule: RuleDef): string {
  const name = `rule-${rule.key}`;
  if (rule.type === 'toggle') {
    const note = rule.note ? `<small>${rule.note}</small>` : '';
    return `<label class="choice"><input type="checkbox" name="${name}"${rule.default ? ' checked' : ''}><span>${rule.label}${note}</span></label>`;
  }
  const labels = new Map(rule.options.map((o) => [o.value, o.label]));
  return `<div class="rule-group"><span>${rule.label}</span>${choices(name, [...labels.keys()], (v) => labels.get(v)!, rule.default)}</div>`;
}

function readRules(data: FormData, rules: RuleDef[]): Record<string, RuleValue> {
  return Object.fromEntries(
    rules.map((rule) => {
      const name = `rule-${rule.key}`;
      return [rule.key, rule.type === 'toggle' ? data.has(name) : String(data.get(name))];
    }),
  );
}

export function renderSetup(root: HTMLElement, options: SetupOptions): void {
  const { game } = options;
  const opponents = game.seats - 1;
  const module = GAME_MODULES[game.id];
  const rules = module?.rules ?? [];

  root.innerHTML = `
    <main class="screen">
      <header class="topbar">
        <button type="button" class="btn" data-action="back">← 回大廳</button>
        <span class="chips">目前籌碼 <strong data-balance></strong></span>
      </header>
      <div class="setup">
        <aside class="panel wood-frame info">
          ${coverHtml(game, GAMES.indexOf(game))}
          <h1>${game.name}</h1>
          <dl>
            <dt>分類</dt><dd>${CATEGORY_LABEL[game.category]}</dd>
            <dt>人數</dt><dd>1 位玩家 + ${opponents} 位電腦</dd>
            <dt>結算</dt><dd>${scoringText(game)}</dd>
          </dl>
        </aside>
        <form class="panel wood-frame">
          <fieldset><legend>難度</legend>${choices('difficulty', Object.keys(DIFFICULTY_LABEL) as Difficulty[], (d) => `${DIFFICULTY_LABEL[d]}<small>底注上限 ${MAX_BET[d]}</small>`, 'easy')}</fieldset>
          <fieldset><legend>模式</legend>${choices('mode', Object.keys(MODE_LABEL) as Mode[], (m) => MODE_LABEL[m], 'chips')}</fieldset>
          <fieldset><legend>底注</legend>${choices('bet', BETS, (bet) => `${bet}<small data-lock></small>`, BETS[0])}</fieldset>
          <fieldset><legend>提示模式</legend><label class="choice"><input type="checkbox" name="hint"><span>開啟提示<small>${hintText(game)}</small></span></label></fieldset>
          <fieldset><legend>自訂規則</legend>${rules.map(ruleHtml).join('') || '<p class="muted">目前沒有可調整的規則</p>'}</fieldset>
          <p class="status" role="status"></p>
          <button type="submit" class="btn btn-primary">開始遊戲</button>
        </form>
      </div>
    </main>`;

  const form = root.querySelector('form')!;
  const status = form.querySelector<HTMLElement>('.status')!;
  const start = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  const betInputs = [...form.querySelectorAll<HTMLInputElement>('[name="bet"]')];
  let wantedBet: number = BETS[0];

  function read(): { difficulty: Difficulty; mode: Mode; bet: number | null; chips: ChipManager } {
    const data = new FormData(form);
    const difficulty = data.get('difficulty') as Difficulty;
    const mode = data.get('mode') as Mode;
    const chips = mode === 'chips' ? options.chips : new ChipManager('unlimited');
    return { difficulty, mode, chips, bet: chips.resolveBet(wantedBet, difficulty) };
  }

  function refresh(): void {
    const { difficulty, mode, chips, bet } = read();
    const allowed = allowedBets(difficulty, mode);
    for (const input of betInputs) {
      const value = Number(input.value);
      const overLimit = !allowed.includes(value);
      const tooPoor = mode === 'chips' && value > chips.balance;
      input.disabled = overLimit || tooPoor;
      input.checked = value === bet;
      input.parentElement!.querySelector('[data-lock]')!.textContent = overLimit ? '🔒 超過難度上限' : tooPoor ? '🔒 籌碼不足' : '';
    }
    root.querySelector('[data-balance]')!.textContent = mode === 'unlimited' ? '∞' : chips.balance.toLocaleString('zh-TW');
    start.disabled = bet === null;
    status.textContent = chips.isGameOver() ? '籌碼不足，遊戲結束。請回大廳按「重新開始」。' : '';
  }

  form.addEventListener('change', (event) => {
    const target = event.target as HTMLInputElement;
    if (target.name === 'bet') wantedBet = Number(target.value);
    refresh();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { difficulty, mode, bet } = read();
    if (bet === null) return;
    if (!module) {
      status.textContent = `「${game.name}」尚未開放，敬請期待。`;
      return;
    }
    const data = new FormData(form);
    options.onStart({ gameId: game.id, difficulty, mode, bet, hint: data.has('hint'), spectate: false, rules: readRules(data, rules) });
  });
  root.querySelector('[data-action="back"]')!.addEventListener('click', () => options.onBack());
  refresh();
}
