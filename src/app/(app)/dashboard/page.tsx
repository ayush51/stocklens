import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/session";
import { getDashboardSummary } from "@/features/portfolios/server/queries";
import { PortfolioSummaryCard } from "@/features/portfolios/components/portfolio-summary";
import { TopMovers } from "@/features/portfolios/components/top-movers";
import { PortfolioPicker } from "@/features/portfolios/components/portfolio-picker";
import { SectorAllocationChart } from "@/features/portfolios/components/sector-allocation-chart";
import { EtfTargetCard } from "@/features/portfolios/components/etf-target-card";
import { groupBySector } from "@/features/portfolios/lib/sectors";
import { planEtfTarget } from "@/features/portfolios/lib/etf-target";
import { TimeRangeSelector } from "@/features/portfolios/components/time-range-selector";
import { parseTimeRange, timeRangeLabel } from "@/features/portfolios/lib/time-range";
import { StockPnlTable } from "@/features/portfolios/components/stock-pnl-table";
import { AllocationChart } from "@/features/portfolios/components/allocation-chart";
import { PageHeader } from "@/shared/components/page-header";
import { EmptyState } from "@/shared/components/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatMoney,
  gainLossArrow,
  gainLossClassName,
  formatPercent,
} from "@/features/portfolios/lib/format";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string | string[]; portfolio?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  const params = await searchParams;
  const range = parseTimeRange(params.range);
  const portfolioParam = Array.isArray(params.portfolio) ? params.portfolio[0] : params.portfolio;
  const summary = await getDashboardSummary(user.id, { range, portfolioId: portfolioParam });

  if (summary.holdings.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Dashboard"
          description="A cross-portfolio summary of everything you hold, across every portfolio."
        />
        <EmptyState
          icon={LayoutDashboard}
          title="No holdings yet"
          description="Add a portfolio and enter transactions, or sync Robinhood positions, from Portfolios."
          action={
            <Link href="/portfolios" className={buttonVariants({ size: "lg" })}>
              Go to Portfolios
            </Link>
          }
        />
      </div>
    );
  }

  const sectorGroups = groupBySector(summary.holdings, summary.closedPositions);
  const sectorSlices = sectorGroups
    .filter((g) => g.value > 0)
    .map((g) => ({ sector: g.sector, pct: g.pct, value: g.value }));
  const etfValue = sectorGroups.find((g) => g.sector === "ETFs")?.value ?? 0;
  const holdingsValue = sectorGroups.reduce((sum, g) => sum + g.value, 0);
  const etfPlan = planEtfTarget(
    etfValue,
    holdingsValue,
    summary.cashBalance === null ? null : Number(summary.cashBalance),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Everything you hold in the selected portfolio — portfolios are never combined."
      />
      <PortfolioPicker
        portfolios={summary.portfolios}
        selectedId={summary.selectedPortfolioId}
        range={range}
      />
      <div className="space-y-2">
        <TimeRangeSelector current={range} basePath="/dashboard" portfolioId={summary.selectedPortfolioId} />
        <p className="text-muted-foreground text-xs">
          The period applies to realized P&amp;L (money from shares you sold). Unrealized G/L is always since
          you bought, and Today is today&apos;s price move.
        </p>
      </div>
      <PortfolioSummaryCard
        portfolio={summary}
        cash={{
          balance: summary.cashBalance,
          crypto: summary.cryptoValue,
          accountValue: summary.accountValue,
          asOf: summary.cashAsOf,
        }}
        rangeLabel={range === "all" ? undefined : timeRangeLabel(range)}
      />
      <StockPnlTable holdings={summary.holdings} closedPositions={summary.closedPositions} />
      <SectorAllocationChart slices={sectorSlices} />
      <EtfTargetCard plan={etfPlan} />
      <TopMovers holdings={summary.holdings} />
      <AllocationChart holdings={summary.holdings} />
      {summary.largestPositions.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Largest positions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {summary.largestPositions.map((holding) => (
              <Link
                key={holding.companyId}
                href={`/companies/${holding.ticker}`}
                className="hover:bg-accent focus-visible:ring-ring rounded-md border p-3 transition-colors outline-none focus-visible:ring-2"
              >
                <p className="font-medium">{holding.ticker}</p>
                <p className="text-muted-foreground text-xs">{Number(holding.allocationPct).toFixed(1)}%</p>
                <p className="text-sm tabular-nums">
                  {formatMoney(holding.marketValue ?? holding.costBasis)}
                </p>
                {holding.unrealizedGainLossPct !== null ? (
                  <p className={`text-xs tabular-nums ${gainLossClassName(holding.unrealizedGainLoss)}`}>
                    {gainLossArrow(holding.unrealizedGainLoss)}
                    {formatPercent(holding.unrealizedGainLossPct)}
                  </p>
                ) : null}
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
