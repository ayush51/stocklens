import { Prisma } from "@/generated/prisma/client";
import { forUser } from "@/lib/db/rls";
import {
  summarizeTax,
  washSaleWatch,
  type TaxSummary,
  type TaxTrade,
  type WashSaleWatchRow,
} from "@/features/portfolios/lib/tax";
import { buildRealizedSeries, type RealizedSeries } from "@/features/portfolios/lib/realized-series";
import { parseCryptoPositions, type CryptoPositionRow } from "@/features/portfolios/lib/crypto";
import { timeRangeStart, type TimeRangeKey } from "@/features/portfolios/lib/time-range";
import { getMarketDataProvider } from "@/features/market-data/server/get-provider";
import { getCachedQuotes } from "@/features/market-data/server/quote-cache";
import {
  aggregatePortfolio,
  type ClosedPositionInput,
  type HoldingInput,
  type HoldingSummary,
  type PortfolioAggregate,
} from "./aggregate";

export interface PortfolioSummary {
  id: string;
  name: string;
  source: string;
  lastSyncedAt: Date | null;
  investedCapital: string;
  estimatedMarketValue: string;
  isPartial: boolean;
  totalUnrealizedGainLoss: string | null;
  totalUnrealizedGainLossPct: string | null;
  totalDailyGainLoss: string | null;
  totalRealizedGainLoss: string;
  isRealizedGainLossPartial: boolean;
  largestPositions: HoldingSummary[];
  concentrationWarnings: HoldingSummary[];
  /** Cumulative realized P&L over the selected period — null when nothing was realized in it. */
  realizedSeries: RealizedSeries | null;
  stocks: HoldingSummary[];
  etfs: HoldingSummary[];
}

/** BrokerageConnection.scopes entry recorded when a sync wrote real realized P&L (see syncPortfolioFromMcpSnapshot). */
export const REALIZED_PNL_SCOPE = "read:realized-pnl";

export interface DashboardSummary extends PortfolioAggregate {
  portfolioCount: number;
  /** Brokerage cash from the last sync — null if no synced portfolio has reported one yet. */
  cashBalance: string | null;
  /** When the cash figure was last synced. */
  cashAsOf: Date | null;
  /** Brokerage crypto value from the last sync — null if unknown. */
  cryptoValue: string | null;
  /** Cumulative realized P&L over the selected period — null when nothing was realized in it. */
  realizedSeries: RealizedSeries | null;
  /** Account value at each sync in the selected period, oldest first. */
  valueHistory: { takenAt: string; totalValue: number }[];
  /** When the selected portfolio's positions were last synced from the brokerage. */
  lastSyncedAt: Date | null;
  /** Year-to-date realized P&L turned into an estimated tax position — null with no synced trades. */
  tax: TaxSummary | null;
  /** Loss sales still inside the 30-day wash-sale window, soonest-clear first. */
  washSales: WashSaleWatchRow[];
  /** Per-coin detail behind cryptoValue — null when the sync hasn't recorded it. */
  cryptoPositions: CryptoPositionRow[] | null;
  /** Market value of holdings + cash + crypto — null when cash is unknown (so it isn't understated). */
  accountValue: string | null;
}

/**
 * Shared fetch: every portfolio + non-zero holdings, live quotes for every
 * held ticker across all of them, and per-portfolio HoldingInput[] ready
 * for aggregatePortfolio(). Both a per-portfolio view (getPortfoliosForUser)
 * and the cross-portfolio rollup (getDashboardSummary) build on this so the
 * quote fetch and Transaction lookups only happen once.
 *
 * RLS-scoped: Portfolio/Holding are tenant data, so this must go through
 * forUser(), never the service client. Quotes come from
 * getCachedQuotes() (backed by getMarketDataProvider() underneath) — if
 * FINNHUB_API_KEY isn't configured that's the fail-closed "unavailable"
 * provider, and every holding degrades to its cost-basis estimate rather
 * than the page breaking. A held portfolio easily has 30+ distinct
 * tickers, and fetching all of them live on every page load would take
 * 30+ seconds serialized through Finnhub's real rate limit — the cache
 * turns a repeat load into a single DB query for the common case.
 */
