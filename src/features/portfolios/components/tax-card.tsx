import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/features/portfolios/lib/format";
import {
  LOSS_DEDUCTION_LIMIT,
  TAX_RATE,
  type TaxSummary,
  type WashSaleWatchRow,
} from "@/features/portfolios/lib/tax";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-0.5 text-lg font-semibold tabular-nums">{value}</p>
      {note ? <p className="text-muted-foreground mt-0.5 text-xs">{note}</p> : null}
    </div>
  );
}

const dateLabel = (d: Date) =>
  d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * Year-to-date realized P&L as an estimated tax position, plus the stocks
 * you can't safely rebuy yet. Estimates only: Robinhood's realized figure
 * isn't wash-sale adjusted, and the 1099-B in February is what counts.
 */
export function TaxCard({ tax, washSales }: { tax: TaxSummary | null; washSales: WashSaleWatchRow[] }) {
  if (!tax && washSales.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tax &amp; wash-sale watch</CardTitle>
        <CardDescription>
          Estimates at {(TAX_RATE * 100).toFixed(2)}% (federal 22% + VA 5.75%). Robinhood&apos;s realized
          figure isn&apos;t wash-sale adjusted — your 1099-B in February is what counts.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {tax ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Realized this year" value={formatMoney(String(tax.netRealized))} />
            {tax.netRealized >= 0 ? (
              <Stat label="Estimated tax on gains" value={formatMoney(String(tax.estimatedTax))} />
            ) : (
              <Stat
                label="Loss you can deduct"
                value={formatMoney(String(tax.lossDeductible))}
                note={`saves about ${formatMoney(String(tax.estimatedTaxSavedFromLoss))} in tax`}
              />
            )}
            <Stat
              label={`Room left under the $${LOSS_DEDUCTION_LIMIT.toLocaleString()} cap`}
              value={formatMoney(String(tax.deductionRoomLeft))}
              note={
                tax.lossCarryforward > 0
                  ? `${formatMoney(String(tax.lossCarryforward))} carries to next year`
                  : "more losses this year still count"
              }
            />
          </div>
        ) : null}

        <div>
          <p className="mb-2 text-sm font-medium">Don&apos;t rebuy yet (wash-sale window)</p>
          {washSales.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No recent loss sales — every stock is clear to rebuy.
            </p>
          ) : (
            <ul className="divide-y rounded-xl border">
              {washSales.map((row) => (
                <li key={row.ticker} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="font-semibold">{row.ticker}</span>
                  <span className="text-muted-foreground text-xs">
                    sold {dateLabel(row.lastSoldAt)} at a {formatMoney(String(row.loss))} loss
                  </span>
                  <Badge variant="outline" className="ml-auto">
                    safe from {dateLabel(row.safeToRebuyOn)}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
