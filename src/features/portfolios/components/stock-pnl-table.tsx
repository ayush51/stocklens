import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GainPill } from "@/features/portfolios/components/gain-pill";
import {
  DEEP_LOSS_THRESHOLD_PCT,
  type ClosedPositionSummary,
  type HoldingSummary,
} from "@/features/portfolios/server/aggregate";
import { groupBySector, sectorColor } from "@/features/portfolios/lib/sectors";
import { formatMoney, formatPercent, gainLossClassName } from "@/features/portfolios/lib/format";

interface Row {
  key: string;
  ticker: string;
  name: string;
  isClosed: boolean;
  realized: string;
  realizedTracked: boolean;
  unrealized: string | null;
  unrealizedPct: string | null;
  total: string | null;
  allocationPct: string | null;
  isOverConcentrationThreshold: boolean;
  isDeepLoss: boolean;
}

const GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1.6fr)_1fr_1fr_1.1fr]";

function totalOf(row: Row): number {
  return row.total === null ? Number.NEGATIVE_INFINITY : Number(row.total);
}

/** Best to worst within a sector; stocks with no total yet (no live quote) sink to the bottom. */
function toRows(holdings: HoldingSummary[], closed: ClosedPositionSummary[]): Row[] {
  const open: Row[] = holdings.map((h, i) => ({
    key: `${h.companyId}-${i}`,
    ticker: h.ticker,
    name: h.name,
    isClosed: false,
    realized: h.realizedGainLoss,
    realizedTracked: h.realizedGainLossTracked,
    unrealized: h.unrealizedGainLoss,
    unrealizedPct: h.unrealizedGainLossPct,
    total: h.totalGainLoss,
    allocationPct: h.allocationPct,
    isOverConcentrationThreshold: h.isOverConcentrationThreshold,
    isDeepLoss: h.isDeepLoss,
  }));
  const sold: Row[] = closed.map((c, i) => ({
    key: `sold-${c.companyId}-${i}`,
    ticker: c.ticker,
    name: c.name,
    isClosed: true,
    realized: c.realizedGainLoss,
    realizedTracked: c.realizedGainLossTracked,
    unrealized: null,
    unrealizedPct: null,
    total: c.realizedGainLoss,
    allocationPct: null,
    isOverConcentrationThreshold: false,
    isDeepLoss: false,
  }));
  return [...open, ...sold].sort((a, b) => totalOf(b) - totalOf(a));
}

function Amount({ value, tracked = true }: { value: string | null; tracked?: boolean }) {
  if (value === null || !tracked) return <span className="text-muted-foreground">—</span>;
  return <span className={gainLossClassName(value)}>{formatMoney(value)}</span>;
}

/**
 * Money actually made or lost on each stock, grouped by sector into
 * collapsible sections: realized (shares already sold) plus unrealized
 * (shares still held). Facts only — the flags describe a position's size
 * and drawdown, they are not buy/sell/hold advice.
 */
export function StockPnlTable({
  holdings,
  closedPositions,
}: {
  holdings: HoldingSummary[];
  closedPositions: ClosedPositionSummary[];
}) {
  const groups = groupBySector(holdings, closedPositions);
  if (groups.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profit &amp; loss by sector</CardTitle>
        <CardDescription>
          Tap a sector to open it. Total = realized (already sold) + unrealized (still held). Realized comes
          from Robinhood and isn&apos;t adjusted for wash sales.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {groups.map((group) => {
          const rows = toRows(group.holdings, group.closed);
          const maxAbs = Math.max(1, ...rows.map((r) => Math.abs(r.total === null ? 0 : Number(r.total))));
          return (
            <details key={group.sector} className="group bg-card overflow-hidden rounded-xl border">
              <summary className="hover:bg-muted/40 flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90" />
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: sectorColor(group.sector) }}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{group.sector}</p>
                  <p className="text-muted-foreground text-xs">
                    {group.holdings.length} held
                    {group.closed.length > 0 ? ` · ${group.closed.length} sold` : ""}
                    {group.value > 0 ? ` · ${group.pct.toFixed(1)}% of portfolio` : ""}
                  </p>
                </div>
                <div className="hidden w-24 sm:block" aria-hidden="true">
                  <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, group.pct * 2)}%`,
                        backgroundColor: sectorColor(group.sector),
                      }}
                    />
                  </div>
                </div>
                <span className="text-muted-foreground hidden w-24 text-right text-sm tabular-nums md:block">
                  {group.value > 0 ? formatMoney(String(group.value)) : ""}
                </span>
                <GainPill value={String(group.total)}>{formatMoney(String(group.total))}</GainPill>
              </summary>

              <div className="bg-muted/20 border-t">
                <div
                  className={`${GRID} text-muted-foreground px-4 py-2 text-[11px] font-medium tracking-wide uppercase`}
                >
                  <span>Stock</span>
                  <span className="hidden text-right sm:block">Realized</span>
                  <span className="hidden text-right sm:block">Unrealized</span>
                  <span className="text-right">Total</span>
                </div>
                <ul className="divide-y">
                  {rows.map((row) => {
                    const total = row.total === null ? 0 : Number(row.total);
                    return (
                      <li key={row.key} className={`${GRID} hover:bg-muted/50 px-4 py-2.5`}>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link href={`/companies/${row.ticker}`} className="font-semibold hover:underline">
                              {row.ticker}
                            </Link>
                            {row.isClosed ? <Badge variant="outline">sold</Badge> : null}
                            {row.isOverConcentrationThreshold && row.allocationPct !== null ? (
                              <Badge
                                variant="destructive"
                                title="Share of portfolio value is above the concentration threshold"
                              >
                                {Number(row.allocationPct).toFixed(1)}% of portfolio
                              </Badge>
                            ) : null}
                            {row.isDeepLoss ? (
                              <Badge
                                variant="outline"
                                title={`Down at least ${DEEP_LOSS_THRESHOLD_PCT}% from average cost`}
                              >
                                down {DEEP_LOSS_THRESHOLD_PCT}%+
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-muted-foreground truncate text-xs">{row.name}</p>
                        </div>
                        <span className="hidden text-right text-sm tabular-nums sm:block">
                          <Amount value={row.realized} tracked={row.realizedTracked} />
                        </span>
                        <span className="hidden text-right text-sm tabular-nums sm:block">
                          <Amount value={row.unrealized} />
                          {row.unrealizedPct !== null ? (
                            <span className="text-muted-foreground block text-xs">
                              {formatPercent(row.unrealizedPct)}
                            </span>
                          ) : null}
                        </span>
                        <div className="text-right">
                          {row.total === null || (row.isClosed && !row.realizedTracked) ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <>
                              <GainPill value={row.total}>{formatMoney(row.total)}</GainPill>
                              <div className="bg-muted mt-1.5 ml-auto h-1 w-full max-w-24 overflow-hidden rounded-full">
                                <div
                                  className={`h-full rounded-full ${total < 0 ? "bg-rose-500" : "bg-emerald-500"}`}
                                  style={{ width: `${Math.max(4, (Math.abs(total) / maxAbs) * 100)}%` }}
                                />
                              </div>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
