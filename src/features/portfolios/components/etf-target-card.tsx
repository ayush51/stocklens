import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/features/portfolios/lib/format";
import type { EtfTargetPlan } from "@/features/portfolios/lib/etf-target";

/**
 * Progress toward holding a target share of the portfolio in ETFs, and the
 * two ways to close the gap. Arithmetic only — whether to sell stocks (a
 * taxable event) or add money is the user's call.
 */
export const ETF_TARGET_PRESETS = [30, 40, 50, 60, 70] as const;

export function EtfTargetCard({ plan, range = "all" }: { plan: EtfTargetPlan; range?: string }) {
  const presetHref = (pct: number) => {
    const params = new URLSearchParams();
    if (range !== "all") params.set("range", range);
    if (pct !== 50) params.set("etf", String(pct));
    const query = params.toString();
    return query ? `/dashboard?${query}` : "/dashboard";
  };

  const reached = plan.moveFromStocks === 0;
  const progress = Math.min(100, (plan.currentPct / plan.targetPct) * 100);
  const cash = plan.cashAvailable;

  return (
    <Card>
      <CardHeader>
        <CardTitle>ETF target</CardTitle>
        <CardDescription>
          Goal: {plan.targetPct}% of held positions in ETFs. Today: {plan.currentPct.toFixed(1)}%.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <nav aria-label="ETF target" className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground mr-1 text-xs">Target:</span>
          {ETF_TARGET_PRESETS.map((pct) => (
            <Link
              key={pct}
              href={presetHref(pct)}
              aria-current={pct === plan.targetPct ? "page" : undefined}
              className={buttonVariants({
                variant: pct === plan.targetPct ? "default" : "outline",
                size: "sm",
              })}
            >
              {pct}%
            </Link>
          ))}
        </nav>
        <div
          className="bg-muted h-2 overflow-hidden rounded-full"
          role="progressbar"
          aria-valuenow={Math.round(plan.currentPct)}
          aria-valuemin={0}
          aria-valuemax={plan.targetPct}
        >
          <div className="bg-chart-1 h-full rounded-full" style={{ width: `${progress}%` }} />
        </div>
        {reached ? (
          <p className="text-sm">You&apos;re at or above the target.</p>
        ) : (
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="text-muted-foreground text-xs">Move from stocks (selling = taxable)</p>
              <p className="text-lg font-semibold tabular-nums">{formatMoney(String(plan.moveFromStocks))}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-muted-foreground text-xs">Or add new money, all into ETFs</p>
              <p className="text-lg font-semibold tabular-nums">{formatMoney(String(plan.addNewMoney))}</p>
            </div>
            {cash !== null ? (
              <p className="text-muted-foreground sm:col-span-2">
                {formatMoney(String(cash))} of cash is available now — putting it in ETFs closes{" "}
                {Math.min(100, (cash / plan.moveFromStocks) * 100).toFixed(0)}% of the move-from-stocks gap
                without selling anything.
              </p>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
