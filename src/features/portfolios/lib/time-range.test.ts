import { describe, expect, it } from "vitest";

import { parseTimeRange, timeRangeStart } from "./time-range";

const now = new Date("2026-12-24T15:00:00.000Z");

describe("parseTimeRange", () => {
  it("accepts known keys and falls back to all for anything else", () => {
    expect(parseTimeRange("ytd")).toBe("ytd");
    expect(parseTimeRange(["3m", "1d"])).toBe("3m");
    expect(parseTimeRange("bogus")).toBe("all");
    expect(parseTimeRange(undefined)).toBe("all");
  });
});

describe("timeRangeStart", () => {
  it("returns null for all time", () => {
    expect(timeRangeStart("all", now)).toBeNull();
  });

  it("rolls day-based windows back from now", () => {
    expect(timeRangeStart("1d", now)?.toISOString()).toBe("2026-12-23T15:00:00.000Z");
    expect(timeRangeStart("1w", now)?.toISOString()).toBe("2026-12-17T15:00:00.000Z");
    expect(timeRangeStart("3w", now)?.toISOString()).toBe("2026-12-03T15:00:00.000Z");
  });

  it("rolls month-based windows back by calendar months", () => {
    expect(timeRangeStart("1m", now)?.toISOString()).toBe("2026-11-24T15:00:00.000Z");
    expect(timeRangeStart("5m", now)?.toISOString()).toBe("2026-07-24T15:00:00.000Z");
    expect(timeRangeStart("1y", now)?.toISOString()).toBe("2025-12-24T15:00:00.000Z");
  });

  it("starts YTD at midnight Jan 1 US Eastern", () => {
    expect(timeRangeStart("ytd", now)?.toISOString()).toBe("2026-01-01T05:00:00.000Z");
    // Just after midnight UTC on Jan 1 is still Dec 31 in New York — still last year's YTD.
    expect(timeRangeStart("ytd", new Date("2027-01-01T02:00:00.000Z"))?.toISOString()).toBe(
      "2026-01-01T05:00:00.000Z",
    );
  });
});
