"use client";

import { Cell, Pie, PieChart } from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

export interface SectorSlice {
  sector: string;
  pct: number;
  value: number;
}

import { sectorColor } from "@/features/portfolios/lib/sectors";

/** Share of held value by sector — ETFs are their own slice. */
export function SectorAllocationChart({ slices }: { slices: SectorSlice[] }) {
  const data = slices.filter((s) => s.pct > 0);
  if (data.length === 0) return null;

  const chartConfig: ChartConfig = Object.fromEntries(data.map((d) => [d.sector, { label: d.sector }]));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sector allocation</CardTitle>
        <p className="text-muted-foreground text-xs">
          Share of held value by sector — market value where known, cost basis as a fallback. Cash and crypto
          are not included.
        </p>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col xl:flex-row">
        <ChartContainer config={chartConfig} className="aspect-square h-[220px] w-[220px] shrink-0">
          <PieChart>
            <ChartTooltip
              content={<ChartTooltipContent formatter={(value) => `${Number(value).toFixed(1)}%`} />}
            />
            <Pie data={data} dataKey="pct" nameKey="sector" innerRadius={55} outerRadius={95} strokeWidth={2}>
              {data.map((entry) => (
                <Cell key={entry.sector} fill={sectorColor(entry.sector)} />
              ))}
            </Pie>
          </PieChart>
        </ChartContainer>
        <ul className="grid w-full grid-cols-1 gap-x-6 gap-y-1.5 text-sm">
          {data.map((entry) => (
            <li key={entry.sector} className="flex items-center gap-2">
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: sectorColor(entry.sector) }}
              />
              <span className="truncate">{entry.sector}</span>
              <span className="text-muted-foreground ml-auto tabular-nums">{entry.pct.toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
