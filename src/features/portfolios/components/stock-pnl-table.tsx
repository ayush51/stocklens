import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DEEP_LOSS_THRESHOLD_PCT,
  type ClosedPositionSummary,
  type HoldingSummary,
} from "@/features/portfolios/server/aggregate";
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

function toRows(holdings: HoldingSummary[], closed: ClosedPositionSummary[]): Row[] {
  const open: Row[] = holdings.map((h) => ({
    key: h.companyId,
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
  const sold: Row[] = closed.map((c) => ({
    key: c.companyId,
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
  // Best to worst; stocks with no total yet (no live quote) sink to the bottom.
  return [...open, ...sold].sort(
    (a, b) =>
      (b.total === null ? -Infinity : Number(b.total)) - (a.total === null ? -Infinity : Number(a.total)),
  );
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
 * Money actually made or lost on each stock: realized (shares already sold)
 * plus unrealized (shares still held). Facts only — the flags describe a
 * position's size and drawdown, they are not buy/sell/hold advice.
 */
export function StockPnlTable({
  holdings,
  closedPositions,
}: {
  holdings: HoldingSummary[];
  closedPositions: ClosedPositionSummary[];
}) {
  const rows = toRows(holdings, closedPositions);
  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profit &amp; loss by stock</CardTitle>
        <CardDescription>
          Realized (already sold) + unrealized (still held), best to worst. Realized comes from Robinhood and
          isn&apos;t adjusted for wash sales.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
                  <Money value={row.total} tracked={row.realizedTracked || row.isClosed === false} />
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
      </CardContent>
    </Card>
  );
}
