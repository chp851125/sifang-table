// unitScore：玩家視角的單位得分（棋類：贏 +1、輸 -1、和局 0；牌類與麻將：由規則算出的點數、台數或剩餘牌數差，正負代表贏輸）
export function toChipDelta(unitScore: number, bet: number): number {
  return unitScore * bet;
}
