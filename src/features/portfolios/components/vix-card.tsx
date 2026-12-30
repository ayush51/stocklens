import { Activity } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { VixReading } from "@/features/market-data/server/vix";
import { VIX_BANDS, impliedDailyMovePct, vixBand } from "@/features/market-data/lib/vix";

const TONE_TEXT = {
  good: "text-emerald-600 dark:text-emerald-400",
  neutral: "text-sky-600 dark:text-sky-400",
  warn: "text-amber-600 dark:text-amber-400",
  bad: "text-red-600 dark:text-red-400",
} as const;

const TONE_BAR = {
  good: "bg-emerald-500",
  neutral: "bg-sky-500",
  warn: "bg-amber-500",
  bad: "bg-red-500",
} as const;

// The gauge runs 0-50; anything higher pins to the right edge.
const GAUGE_MAX = 50;
const pos = (v: number) => `${Math.min(100, Math.max(0, (v / GAUGE_MAX) * 100))}%`;

/**
 * The VIX ("fear gauge"): what traders expect the S&P 500 to swing over the
 * next 30 days, with a plain-language guide to each range.
 */
export function VixCard({ vix }: { vix: VixReading | null }) {
  if (!vix) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="size-4" /> VIX (market fear gauge)
          </CardTitle>
          <CardDescription>
            Couldn&apos;t load the VIX right now. It will reappear on the next refresh.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const band = vixBand(vix.value);
  const move = impliedDailyMovePct(vix.value);
  const up = vix.change >= 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="size-4" /> VIX (market fear gauge)
        </CardTitle>
        <CardDescription>
          How much the market expects the S&amp;P 500 to swing over the next 30 days. Higher means more fear.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <p className="text-3xl font-semibold tabular-nums">{vix.value.toFixed(2)}</p>
            <p className={`text-sm tabular-nums ${up ? TONE_TEXT.bad : TONE_TEXT.good}`}>
              {up ? "▲" : "▼"} {Math.abs(vix.change).toFixed(2)} ({Math.abs(vix.changePct).toFixed(1)}%) vs
              yesterday
            </p>
          </div>
          <div>
            <p className={`text-lg font-semibold ${TONE_TEXT[band.tone]}`}>{band.label}</p>
            <p className="text-muted-foreground text-xs">{band.rangeLabel}</p>
          </div>
          {vix.yearLow !== null && vix.yearHigh !== null ? (
            <div className="text-muted-foreground text-xs">
              <p>
                1-year range <span className="tabular-nums">{vix.yearLow.toFixed(1)}</span> to{" "}
                <span className="tabular-nums">{vix.yearHigh.toFixed(1)}</span>
              </p>
              <p>
                Prices in about <span className="tabular-nums">±{move.toFixed(1)}%</span> a day for the
                S&amp;P 500
              </p>
            </div>
          ) : null}
        </div>

        <div>
          <div className="relative flex h-2.5 overflow-hidden rounded-full">
            {VIX_BANDS.map((b, i) => {
              const next = VIX_BANDS[i + 1]?.min ?? GAUGE_MAX;
              return (
                <div
                  key={b.key}
                  className={`${TONE_BAR[b.tone]} ${b.key === band.key ? "opacity-100" : "opacity-30"}`}
                  style={{ width: `${((next - b.min) / GAUGE_MAX) * 100}%` }}
                />
              );
            })}
          </div>
          <div className="relative h-3">
            <span
              className="absolute -translate-x-1/2 text-xs leading-none"
              style={{ left: pos(vix.value) }}
              aria-hidden
            >
              ▲
            </span>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {VIX_BANDS.map((b) => (
            <div
              key={b.key}
              className={`rounded-lg border p-3 text-xs ${b.key === band.key ? "bg-muted/50 ring-1 ring-current" : ""}`}
            >
              <p className={`text-sm font-semibold ${TONE_TEXT[b.tone]}`}>{b.label}</p>
              <p className="text-muted-foreground mb-1.5 tabular-nums">{b.rangeLabel}</p>
              <p>{b.meaning}</p>
              <p className="text-muted-foreground mt-1.5">{b.usually}</p>
            </div>
          ))}
        </div>

        <p className="text-muted-foreground text-xs">
          The VIX measures expected swings, not direction: it can be high in a fall or a sharp rally. It tends
          to jump when stocks drop and ease when they rise, so it is often called the fear gauge. These ranges
          are common rules of thumb, not predictions.{" "}
          {vix.source === "fred"
            ? `Showing the last daily close (${vix.asOf.toLocaleDateString("en-US", { timeZone: "UTC" })}).`
            : `As of ${vix.asOf.toLocaleString()}; may be delayed.`}
        </p>
      </CardContent>
    </Card>
  );
}
