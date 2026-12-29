import { prismaService } from "@/lib/db/prisma-service";
import { getOrResolveCompanyByTicker } from "@/features/companies/server/queries";

export interface McpPositionSnapshot {
  ticker: string;
  quantity: string | number;
  averageCost: string | number;
}

/**
 * One closing trade from Robinhood's get_pnl_trade_history. realizedGain is
 * Robinhood's own figure — not tax-adjusted, so a wash-sale disallowance
 * isn't reflected.
 */
export interface RealizedTradeSnapshot {
  ticker: string;
  soldAt: string | Date;
  realizedGain: string | number;
}

/** One crypto holding from get_crypto_positions, priced with get_crypto_quotes. */
export interface CryptoPositionSnapshot {
  symbol: string;
  name: string;
  quantity: string | number;
  /** Total cost basis in USD (direct_cost_basis), not per coin. */
  costBasis: string | number;
  /** Current USD price per coin (mark price). */
  price: string | number;
}

/** Account totals from get_portfolio at the moment of the sync. */
export interface AccountSnapshot {
  totalValue: string | number;
  equityValue: string | number;
  cash: string | number;
  cryptoValue: string | number;
}

export interface McpSyncOptions {
  /** Recorded as one point in the account-value history. */
  accountSnapshot?: AccountSnapshot;
  /** The complete trade history — replaces every stored trade for the portfolio. */
  realizedTrades?: RealizedTradeSnapshot[];
  /** Brokerage cash as reported by get_portfolio. */
  cashBalance?: string | number;
  /** Crypto value as reported by get_portfolio (crypto_value). */
  cryptoValue?: string | number;
  /** Per-coin detail behind cryptoValue. */
  cryptoPositions?: CryptoPositionSnapshot[];
}

/** BrokerageConnection.scopes entry marking that a sync wrote real realized P&L — read by portfolios/server/queries.ts. */
const REALIZED_PNL_SCOPE = "read:realized-pnl";

export interface McpSyncResult {
  portfolioId: string;
  synced: { ticker: string; companyId: string }[];
  skipped: { ticker: string; reason: string }[];
  closed: { ticker: string; companyId: string }[];
}

/**
 * Writes a Robinhood portfolio snapshot into Supabase. This is the ONLY
 * Robinhood data path in the app: nothing under src/ talks to Robinhood's
 * API, and this function never accepts, stores, or logs a credential.
 *
 * The snapshot must come from Claude calling the read-only robinhood-trading
 * MCP tools (get_equity_positions et al.) inside a chat session the user
 * initiated — see ROBINHOOD_MCP_SECURITY_PLAN.md. The user's Robinhood
 * credentials never leave that MCP session; only the resulting position
 * data (ticker, quantity, average cost) crosses into this function.
 *
 * Runs on the service-role connection because it's a trusted operator
 * action triggered from chat, not a request made on behalf of an
 * authenticated web session — there is no browser request to scope a
 * forUser() client to.
 *
 * A snapshot fully replaces the previous one: positions missing from the
 * new snapshot (fully sold since the last sync) are zeroed out rather than
 * deleted, so a linked Thesis on a since-closed Holding survives.
 *
 * When options.realizedTrades is passed it's authoritative for the whole
 * portfolio: stored trades are replaced, every holding's realizedGainLoss is
 * set to its trades' sum (0 if none), and fully sold tickers that only
 * appear in the trades get a zero-quantity holding so their realized P&L
 * still shows up.
 */
