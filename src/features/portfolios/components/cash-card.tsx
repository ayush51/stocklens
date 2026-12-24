import { Banknote, Bitcoin, Wallet } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/features/portfolios/lib/format";

function Tile({
  icon: Icon,
  label,
  value,
  note,
  emphasis = false,
}: {
  icon: typeof Wallet;
  label: string;
  value: string | null;
  note?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-4 ${emphasis ? "bg-muted/40" : ""}`}>
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Icon className="size-3.5" />
        {label}
        {value === null ? (
          <Badge
            variant="outline"
            className="px-1 py-0 text-[10px]"
            title="Recorded the next time your Robinhood account is synced."
          >
            not synced
          </Badge>
        ) : null}
      </p>
      <p className={`mt-1 font-semibold tabular-nums ${emphasis ? "text-2xl" : "text-xl"}`}>
        {formatMoney(value)}
      </p>
      {note ? <p className="text-muted-foreground mt-0.5 text-xs">{note}</p> : null}
    </div>
  );
}

/**
 * Cash and crypto, kept out of the shares figures on purpose: cost basis,
 * market value and the sector views are about positions; this is the money
 * that sits beside them.
 */
export function CashCard({
  cash,
  crypto,
  accountValue,
  asOf,
}: {
  cash: string | null;
  crypto: string | null;
  accountValue: string | null;
  asOf: Date | null;
}) {
  const cryptoShare =
    crypto !== null && accountValue !== null && Number(accountValue) > 0
      ? `${((Number(crypto) / Number(accountValue)) * 100).toFixed(1)}% of account`
      : undefined;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cash &amp; crypto</CardTitle>
        <CardDescription>
          Not part of the share totals above.
          {asOf ? ` As of the last sync, ${asOf.toLocaleString()}.` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-3">
        <Tile icon={Banknote} label="Available cash" value={cash} emphasis />
        <Tile icon={Bitcoin} label="Crypto" value={crypto} note={cryptoShare} />
        <Tile icon={Wallet} label="Account value (shares + cash + crypto)" value={accountValue} />
      </CardContent>
    </Card>
  );
}
