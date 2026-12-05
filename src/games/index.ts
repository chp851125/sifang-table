import type { GameId } from '../core/types';
import type { GameModule } from '../ui/screen';
import { big2Cover } from './big2/cover';
import { BIG2_RULES } from './big2/rules';
import { mountBig2 } from './big2/ui';
import { gomokuCover } from './gomoku/cover';
import { GOMOKU_RULES } from './gomoku/rules';
import { mountGomoku } from './gomoku/ui';
import { othelloCover } from './othello/cover';
import { OTHELLO_RULES } from './othello/rules';
import { mountOthello } from './othello/ui';
import { sevensCover } from './sevens/cover';
import { SEVENS_RULES } from './sevens/rules';
import { mountSevens } from './sevens/ui';
import { xiangqiCover } from './xiangqi/cover';
import { XIANGQI_RULES } from './xiangqi/rules';
import { mountXiangqi } from './xiangqi/ui';

/** 已實作的遊戲；未列入者顯示占位封面且尚未開放 */
export const GAME_MODULES: Partial<Record<GameId, GameModule>> = {
  xiangqi: { cover: xiangqiCover, rules: XIANGQI_RULES, mount: mountXiangqi },
  big2: { cover: big2Cover, rules: BIG2_RULES, mount: mountBig2 },
  sevens: { cover: sevensCover, rules: SEVENS_RULES, mount: mountSevens },
  gomoku: { cover: gomokuCover, rules: GOMOKU_RULES, mount: mountGomoku },
  othello: { cover: othelloCover, rules: OTHELLO_RULES, mount: mountOthello },
};
