/** Where the portfolio stands against an ETF-share goal, and two ways to close the gap. */

export const DEFAULT_ETF_TARGET_PCT = 50;

export interface EtfTargetPlan {
  /** ETF share of held positions, 0-100. */
  currentPct: number;
  targetPct: number;
  /** ETF value needed so ETFs are `targetPct` of held positions, with no new money. */
  etfValueNeeded: number;
  /** Move this much from stocks into ETFs (sell stocks, buy ETFs) to hit the target. */
  moveFromStocks: number;
  /** Or add this much new money, all into ETFs, to hit the target without selling. */
  addNewMoney: number;
  /** Cash on hand, if known — the part of the gap that can be closed without selling. */
  cashAvailable: number | null;
}

/**
 * etfValue/holdingsValue are market values of held positions (cash excluded).
 *   move:  (E + x) / H = t       -> x = tH - E
 *   add:   (E + y) / (H + y) = t -> y = (tH - E) / (1 - t)
 */
export function planEtfTarget(
  etfValue: number,
  holdingsValue: number,
  cashAvailable: number | null = null,
  targetPct: number = DEFAULT_ETF_TARGET_PCT,
): EtfTargetPlan {
  const t = targetPct / 100;
  const gap = Math.max(0, t * holdingsValue - etfValue);
  return {
    currentPct: holdingsValue > 0 ? (etfValue / holdingsValue) * 100 : 0,
    targetPct,
    etfValueNeeded: t * holdingsValue,
    moveFromStocks: gap,
    addNewMoney: t < 1 ? gap / (1 - t) : Number.POSITIVE_INFINITY,
    cashAvailable,
  };
}
