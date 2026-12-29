import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/features/portfolios/lib/format";
import type { ThemeExposure } from "@/features/portfolios/lib/themes";

/**
 * How much of what you hold depends on the same story. Sectors split chips,
 * cloud and power apart; themes put them back together, which is the real
 * correlation risk when one trend moves them all.
 */
export function ThemeCard({ themes }: { themes: ThemeExposure[] }) {
  const visible = themes.filter((t) => t.value > 0);
  if (visible.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Theme exposure</CardTitle>
        <CardDescription>
          Stocks that tend to move on the same news, grouped across sectors. My own grouping, not an official
          one — it lives in one file and is easy to change.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {visible.map((theme, i) => (
          <div key={theme.key} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="font-medium">{theme.label}</p>
              <p className="text-sm tabular-nums">
                <span className="font-semibold">{theme.pct.toFixed(1)}%</span>
                <span className="text-muted-foreground"> · {formatMoney(String(theme.value))}</span>
              </p>
            </div>
            <div className="bg-muted h-2 overflow-hidden rounded-full" aria-hidden="true">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, theme.pct)}%`,
                  backgroundColor:
                    theme.key === "other" ? "var(--muted-foreground)" : `var(--chart-${(i % 5) + 1})`,
                }}
              />
            </div>
            <p className="text-muted-foreground text-xs">
              {theme.holdings
                .slice(0, 10)
                .map((h) => h.ticker)
                .join(", ")}
              {theme.holdings.length > 10 ? ` +${theme.holdings.length - 10} more` : ""}
            </p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
