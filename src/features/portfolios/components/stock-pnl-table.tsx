import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DEEP_LOSS_THRESHOLD_PCT,
  type ClosedPositionSummary,
  type HoldingSummary,
} from "@/features/portfolios/server/aggregate";
import { groupBySector } from "@/features/portfolios/lib/sectors";
import {
  formatMoney,
  gainLossArrow,
  gainLossClassName,
  formatPercent,
} from "@/features/portfolios/lib/format";

interface Row {
  key: string;
  ticker: string;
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

function totalOf(row: Row): number {
  return row.total === null ? Number.NEGATIVE_INFINITY : Number(row.total);
}

/** Best to worst within a sector; stocks with no total yet (no live quote) sink to the bottom. */
function toRows(holdings: HoldingSummary[], closed: ClosedPositionSummary[]): Row[] {
  const open: Row[] = holdings.map((h, i) => ({
    // companyId alone isn't unique: the same stock can be held in two portfolios.
    key: `${h.companyId}-${i}`,
    ticker: h.ticker,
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

function Money({ value, tracked = true }: { value: string | null; tracked?: boolean }) {
  if (value === null || !tracked) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={gainLossClassName(value)}>
      {gainLossArrow(value)}
      {formatMoney(value)}
    </span>
  );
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
          Open a sector to see each stock: realized (already sold) + unrealized (still held), best to worst.
          Realized comes from Robinhood and isn&apos;t adjusted for wash sales.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {groups.map((group) => {
          const rows = toRows(group.holdings, group.closed);
          const heldCount = group.holdings.length;
          return (
            <details key={group.sector} className="group rounded-lg border">
              <summary className="hover:bg-muted/50 flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-90" />
                <span className="font-medium">{group.sector}</span>
                <span className="text-muted-foreground text-xs">
                  {heldCount} held
                  {group.closed.length > 0 ? ` · ${group.closed.length} sold` : ""}
                </span>
                <span className="text-muted-foreground ml-auto hidden text-xs tabular-nums sm:inline">
                  {group.pct.toFixed(1)}% · {formatMoney(String(group.value))}
                </span>
                <span className="text-sm font-semibold tabular-nums">
                  <Money value={String(group.total)} />
                </span>
              </summary>
              <div className="border-t px-1 pb-1">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Stock</TableHead>
                      <TableHead className="text-right">Realized</TableHead>
                      <TableHead className="text-right">Unrealized</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Flags</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.key}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-1.5">
                            <Link href={`/companies/${row.ticker}`} className="hover:underline">
                              {row.ticker}
                            </Link>
                            {row.isClosed ? <Badge variant="outline">sold</Badge> : null}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Money value={row.realized} tracked={row.realizedTracked} />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <Money value={row.unrealized} />
                          {row.unrealizedPct !== null ? (
                            <span className="text-muted-foreground ml-1 text-xs">
                              ({formatPercent(row.unrealizedPct)})
                            </span>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          <Money value={row.total} tracked={row.realizedTracked || !row.isClosed} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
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
                                down {DEEP_LOSS_THRESHOLD_PCT}%+ from cost
                              </Badge>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