async function fetchHoldingsByPortfolio(
  userId: string,
  opts?: { forceRefreshQuotes?: boolean; range?: TimeRangeKey },
) {
  const prisma = forUser(userId);

  const portfolios = await prisma.portfolio.findMany({
    include: {
      brokerageConnection: true,
      holdings: {
        where: { quantity: { not: 0 } },
        include: { company: true },
        orderBy: { company: { ticker: "asc" } },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  const allTickers = Array.from(new Set(portfolios.flatMap((p) => p.holdings.map((h) => h.company.ticker))));
  const provider = getMarketDataProvider();
  const quotes = await getCachedQuotes(allTickers, provider, {
    forceRefresh: opts?.forceRefreshQuotes,
  });

  // realizedGainLoss is only a real derived figure for holdings with actual
  // Transaction rows behind them (see recomputeHolding) — a Robinhood MCP
  // snapshot sync writes quantity/averageCost directly and never creates
  // any Transaction, leaving the schema default (0) in place forever. One
  // query per portfolio for which companyIds have transaction history,
  // rather than N+1 per holding.
  const transactedCompanyIdsByPortfolio = new Map<string, Set<string>>();
  for (const portfolio of portfolios) {
    const rows = await prisma.transaction.findMany({
      where: { portfolioId: portfolio.id, companyId: { not: null } },
      distinct: ["companyId"],
      select: { companyId: true },
    });
    transactedCompanyIdsByPortfolio.set(
      portfolio.id,
      new Set(rows.map((r) => r.companyId).filter((id): id is string => id !== null)),
    );
  }

  // A synced portfolio's realized figure is real once a sync has written
  // Robinhood's per-trade P&L into it (recorded as a connection scope) — even
  // though no Transaction rows back it.
  const isRealizedSynced = (portfolio: (typeof portfolios)[number]) =>
    portfolio.brokerageConnection?.scopes.includes(REALIZED_PNL_SCOPE) ?? false;

  // Realized P&L for a synced portfolio comes from its dated RealizedTrade
  // rows, so it can be limited to the selected period. Other portfolios have
  // no dated realized history, so they always show their all-time figure.
  const rangeStart = timeRangeStart(opts?.range ?? "all");
  const syncedPortfolioIds = portfolios.filter(isRealizedSynced).map((p) => p.id);
  // All dated trades (a few hundred rows at most): the period filters realized
  // P&L, but the tax summary and wash-sale watch need the full year/last 30 days
  // regardless of the selected period.
  const allTrades =
    syncedPortfolioIds.length === 0
      ? []
      : await prisma.realizedTrade.findMany({
          where: { portfolioId: { in: syncedPortfolioIds } },
          select: {
            portfolioId: true,
            companyId: true,
            realizedGain: true,
            soldAt: true,
            company: { select: { ticker: true } },
          },
        });
  const trades = rangeStart ? allTrades.filter((t) => t.soldAt >= rangeStart) : allTrades;
  const taxTradesByPortfolioId = new Map<string, TaxTrade[]>();
  for (const trade of allTrades) {
    const list = taxTradesByPortfolioId.get(trade.portfolioId) ?? [];
    list.push({
      ticker: trade.company.ticker,
      soldAt: trade.soldAt,
      realizedGain: Number(trade.realizedGain),
    });
    taxTradesByPortfolioId.set(trade.portfolioId, list);
  }
  const tradeRealized = new Map<string, Prisma.Decimal>();
  for (const trade of trades) {
    const key = `${trade.portfolioId}:${trade.companyId}`;
    tradeRealized.set(key, (tradeRealized.get(key) ?? new Prisma.Decimal(0)).plus(trade.realizedGain));
  }
  const tradePointsByPortfolioId = new Map<string, { soldAt: Date; realizedGain: number }[]>();
  for (const trade of trades) {
    const list = tradePointsByPortfolioId.get(trade.portfolioId) ?? [];
    list.push({ soldAt: trade.soldAt, realizedGain: Number(trade.realizedGain) });
    tradePointsByPortfolioId.set(trade.portfolioId, list);
  }
  const now = new Date();
  const seriesByPortfolioId = new Map<string, RealizedSeries | null>(
    syncedPortfolioIds.map((id) => [
      id,
      buildRealizedSeries(tradePointsByPortfolioId.get(id) ?? [], rangeStart, now),
    ]),
  );
  const realizedFor = (portfolio: (typeof portfolios)[number], companyId: string, stored: Prisma.Decimal) =>
    isRealizedSynced(portfolio)
      ? (tradeRealized.get(`${portfolio.id}:${companyId}`) ?? new Prisma.Decimal(0))
      : stored;

  const holdingInputsByPortfolioId = new Map<string, HoldingInput[]>(
    portfolios.map((portfolio) => {
      const transactedCompanyIds = transactedCompanyIdsByPortfolio.get(portfolio.id) ?? new Set();
      const realizedSynced = isRealizedSynced(portfolio);
      const holdingInputs: HoldingInput[] = portfolio.holdings.map((holding) => ({
        companyId: holding.companyId,
        ticker: holding.company.ticker,
        name: holding.company.name,
        assetType: holding.company.assetType,
        quantity: holding.quantity,
        averageCost: holding.averageCost,
        realizedGainLoss: realizedFor(portfolio, holding.companyId, holding.realizedGainLoss),
        realizedGainLossTracked: realizedSynced || transactedCompanyIds.has(holding.companyId),
      }));
      return [portfolio.id, holdingInputs];
    }),
  );

  // Fully sold positions that still carry realized P&L. Kept out of
  // `holdings` (and so out of quotes, allocation and market value) — they
  // only feed the realized totals and the per-stock P&L view.
  const closedHoldings = await prisma.holding.findMany({
    where: { quantity: 0 },
    include: { company: true },
    orderBy: { company: { ticker: "asc" } },
  });
  const portfolioById = new Map(portfolios.map((p) => [p.id, p]));
  const closedByPortfolioId = new Map<string, ClosedPositionInput[]>();
  for (const holding of closedHoldings) {
    const portfolio = portfolioById.get(holding.portfolioId);
    if (!portfolio) continue;
    const realizedGainLoss = realizedFor(portfolio, holding.companyId, holding.realizedGainLoss);
    // A fully sold stock with nothing realized in the selected period isn't part of that period's picture.
    if (realizedGainLoss.isZero()) continue;
    const list = closedByPortfolioId.get(portfolio.id) ?? [];
    list.push({
      companyId: holding.companyId,
      ticker: holding.company.ticker,
      name: holding.company.name,
      assetType: holding.company.assetType,
      realizedGainLoss,
      realizedGainLossTracked: isRealizedSynced(portfolio),
    });
    closedByPortfolioId.set(portfolio.id, list);
  }

  return {
    portfolios,
    holdingInputsByPortfolioId,
    closedByPortfolioId,
    seriesByPortfolioId,
    taxTradesByPortfolioId,
    quotes,
  };
}

/**
 * All of a user's portfolios with non-zero holdings, enriched with live
 * quotes where available and split into stocks/ETFs for display (see
 * Company.assetType — ETFs resolve with no SEC CIK, so they're bucketed
 * separately rather than mixed in with fundamentals-backed holdings).
 */
export async function getPortfoliosForUser(
  userId: string,
  opts?: { forceRefreshQuotes?: boolean; range?: TimeRangeKey },
): Promise<PortfolioSummary[]> {
  const { portfolios, holdingInputsByPortfolioId, closedByPortfolioId, seriesByPortfolioId, quotes } =
    await fetchHoldingsByPortfolio(userId, opts);

  return portfolios.map((portfolio) => {
    const holdingInputs = holdingInputsByPortfolioId.get(portfolio.id) ?? [];
    const aggregate = aggregatePortfolio(
      holdingInputs,
      quotes,
      new Date(),
      closedByPortfolioId.get(portfolio.id) ?? [],
    );

    const stocks: HoldingSummary[] = [];
    const etfs: HoldingSummary[] = [];
    for (const summary of aggregate.holdings) {
      (summary.assetType === "ETF" ? etfs : stocks).push(summary);
    }

    return {
      id: portfolio.id,
      name: portfolio.name,
      source: portfolio.source,
      lastSyncedAt: portfolio.brokerageConnection?.lastSyncedAt ?? null,
      investedCapital: aggregate.investedCapital,
      estimatedMarketValue: aggregate.estimatedMarketValue,
      isPartial: aggregate.isPartial,
      totalUnrealizedGainLoss: aggregate.totalUnrealizedGainLoss,
      totalUnrealizedGainLossPct: aggregate.totalUnrealizedGainLossPct,
      totalDailyGainLoss: aggregate.totalDailyGainLoss,
      totalRealizedGainLoss: aggregate.totalRealizedGainLoss,
      isRealizedGainLossPartial: aggregate.isRealizedGainLossPartial,
      largestPositions: aggregate.largestPositions,
      concentrationWarnings: aggregate.concentrationWarnings,
      realizedSeries: seriesByPortfolioId.get(portfolio.id) ?? null,
      stocks,
      etfs,
    };
  });
}

/**
 * Cross-portfolio rollup for the dashboard — merges every portfolio's
 * holdings into a single aggregatePortfolio() call so invested capital,
 * market value, gain/loss, and allocation reflect the user's whole book
 * rather than one portfolio at a time (each portfolio's own allocationPct
 * is only relative to itself, so those can't just be summed/concatenated).
 */
export async function getDashboardSummary(
  userId: string,
  opts?: { range?: TimeRangeKey },
): Promise<DashboardSummary> {
  const fetched = await fetchHoldingsByPortfolio(userId, { range: opts?.range });
  const {
    holdingInputsByPortfolioId,
    closedByPortfolioId,
    seriesByPortfolioId,
    taxTradesByPortfolioId,
    quotes,
  } = fetched;

  // Portfolios are never combined. The dashboard is the synced brokerage
  // portfolio only — the one that has cash and trade history. Other
  // portfolios (e.g. a family member's manual one) stay on /portfolios and
  // never count toward these totals. With no synced portfolio, fall back to
  // everything so a manual-only user still sees something.
  const allPortfolios = fetched.portfolios;
  const selected = allPortfolios.find((p) => p.source === "ROBINHOOD_SYNC") ?? null;
  const portfolios = selected ? [selected] : allPortfolios;
  const allHoldingInputs = portfolios.flatMap((p) => holdingInputsByPortfolioId.get(p.id) ?? []);
  const allClosed = portfolios.flatMap((p) => closedByPortfolioId.get(p.id) ?? []);
  const aggregate = aggregatePortfolio(allHoldingInputs, quotes, new Date(), allClosed);

  const connections = portfolios
    .map((p) => p.brokerageConnection)
    .filter((c): c is NonNullable<typeof c> => c !== null && c.cashBalance !== null);
  const cashBalance = connections.length
    ? connections.reduce((sum, c) => sum.plus(c.cashBalance ?? 0), new Prisma.Decimal(0))
    : null;
  const cashAsOf = connections.reduce<Date | null>(
    (latest, c) => (c.lastSyncedAt && (!latest || c.lastSyncedAt > latest) ? c.lastSyncedAt : latest),
    null,
  );

  const taxTrades = portfolios[0] ? (taxTradesByPortfolioId.get(portfolios[0].id) ?? []) : [];
  const ytdStart = timeRangeStart("ytd");
  const ytdNet = taxTrades
    .filter((t) => !ytdStart || t.soldAt >= ytdStart)
    .reduce((sum, t) => sum + t.realizedGain, 0);

  const historyStart = timeRangeStart(opts?.range ?? "all");
  const history = portfolios[0]
    ? await forUser(userId).portfolioSnapshot.findMany({
        where: {
          portfolioId: portfolios[0].id,
          ...(historyStart ? { takenAt: { gte: historyStart } } : {}),
        },
        orderBy: { takenAt: "asc" },
        select: { takenAt: true, totalValue: true },
      })
    : [];

  const cryptoConnections = portfolios
    .map((p) => p.brokerageConnection)
    .filter((c): c is NonNullable<typeof c> => c !== null && c.cryptoValue !== null);
  const cryptoValue = cryptoConnections.length
    ? cryptoConnections.reduce((sum, c) => sum.plus(c.cryptoValue ?? 0), new Prisma.Decimal(0))
    : null;

  return {
    ...aggregate,
    portfolioCount: portfolios.length,
    cashBalance: cashBalance?.toString() ?? null,
    cashAsOf,
    cryptoValue: cryptoValue?.toString() ?? null,
    valueHistory: history.map((h) => ({
      takenAt: h.takenAt.toISOString(),
      totalValue: Number(h.totalValue),
    })),
    lastSyncedAt: portfolios[0]?.brokerageConnection?.lastSyncedAt ?? null,
    tax: taxTrades.length > 0 ? summarizeTax(ytdNet) : null,
    washSales: washSaleWatch(taxTrades),
    realizedSeries: portfolios[0] ? (seriesByPortfolioId.get(portfolios[0].id) ?? null) : null,
    cryptoPositions: parseCryptoPositions(portfolios[0]?.brokerageConnection?.cryptoPositions ?? null),
    accountValue: cashBalance
      ? new Prisma.Decimal(aggregate.estimatedMarketValue)
          .plus(cashBalance)
          .plus(cryptoValue ?? 0)
          .toString()
      : null,
  };
}
