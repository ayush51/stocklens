import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { PortfolioAggregate } from "@/features/portfolios/server/aggregate";
import {
  formatMoney,
  formatPercent,
  gainLossArrow,
  gainLossClassName,
} from "@/features/portfolios/lib/format";

// Accepts a single portfolio's summary (PortfolioSummary) or the
// cross-portfolio rollup (DashboardSummary) — both are structurally a
// superset of the aggregate fields this card actually renders.
type PortfolioSummaryCardData = Pick<
  PortfolioAggregate,
  | "investedCapital"
  | "estimatedMarketValue"
  | "isPartial"
  | "totalUnrealizedGainLoss"
  | "totalUnrealizedGainLossPct"
  | "totalDailyGainLoss"
  | "totalRealizedGainLoss"
  | "isRealizedGainLossPartial"
  | "concentrationWarnings"
>;

/** Brokerage cash + the account total it implies — only the cross-portfolio dashboard has these. */
export interface PortfolioCashData {
  balance: string | null;
  crypto: string | null;
  accountValue: string | null;
  asOf: Date | null;
}

function gainLossAccent(value: string | null): string {
  if (value === null || Number(value) === 0) return "bg-muted-foreground";
  return Number(value) > 0 ? "bg-emerald-500" : "bg-rose-500";
}

function Stat({
  label,
  value,
  valueClassName,
  badge,
  accent = "bg-chart-1",
}: {
  label: string;
  value: string;
  valueClassName?: string;
  accent?: string;
  badge?: { text: string; title: string };
}) {
  return (
    <div className="bg-muted/40 relative overflow-hidden rounded-lg border p-3 pl-4">
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} />
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        {label}
        {badge ? (
          <Badge variant="outline" title={badge.title} className="px-1 py-0 text-[10px]">
            {badge.text}
          </Badge>
        ) : null}
      </p>
      <p className={`text-lg font-semibold tabular-nums ${valueClassName ?? ""}`}>{value}</p>
    </div>
  );
}

export function PortfolioSummaryCard({
  portfolio,
  cash,
  rangeLabel,
}: {
  portfolio: PortfolioSummaryCardData;
  cash?: PortfolioCashData;
  /** Label of the selected realized-P&L period, shown on the Realized card. */
  rangeLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Summary
          {portfolio.isPartial ? (
            <Badge
              variant="outline"
              title="Some holdings have no live quote — their cost basis is used instead"
            >
              estimated
            </Badge>
          ) : null}
        </CardTitle>
      </CardHeader>
      <CardContent
        className={`grid grid-cols-2 gap-4 sm:grid-cols-3 ${cash ? "lg:grid-cols-4" : "lg:grid-cols-5"}`}
      >
        <Stat
          label="Cost basis (shares held)"
          value={formatMoney(portfolio.investedCapital)}
          accent="bg-chart-1"
        />
        <Stat
          label={portfolio.isPartial ? "Est. market value" : "Market value"}
          value={formatMoney(portfolio.estimatedMarketValue)}
          accent="bg-chart-4"
        />
        {cash ? (
          <>
            <Stat
              label="Cash available"
              value={formatMoney(cash.balance)}
              accent="bg-chart-2"
              badge={
                cash.balance === null
                  ? {
                      text: "not synced",
                      title: "Cash is recorded the next time your Robinhood account is synced.",
                    }
                  : undefined
              }
            />
            <Stat
              label="Crypto"
              value={formatMoney(cash.crypto)}
              accent="bg-chart-5"
              badge={
                cash.crypto === null
                  ? {
                      text: "not synced",
                      title: "Crypto is recorded the next time your Robinhood account is synced.",
                    }
                  : undefined
              }
            />
            <Stat
              label="Account value (shares + cash + crypto)"
              value={formatMoney(cash.accountValue)}
              accent="bg-chart-3"
            />
          </>
        ) : null}
        <Stat
          label="Unrealized G/L"
          value={
            portfolio.totalUnrealizedGainLoss === null
              ? "—"
              : `${gainLossArrow(portfolio.totalUnrealizedGainLoss)}${formatMoney(portfolio.totalUnrealizedGainLoss)} (${formatPercent(portfolio.totalUnrealizedGainLossPct)})`
          }
          valueClassName={gainLossClassName(portfolio.totalUnrealizedGainLoss)}
          accent={gainLossAccent(portfolio.totalUnrealizedGainLoss)}
        />
        <Stat
          label="Today"
          value={`${gainLossArrow(portfolio.totalDailyGainLoss)}${formatMoney(portfolio.totalDailyGainLoss)}`}
          valueClassName={gainLossClassName(portfolio.totalDailyGainLoss)}
          accent={gainLossAccent(portfolio.totalDailyGainLoss)}
        />
        <Stat
          label={rangeLabel ? `Realized G/L (${rangeLabel})` : "Realized G/L"}
          value={`${gainLossArrow(portfolio.totalRealizedGainLoss)}${formatMoney(portfolio.totalRealizedGainLoss)}`}
          valueClassName={gainLossClassName(portfolio.totalRealizedGainLoss)}
          accent={gainLossAccent(portfolio.totalRealizedGainLoss)}
          badge={
            portfolio.isRealizedGainLossPartial
              ? {
                  text: "incomplete",
                  title:
                    "Some holdings have no transaction history recorded (e.g. positions synced directly from Robinhood, which reports current holdings but not the trade history behind them) — this figure only reflects what's actually tracked, not a confirmed $0 for those positions.",
                }
              : undefined
          }
        />
      </CardContent>
      {portfolio.concentrationWarnings.length > 0 ? (
        <CardContent className="border-t pt-4">
          <p className="text-muted-foreground mb-2 text-xs">Concentration warnings</p>
          <div className="flex flex-wrap gap-2">
            {portfolio.concentrationWarnings.map((holding) => (
              <Badge key={holding.companyId} variant="destructive">
                {holding.ticker} — {Number(holding.allocationPct).toFixed(1)}%
              </Badge>
            ))}
          </div>
        </CardContent>
      ) : null}
    </Card>
  );
}
