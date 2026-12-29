"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const chartConfig = { totalValue: { label: "Account value", color: "var(--chart-2)" } } satisfies ChartConfig;

const money = (v: number) => `$${Math.round(v).toLocaleString()}`;

/**
 * Account value at each sync. The brokerage API offers no history, so this
 * only knows the syncs since recording began — the card says so rather than
 * drawing a line from nothing.
 */
export function ValueHistoryChart({ points }: { points: { takenAt: string; totalValue: number }[] }) {
  if (points.length === 0) return null;

  if (points.length < 2) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Account value over time</CardTitle>
          <CardDescription>
            Recording started with your last sync ({money(points[0].totalValue)}). The line appears once there
            are two syncs — each sync adds a point.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const data = points.map((p) => ({
    ...p,
    label: new Date(p.takenAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  }));
  const values = data.map((d) => d.totalValue);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max(1, (hi - lo) * 0.15);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Account value over time</CardTitle>
        <CardDescription>
          Shares + cash + crypto at each sync, {money(data[0].totalValue)} →{" "}
          {money(data[data.length - 1].totalValue)}. Includes deposits and withdrawals, so it isn&apos;t pure
          performance.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[220px] w-full">
          <AreaChart data={data} margin={{ left: 4, right: 12, top: 8 }}>
            <defs>
              <linearGradient id="valueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-totalValue)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-totalValue)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={32} fontSize={11} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={64}
              fontSize={11}
              tickFormatter={money}
              domain={[Math.floor(lo - pad), Math.ceil(hi + pad)]}
            />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value) => <span className="tabular-nums">{money(Number(value))}</span>}
                />
              }
            />
            <Area
              dataKey="totalValue"
              type="monotone"
              stroke="var(--color-totalValue)"
              strokeWidth={2}
              fill="url(#valueFill)"
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
