import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GainPill } from "@/features/portfolios/components/gain-pill";
import type { CryptoPositionRow } from "@/features/portfolios/lib/crypto";
import { formatMoney, formatPercent } from "@/features/portfolios/lib/format";

const GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_1.2fr]";

/** Price per coin: tiny-priced coins (DOGE, WIF) need more decimals than $0.00 to be readable. */
function formatPrice(price: string): string {
  const n = Number(price);
  if (n >= 1) return formatMoney(price);
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
}

function formatQuantity(quantity: string): string {
  return Number(quantity).toLocaleString(undefined, { maximumFractionDigits: 6 });
}

/** Each coin held: how much, what it's worth now, what you paid, and the gain or loss. */
export function CryptoCard({ positions }: { positions: CryptoPositionRow[] | null }) {
  if (!positions || positions.length === 0) return null;

  const totalValue = positions.reduce((sum, p) => sum + Number(p.value), 0);
  const totalCost = positions.reduce((sum, p) => sum + Number(p.costBasis), 0);
  const totalGain = totalValue - totalCost;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-3">
          Crypto
          <GainPill value={String(totalGain)}>{formatMoney(String(totalGain))}</GainPill>
        </CardTitle>
        <CardDescription>
          {formatMoney(String(totalValue))} now vs. {formatMoney(String(totalCost))} paid. Prices from the
          last sync.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-0 sm:px-0">
        <div
          className={`${GRID} text-muted-foreground border-b px-6 pb-2 text-[11px] font-medium tracking-wide uppercase`}
        >
          <span>Coin</span>
          <span className="hidden text-right sm:block">Amount</span>
          <span className="hidden text-right sm:block">Price</span>
          <span className="hidden text-right sm:block">Paid</span>
          <span className="text-right">Value / gain</span>
        </div>
        <ul className="divide-y">
          {positions.map((p) => (
            <li key={p.symbol} className={`${GRID} hover:bg-muted/50 px-6 py-3`}>
              <div className="min-w-0">
                <p className="font-semibold">{p.symbol}</p>
                <p className="text-muted-foreground truncate text-xs">{p.name}</p>
              </div>
              <span className="hidden text-right text-sm tabular-nums sm:block">
                {formatQuantity(p.quantity)}
              </span>
              <span className="hidden text-right text-sm tabular-nums sm:block">{formatPrice(p.price)}</span>
              <span className="hidden text-right text-sm tabular-nums sm:block">
                {formatMoney(p.costBasis)}
              </span>
              <div className="text-right">
                <p className="text-sm font-medium tabular-nums">{formatMoney(p.value)}</p>
                <GainPill value={p.gainLoss}>
                  {formatMoney(p.gainLoss)}
                  {p.gainLossPct !== null ? ` (${formatPercent(p.gainLossPct)})` : ""}
                </GainPill>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
