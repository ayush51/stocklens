import { describe, expect, it } from "vitest";

import { impliedDailyMovePct, vixBand } from "./vix";

describe("vixBand", () => {
  it.each([
    [9, "complacent"],
    [11.99, "complacent"],
    [12, "calm"],
    [19.99, "calm"],
    [20, "elevated"],
    [29.9, "elevated"],
    [30, "fear"],
    [39.9, "fear"],
    [40, "panic"],
    [82.7, "panic"],
  ])("puts %s in %s", (value, key) => {
    expect(vixBand(value).key).toBe(key);
  });
});

describe("impliedDailyMovePct", () => {
  it("turns an annualised VIX into a one-day move", () => {
    expect(impliedDailyMovePct(16)).toBeCloseTo(1.008, 2);
  });
});
