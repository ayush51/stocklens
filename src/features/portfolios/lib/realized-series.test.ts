import { describe, expect, it } from "vitest";

import { buildRealizedSeries, pickGranularity } from "./realized-series";

const d = (iso: string) => new Date(iso);

describe("pickGranularity", () => {
  it("scales the bucket size with the span", () => {
    const day = 24 * 60 * 60 * 1000;
    expect(pickGranularity(day)).toBe("hour");
    expect(pickGranularity(14 * day)).toBe("day");
    expect(pickGranularity(180 * day)).toBe("week");
    expect(pickGranularity(700 * day)).toBe("month");
  });
});

describe("buildRealizedSeries", () => {
  it("returns null when no trade falls in the period", () => {
    expect(buildRealizedSeries([], null, d("2026-12-24T12:00:00Z"))).toBeNull();
    expect(
      buildRealizedSeries(
        [{ soldAt: d("2025-01-01T00:00:00Z"), realizedGain: 5 }],
        d("2026-01-01T00:00:00Z"),
        d("2026-12-24T00:00:00Z"),
      ),
    ).toBeNull();
  });

  it("zero-fills empty days and accumulates a running total", () => {
    const series = buildRealizedSeries(
      [
        { soldAt: d("2026-12-20T15:00:00Z"), realizedGain: -100 },
        { soldAt: d("2026-12-20T18:00:00Z"), realizedGain: 40 },
        { soldAt: d("2026-12-23T15:00:00Z"), realizedGain: 25 },
      ],
      d("2026-12-17T12:00:00Z"),
      d("2026-12-24T12:00:00Z"),
    );

    expect(series?.granularity).toBe("day");
    const byDay = Object.fromEntries(series!.points.map((p) => [p.bucket.slice(0, 10), p]));
    expect(byDay["2026-12-20"].gain).toBe(-60);
    expect(byDay["2026-12-20"].cumulative).toBe(-60);
    expect(byDay["2026-12-21"].gain).toBe(0);
    expect(byDay["2026-12-21"].cumulative).toBe(-60);
    expect(byDay["2026-12-23"].cumulative).toBe(-35);
    expect(series?.total).toBe(-35);
    // evenly spaced: one point per day from the 17th through the 24th
    expect(series?.points).toHaveLength(8);
  });

  it("starts all-time at the first trade and buckets by month", () => {
    const series = buildRealizedSeries(
      [
        { soldAt: d("2025-01-15T00:00:00Z"), realizedGain: 10 },
        { soldAt: d("2026-12-02T00:00:00Z"), realizedGain: -4 },
      ],
      null,
      d("2026-12-24T00:00:00Z"),
    );

    expect(series?.granularity).toBe("month");
    expect(series?.points[0].bucket).toBe("2025-01-01T00:00:00.000Z");
    expect(series?.points.at(-1)?.bucket).toBe("2026-12-01T00:00:00.000Z");
    expect(series?.total).toBe(6);
  });
});
