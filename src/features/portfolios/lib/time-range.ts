/** Client-safe time-range helpers for the dashboard's realized-P&L period selector. */

export const TIME_RANGES = [
  { key: "1d", label: "1D" },
  { key: "1w", label: "1W" },
  { key: "2w", label: "2W" },
  { key: "3w", label: "3W" },
  { key: "1m", label: "1M" },
  { key: "3m", label: "3M" },
  { key: "5m", label: "5M" },
  { key: "ytd", label: "YTD" },
  { key: "1y", label: "1Y" },
  { key: "all", label: "All" },
] as const;

export type TimeRangeKey = (typeof TIME_RANGES)[number]["key"];

export const DEFAULT_TIME_RANGE: TimeRangeKey = "all";

const KEYS = new Set<string>(TIME_RANGES.map((r) => r.key));

/** Unknown / missing values fall back to the default rather than erroring — it's a URL param. */
export function parseTimeRange(value: string | string[] | undefined): TimeRangeKey {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && KEYS.has(raw) ? (raw as TimeRangeKey) : DEFAULT_TIME_RANGE;
}

export function timeRangeLabel(key: TimeRangeKey): string {
  return TIME_RANGES.find((r) => r.key === key)?.label ?? "All";
}

const DAY_MS = 24 * 60 * 60 * 1000;

function monthsAgo(now: Date, months: number): Date {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d;
}

/**
 * Start of the window (inclusive), or null for "all time". Rolling windows
 * back from `now`, except YTD, which starts at Jan 1 midnight US Eastern —
 * the same boundary Robinhood uses for its year-to-date figures.
 */
export function timeRangeStart(key: TimeRangeKey, now: Date = new Date()): Date | null {
  switch (key) {
    case "1d":
      return new Date(now.getTime() - DAY_MS);
    case "1w":
      return new Date(now.getTime() - 7 * DAY_MS);
    case "2w":
      return new Date(now.getTime() - 14 * DAY_MS);
    case "3w":
      return new Date(now.getTime() - 21 * DAY_MS);
    case "1m":
      return monthsAgo(now, 1);
    case "3m":
      return monthsAgo(now, 3);
    case "5m":
      return monthsAgo(now, 5);
    case "1y":
      return monthsAgo(now, 12);
    case "ytd": {
      const year = Number(
        new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(now),
      );
      // Midnight Jan 1 Eastern is always UTC-5 (EST) — DST doesn't apply in January.
      return new Date(Date.UTC(year, 0, 1, 5, 0, 0));
    }
    case "all":
      return null;
  }
}
