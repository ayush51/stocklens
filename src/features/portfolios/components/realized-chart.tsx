"use client";

import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import type { RealizedSeries, SeriesGranularity } from "@/features/portfolios/lib/realized-series";

const chartConfig = { cumulative: { label: "Realized P&L", color: "var(--chart-1)" } } satisfies ChartConfig;

function money(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function label(bucket: string, g: SeriesGranularity): string {
  const date = new Date(bucket);
  switch (g) {
    case "hour":
      return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        timeZone: "UTC",
      });
    case "month":
      return date.toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" });
    default:
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
  }
}

/**
 * Cumulative realized P&L over the selected period: the running total of
 * money made or lost on shares sold, starting from $0 at the period's start.
 */
export function RealizedChart({
  series,
  periodLabel,
}: {
  series: RealizedSeries | null;
  periodLabel: string;
}) {
  if (!series) return null;

  const data = series.points.map((p) => ({ ...p, label: label(p.bucket, series.granularity) }));
  const values = data.map((d) => d.cumulative);
  const down = series.total < 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Realized P&amp;L over time ({periodLabel})</CardTitle>
        <CardDescription>
          Running total of gains and losses from shares you sold, by{" "}
          {series.granularity === "hour" ? "hour" : series.granularity}. Currently{" "}
          <span
            className={
              down ? "text-destructive font-medium" : "font-medium text-emerald-600 dark:text-emerald-400"
            }
          >
            {money(series.total)}
          </span>
          . Robinhood&apos;s figures, not adjusted for wash sales.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[240px] w-full">
          <AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
            <defs>
              <linearGradient id="realizedFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-cumulative)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-cumulative)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={32} fontSize={11} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={56}
              fontSize={11}
              tickFormatter={money}
              domain={[Math.min(0, ...values), Math.max(0, ...values)]}
            />
            <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.6} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, _name, item) => (
                    <div className="flex w-full flex-col gap-0.5">
                      <span className="font-medium tabular-nums">{money(Number(value))} total</span>
                      <span className="text-muted-foreground tabular-nums">
                        {money((item.payload as { gain: number }).gain)} in this {series.granularity}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Area
              dataKey="cumulative"
              type="stepAfter"
              stroke="var(--color-cumulative)"
              strokeWidth={2}
              fill="url(#realizedFill)"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
