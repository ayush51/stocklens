import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/session";
import { getDashboardSummary } from "@/features/portfolios/server/queries";
import { PortfolioSummaryCard } from "@/features/portfolios/components/portfolio-summary";
import { TopMovers } from "@/features/portfolios/components/top-movers";
import { TaxCard } from "@/features/portfolios/components/tax-card";
import { ThemeCard } from "@/features/portfolios/components/theme-card";
import { VixCard } from "@/features/portfolios/components/vix-card";
import { getVix } from "@/features/market-data/server/vix";
import { SyncBanner } from "@/features/portfolios/components/sync-banner";
import { ValueHistoryChart } from "@/features/portfolios/components/value-history-chart";
import { themeExposure } from "@/features/portfolios/lib/themes";
import { ETF_TARGET_PRESETS } from "@/features/portfolios/components/etf-target-card";
import { CryptoCard } from "@/features/portfolios/components/crypto-card";
import { RealizedChart } from "@/features/portfolios/components/realized-chart";
import { CashCard } from "@/features/portfolios/components/cash-card";
import { SectorAllocationChart } from "@/features/portfolios/components/sector-allocation-chart";
import { EtfTargetCard } from "@/features/portfolios/components/etf-target-card";
import { groupBySector, toSectorSlices } from "@/features/portfolios/lib/sectors";
import { DEFAULT_ETF_TARGET_PCT, planEtfTarget } from "@/features/portfolios/lib/etf-target";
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
  searchParams: Promise<{ range?: string | string[]; etf?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;

  const params = await searchParams;
  const range = parseTimeRange(params.range);
  const etfParam = Number(Array.isArray(params.etf) ? params.etf[0] : params.etf);
  const etfTarget = (ETF_TARGET_PRESETS as readonly number[]).includes(etfParam)
    ? etfParam
    : DEFAULT_ETF_TARGET_PCT;
  const [summary, vix] = await Promise.all([getDashboardSummary(user.id, { range }), getVix()]);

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
  const sectorSlices = toSectorSlices(sectorGroups);
  const etfValue = sectorGroups.find((g) => g.sector === "ETFs")?.value ?? 0;
  const holdingsValue = sectorGroups.reduce((sum, g) => sum + g.value, 0);
  const etfPlan = planEtfTarget(
    etfValue,
    holdingsValue,
    summary.cashBalance === null ? null : Number(summary.cashBalance),
    etfTarget,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Your synced Robinhood account. Other portfolios stay separate on the Portfolios page and are never counted here."
      />
      <SyncBanner lastSyncedAt={summary.lastSyncedAt} />
      <div className="space-y-2">
        <TimeRangeSelector current={range} basePath="/dashboard" />
        <p className="text-muted-foreground text-xs">
          The period applies to realized P&amp;L (money from shares you sold). Unrealized G/L is always since
          you bought, and Today is today&apos;s price move.
        </p>
      </div>
      <PortfolioSummaryCard
        portfolio={summary}
        rangeLabel={range === "all" ? undefined : timeRangeLabel(range)}
      />
      <RealizedChart
        series={summary.realizedSeries}
        periodLabel={range === "all" ? "all time" : timeRangeLabel(range)}
      />
      <VixCard vix={vix} />
      <CashCard
        cash={summary.cashBalance}
        crypto={summary.cryptoValue}
        accountValue={summary.accountValue}
        asOf={summary.cashAsOf}
      />
      <ValueHistoryChart points={summary.valueHistory} />
      <CryptoCard positions={summary.cryptoPositions} />
      <div className="grid gap-6 lg:grid-cols-2">
        <AllocationChart holdings={summary.holdings} />
        <SectorAllocationChart slices={sectorSlices} />
      </div>
      <ThemeCard themes={themeExposure(summary.holdings)} />
      <EtfTargetCard plan={etfPlan} range={range} />
      <TaxCard tax={summary.tax} washSales={summary.washSales} />
      <StockPnlTable holdings={summary.holdings} closedPositions={summary.closedPositions} />
      <TopMovers holdings={summary.holdings} />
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
