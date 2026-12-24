/** Cumulative realized P&L over time, bucketed for a chart. Pure — no I/O. */

export type SeriesGranularity = "hour" | "day" | "week" | "month";

export interface RealizedTradePoint {
  soldAt: Date;
  realizedGain: number;
}

export interface RealizedSeriesPoint {
  /** ISO timestamp of the bucket's start (UTC). */
  bucket: string;
  /** Realized in this bucket alone. */
  gain: number;
  /** Running total from the start of the period through this bucket. */
  cumulative: number;
}

export interface RealizedSeries {
  granularity: SeriesGranularity;
  points: RealizedSeriesPoint[];
  /** Realized over the whole period — the last point's cumulative. */
  total: number;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export function pickGranularity(spanMs: number): SeriesGranularity {
  if (spanMs <= 2 * DAY) return "hour";
  if (spanMs <= 62 * DAY) return "day";
  if (spanMs <= 400 * DAY) return "week";
  return "month";
}

function bucketStart(date: Date, g: SeriesGranularity): Date {
  const d = new Date(date);
  switch (g) {
    case "hour":
      d.setUTCMinutes(0, 0, 0);
      return d;
    case "day":
      d.setUTCHours(0, 0, 0, 0);
      return d;
    case "week": {
      d.setUTCHours(0, 0, 0, 0);
      const sinceMonday = (d.getUTCDay() + 6) % 7;
      d.setUTCDate(d.getUTCDate() - sinceMonday);
      return d;
    }
    case "month":
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  }
}

function nextBucket(date: Date, g: SeriesGranularity): Date {
  const d = new Date(date);
  switch (g) {
    case "hour":
      d.setUTCHours(d.getUTCHours() + 1);
      return d;
    case "day":
      d.setUTCDate(d.getUTCDate() + 1);
      return d;
    case "week":
      d.setUTCDate(d.getUTCDate() + 7);
      return d;
    case "month":
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  }
}

/**
 * Buckets trades from `start` (or the first trade, for all time) through
 * `now`, zero-filling empty buckets so the x-axis is evenly spaced. Trades
 * outside the period are ignored. Returns null when there's nothing in the
 * period to draw.
 */
export function buildRealizedSeries(
  trades: RealizedTradePoint[],
  start: Date | null,
  now: Date = new Date(),
): RealizedSeries | null {
  const inRange = trades.filter((t) => t.soldAt <= now && (start === null || t.soldAt >= start));
  if (inRange.length === 0) return null;

  const first = start ?? inRange.reduce((min, t) => (t.soldAt < min ? t.soldAt : min), inRange[0].soldAt);
  const granularity = pickGranularity(now.getTime() - first.getTime());

  const gains = new Map<number, number>();
  for (const t of inRange) {
    const key = bucketStart(t.soldAt, granularity).getTime();
    gains.set(key, (gains.get(key) ?? 0) + t.realizedGain);
  }

  const points: RealizedSeriesPoint[] = [];
  let cumulative = 0;
  const end = bucketStart(now, granularity).getTime();
  for (let b = bucketStart(first, granularity); b.getTime() <= end; b = nextBucket(b, granularity)) {
    const gain = gains.get(b.getTime()) ?? 0;
    cumulative += gain;
    points.push({
      bucket: b.toISOString(),
      gain: Math.round(gain * 100) / 100,
      cumulative: Math.round(cumulative * 100) / 100,
    });
  }

  return { granularity, points, total: points[points.length - 1]?.cumulative ?? 0 };
}
