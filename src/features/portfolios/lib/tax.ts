/** Tax and wash-sale arithmetic over dated realized trades. Pure — no I/O. */

/** Federal 22% + Virginia 5.75% — the effective marginal rate used throughout this app. */
export const TAX_RATE = 0.2775;
/** Annual cap on deducting net capital losses against ordinary income (single filer). */
export const LOSS_DEDUCTION_LIMIT = 3000;
/** A loss is disallowed if the same stock is bought within 30 days before or after the sale. */
export const WASH_SALE_DAYS = 30;

export interface TaxTrade {
  ticker: string;
  soldAt: Date;
  realizedGain: number;
}

export interface TaxSummary {
  /** Net realized gain/loss for the year (Robinhood's figure — not wash-sale adjusted). */
  netRealized: number;
  /** Estimated tax owed on a net gain, 0 if the year is net negative. */
  estimatedTax: number;
  /** Tax saved by deducting a net loss against wages, up to the cap. */
  estimatedTaxSavedFromLoss: number;
  /** Net loss that can be deducted this year (0 if net gain). */
  lossDeductible: number;
  /** Room left under the annual cap for more losses to count this year. */
  deductionRoomLeft: number;
  /** Net loss beyond the cap, carried to later years. */
  lossCarryforward: number;
}

export function summarizeTax(netRealized: number): TaxSummary {
  const loss = netRealized < 0 ? -netRealized : 0;
  const lossDeductible = Math.min(loss, LOSS_DEDUCTION_LIMIT);
  return {
    netRealized,
    estimatedTax: netRealized > 0 ? netRealized * TAX_RATE : 0,
    estimatedTaxSavedFromLoss: lossDeductible * TAX_RATE,
    lossDeductible,
    deductionRoomLeft: LOSS_DEDUCTION_LIMIT - lossDeductible,
    lossCarryforward: Math.max(0, loss - LOSS_DEDUCTION_LIMIT),
  };
}

export interface WashSaleWatchRow {
  ticker: string;
  /** Total loss sold at a loss within the window. */
  loss: number;
  lastSoldAt: Date;
  /** First day buying the stock again no longer risks a wash sale (sale date + 31 days). */
  safeToRebuyOn: Date;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Stocks sold at a loss recently enough that rebuying them would still
 * disallow the loss. Tickers with gains-only sales aren't listed, and a
 * ticker's window runs from its most recent loss sale.
 */
export function washSaleWatch(trades: TaxTrade[], now: Date = new Date()): WashSaleWatchRow[] {
  const byTicker = new Map<string, { loss: number; lastSoldAt: Date }>();
  for (const t of trades) {
    if (t.realizedGain >= 0) continue;
    if (now.getTime() - t.soldAt.getTime() > (WASH_SALE_DAYS + 1) * DAY) continue;
    const current = byTicker.get(t.ticker);
    byTicker.set(t.ticker, {
      loss: (current?.loss ?? 0) + -t.realizedGain,
      lastSoldAt: !current || t.soldAt > current.lastSoldAt ? t.soldAt : current.lastSoldAt,
    });
  }

  // Whole calendar days: a sale on Nov 23 is clear to rebuy on Dec 24, any time that day.
  const safeDate = (sold: Date) =>
    new Date(Date.UTC(sold.getUTCFullYear(), sold.getUTCMonth(), sold.getUTCDate() + WASH_SALE_DAYS + 1));

  return [...byTicker.entries()]
    .map(([ticker, v]) => ({
      ticker,
      loss: v.loss,
      lastSoldAt: v.lastSoldAt,
      safeToRebuyOn: safeDate(v.lastSoldAt),
    }))
    .filter((row) => row.safeToRebuyOn.getTime() > now.getTime())
    .sort((a, b) => a.safeToRebuyOn.getTime() - b.safeToRebuyOn.getTime());
}
