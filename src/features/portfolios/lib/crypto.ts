/** Per-coin crypto rows for the dashboard, parsed from the sync's JSON snapshot. */

export interface CryptoPositionRow {
  symbol: string;
  name: string;
  quantity: string;
  /** Total USD cost basis for the whole holding. */
  costBasis: string;
  /** Current USD price per coin. */
  price: string;
  value: string;
  gainLoss: string;
  /** null when the cost basis is zero/unknown — a % of nothing is meaningless. */
  gainLossPct: string | null;
}

/**
 * The column is untyped JSON written by the sync, so nothing is trusted:
 * a malformed entry is skipped rather than rendered as NaN, and a column
 * that isn't a list at all yields null (no section).
 */
export function parseCryptoPositions(json: unknown): CryptoPositionRow[] | null {
  if (!Array.isArray(json)) return null;
  const rows: CryptoPositionRow[] = [];
  for (const item of json) {
    if (typeof item !== "object" || item === null) continue;
    const { symbol, name, quantity, costBasis, price } = item as Record<string, unknown>;
    const q = Number(quantity);
    const cost = Number(costBasis);
    const p = Number(price);
    if (typeof symbol !== "string" || !Number.isFinite(q) || !Number.isFinite(cost) || !Number.isFinite(p))
      continue;
    const value = q * p;
    rows.push({
      symbol,
      name: typeof name === "string" ? name : symbol,
      quantity: String(quantity),
      costBasis: String(costBasis),
      price: String(price),
      value: String(value),
      gainLoss: String(value - cost),
      gainLossPct: cost > 0 ? String(((value - cost) / cost) * 100) : null,
    });
  }
  return rows.sort((a, b) => Number(b.value) - Number(a.value));
}
