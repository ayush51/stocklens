import { describe, expect, it } from "vitest";

import type { HoldingSummary } from "@/features/portfolios/server/aggregate";
import { themeExposure } from "./themes";

const h = (ticker: string, value: number): HoldingSummary =>
  ({ ticker, marketValue: String(value), costBasis: String(value) }) as HoldingSummary;

describe("themeExposure", () => {
  it("groups holdings by theme with shares that sum to 100", () => {
    const result = themeExposure([h("NVDA", 600), h("CRWV", 200), h("AAPL", 100), h("KO", 100)]);

    const ai = result.find((t) => t.key === "ai");
    expect(ai?.value).toBe(800);
    expect(ai?.pct).toBeCloseTo(80);
    expect(ai?.holdings.map((x) => x.ticker)).toEqual(["NVDA", "CRWV"]);
    expect(result.find((t) => t.key === "bigTech")?.pct).toBeCloseTo(10);
    expect(result.find((t) => t.key === "other")?.holdings.map((x) => x.ticker)).toEqual(["KO"]);
    expect(result.reduce((sum, t) => sum + t.pct, 0)).toBeCloseTo(100);
  });

  it("returns nothing for an empty portfolio", () => {
    expect(themeExposure([])).toEqual([]);
  });
});