export async function syncPortfolioFromMcpSnapshot(
  workspaceId: string,
  positions: McpPositionSnapshot[],
  options: McpSyncOptions = {},
): Promise<McpSyncResult> {
  const { realizedTrades, cashBalance, cryptoValue, cryptoPositions, accountSnapshot } = options;
  const portfolio = await getOrCreateRobinhoodPortfolio(workspaceId);

  const synced: McpSyncResult["synced"] = [];
  const skipped: McpSyncResult["skipped"] = [];

  for (const position of positions) {
    const company = await resolveHeldCompany(position.ticker);
    if (!company) {
      skipped.push({ ticker: position.ticker, reason: "ticker could not be resolved" });
      continue;
    }

    await prismaService.holding.upsert({
      where: { portfolioId_companyId: { portfolioId: portfolio.id, companyId: company.id } },
      update: { quantity: position.quantity, averageCost: position.averageCost },
      create: {
        portfolioId: portfolio.id,
        companyId: company.id,
        quantity: position.quantity,
        averageCost: position.averageCost,
      },
    });
    synced.push({ ticker: company.ticker, companyId: company.id });
  }

  const syncedCompanyIds = new Set(synced.map((s) => s.companyId));
  const existingHoldings = await prismaService.holding.findMany({
    where: { portfolioId: portfolio.id, quantity: { not: 0 } },
    select: { companyId: true, company: { select: { ticker: true } } },
  });

  const closed: McpSyncResult["closed"] = [];
  for (const holding of existingHoldings) {
    if (syncedCompanyIds.has(holding.companyId)) continue;
    await prismaService.holding.update({
      where: { portfolioId_companyId: { portfolioId: portfolio.id, companyId: holding.companyId } },
      data: { quantity: 0 },
    });
    closed.push({ ticker: holding.company.ticker, companyId: holding.companyId });
  }

  if (realizedTrades) {
    await applyRealizedTrades(portfolio.id, realizedTrades, skipped);
  }

  if (accountSnapshot) {
    await prismaService.portfolioSnapshot.create({ data: { portfolioId: portfolio.id, ...accountSnapshot } });
  }

  const scopes = realizedTrades ? ["read:positions", REALIZED_PNL_SCOPE] : ["read:positions"];
  await prismaService.brokerageConnection.upsert({
    where: { portfolioId: portfolio.id },
    // Only ever widen the scopes — a sync without realized data must not
    // un-mark data an earlier sync already wrote.
    update: {
      status: "CONNECTED",
      lastSyncedAt: new Date(),
      ...(realizedTrades ? { scopes } : {}),
      ...(cashBalance !== undefined ? { cashBalance } : {}),
      ...(cryptoValue !== undefined ? { cryptoValue } : {}),
      ...(cryptoPositions ? { cryptoPositions: toCryptoJson(cryptoPositions) } : {}),
    },
    create: {
      portfolioId: portfolio.id,
      provider: "ROBINHOOD",
      status: "CONNECTED",
      scopes,
      cashBalance: cashBalance ?? null,
      cryptoValue: cryptoValue ?? null,
      ...(cryptoPositions ? { cryptoPositions: toCryptoJson(cryptoPositions) } : {}),
      lastSyncedAt: new Date(),
    },
  });

  return { portfolioId: portfolio.id, synced, skipped, closed };
}

function toCryptoJson(positions: CryptoPositionSnapshot[]) {
  return positions.map((p) => ({
    symbol: p.symbol.trim().toUpperCase(),
    name: p.name,
    quantity: String(p.quantity),
    costBasis: String(p.costBasis),
    price: String(p.price),
  }));
}

/**
 * Updates only the crypto figures on the Robinhood portfolio's connection —
 * for a crypto-only refresh that doesn't need to re-send every position.
 * Returns false when there's no synced portfolio yet (nothing to attach to).
 */
/** Records one account-value point for the Robinhood portfolio without re-sending positions. */
export async function recordAccountSnapshot(
  workspaceId: string,
  snapshot: AccountSnapshot,
): Promise<boolean> {
  const portfolio = await prismaService.portfolio.findFirst({
    where: { workspaceId, source: "ROBINHOOD_SYNC" },
  });
  if (!portfolio) return false;
  await prismaService.portfolioSnapshot.create({ data: { portfolioId: portfolio.id, ...snapshot } });
  return true;
}

export async function syncCryptoSnapshot(
  workspaceId: string,
  snapshot: { cryptoValue: string | number; cryptoPositions: CryptoPositionSnapshot[] },
): Promise<boolean> {
  const portfolio = await prismaService.portfolio.findFirst({
    where: { workspaceId, source: "ROBINHOOD_SYNC" },
  });
  if (!portfolio) return false;
  const result = await prismaService.brokerageConnection.updateMany({
    where: { portfolioId: portfolio.id },
    data: {
      cryptoValue: snapshot.cryptoValue,
      cryptoPositions: toCryptoJson(snapshot.cryptoPositions),
    },
  });
  return result.count > 0;
}

