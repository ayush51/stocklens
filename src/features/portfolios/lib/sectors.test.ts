import { describe, expect, it } from "vitest";

import type { HoldingSummary } from "@/features/portfolios/server/aggregate";
import { groupBySector, sectorFor, toSectorSlices } from "./sectors";

function holding(
  ticker: string,
  value: number,
  assetType: "STOCK" | "ETF" = "STOCK",
  realized = 0,
  unrealized = 0,
): HoldingSummary {
  return {
    companyId: ticker,
    ticker,
    name: ticker,
    assetType,
    quantity: "1",
    averageCost: String(value),
    costBasis: String(value),
    realizedGainLoss: String(realized),
    realizedGainLossTracked: true,
    price: String(value),
    marketValue: String(value),
    unrealizedGainLoss: String(unrealized),
    unrealizedGainLossPct: "0",
    totalGainLoss: String(realized + unrealized),
    dailyGainLoss: null,
    dailyGainLossPct: null,
    allocationPct: "0",
    isStale: false,
    quoteUnavailable: false,
    isOverConcentrationThreshold: false,
    isDeepLoss: false,
  };
}

describe("sectorFor", () => {
  it("puts funds in ETFs regardless of ticker, and unlisted stocks in Other", () => {
    expect(sectorFor("QQQ", "ETF")).toBe("ETFs");
    expect(sectorFor("NVDA", "STOCK")).toBe("Semiconductors");
    expect(sectorFor("nvda", "STOCK")).toBe("Semiconductors");
    expect(sectorFor("ZZZZ", "STOCK")).toBe("Other");
  });
});

describe("groupBySector", () => {
  it("groups, totals and orders sectors by value, with shares summing to 100", () => {
    const groups = groupBySector(
      [
        holding("NVDA", 300, "STOCK", 10, -50),
        holding("AMD", 100),
        holding("KO", 100),
        holding("VOO", 500, "ETF"),
      ],
      [
        {
          companyId: "x",
          ticker: "INTC",
          name: "Intel",
          assetType: "STOCK",
          realizedGainLoss: "-25",
          realizedGainLossTracked: true,
        },
      ],
    );

    expect(groups.map((g) => g.sector)).toEqual(["ETFs", "Semiconductors", "Consumer Staples"]);
    const semis = groups.find((g) => g.sector === "Semiconductors");
    expect(semis?.value).toBe(400);
    expect(semis?.realized).toBe(10 - 25); // NVDA +10 and sold INTC -25
    expect(semis?.unrealized).toBe(-50);
    expect(semis?.closed).toHaveLength(1);
    expect(groups.reduce((sum, g) => sum + g.pct, 0)).toBeCloseTo(100);
  });
});

describe("toSectorSlices", () => {
  it("keeps only sectors that currently hold value", () => {
    const groups = groupBySector(
      [holding("NVDA", 300)],
      [
        {
          companyId: "x",
          ticker: "KO",
          name: "Coke",
          assetType: "STOCK",
          realizedGainLoss: "5",
          realizedGainLossTracked: true,
        },
      ],
    );
    expect(toSectorSlices(groups).map((s) => s.sector)).toEqual(["Semiconductors"]);
  });
});