async function applyRealizedTrades(
  portfolioId: string,
  trades: RealizedTradeSnapshot[],
  skipped: McpSyncResult["skipped"],
) {
  const realized = new Map<string, number>();
  for (const trade of trades) {
    const ticker = trade.ticker.trim().toUpperCase();
    realized.set(ticker, Math.round(((realized.get(ticker) ?? 0) + Number(trade.realizedGain)) * 100) / 100);
  }

  // Fully sold tickers with no Holding row yet — create them closed (qty 0).
  const existing = await prismaService.holding.findMany({
    where: { portfolioId },
    select: { company: { select: { ticker: true } } },
  });
  const existingTickers = new Set(existing.map((h) => h.company.ticker));
  for (const [ticker, value] of realized) {
    if (existingTickers.has(ticker) || Number(value) === 0) continue;
    const company = await resolveHeldCompany(ticker);
    if (!company) {
      skipped.push({ ticker, reason: "realized P&L ticker could not be resolved" });
      continue;
    }
    await prismaService.holding.upsert({
      where: { portfolioId_companyId: { portfolioId, companyId: company.id } },
      update: {},
      create: { portfolioId, companyId: company.id, quantity: 0, averageCost: 0 },
    });
  }

  const holdings = await prismaService.holding.findMany({
    where: { portfolioId },
    select: { id: true, company: { select: { ticker: true } } },
  });
  for (const holding of holdings) {
    await prismaService.holding.update({
      where: { id: holding.id },
      data: { realizedGainLoss: realized.get(holding.company.ticker) ?? 0 },
    });
  }

  // Replace the stored trades wholesale — the snapshot is the full history.
  const companyIdByTicker = new Map<string, string>();
  const rows: {
    portfolioId: string;
    companyId: string;
    soldAt: Date;
    realizedGain: string | number;
  }[] = [];
  for (const trade of trades) {
    const ticker = trade.ticker.trim().toUpperCase();
    let companyId = companyIdByTicker.get(ticker);
    if (!companyId) {
      const company = await resolveHeldCompany(ticker);
      if (!company) continue; // already reported in `skipped` above when it had realized P&L
      companyId = company.id;
      companyIdByTicker.set(ticker, companyId);
    }
    rows.push({
      portfolioId,
      companyId,
      soldAt: new Date(trade.soldAt),
      realizedGain: trade.realizedGain,
    });
  }
  await prismaService.$transaction([
    prismaService.realizedTrade.deleteMany({ where: { portfolioId } }),
    prismaService.realizedTrade.createMany({ data: rows }),
  ]);
}

/**
 * Resolves a ticker held in a real brokerage position to a Company row,
 * falling back to a minimal ETF record when SEC EDGAR has no match.
 *
 * SEC's operating-company ticker list (what getOrResolveCompanyByTicker
 * uses) only covers 10-K filers — funds/ETFs are registered differently and
 * mostly aren't in it. Everywhere else in the app an unresolved ticker means
 * "probably a typo," but here it's a ticker Robinhood itself confirmed the
 * user holds, so treating "not an operating company" as "it's a fund" is
 * safe rather than silently dropping the position.
 */
async function resolveHeldCompany(rawTicker: string) {
  const resolved = await getOrResolveCompanyByTicker(rawTicker);
  if (resolved) return resolved;

  const ticker = rawTicker.trim().toUpperCase();
  if (!ticker) return null;

  return prismaService.company.upsert({
    where: { ticker },
    update: {},
    create: { ticker, name: ticker, assetType: "ETF" },
  });
}

async function getOrCreateRobinhoodPortfolio(workspaceId: string) {
  const existing = await prismaService.portfolio.findFirst({
    where: { workspaceId, source: "ROBINHOOD_SYNC" },
  });
  if (existing) return existing;

  return prismaService.portfolio.create({
    data: { workspaceId, name: "Robinhood", source: "ROBINHOOD_SYNC" },
  });
}
