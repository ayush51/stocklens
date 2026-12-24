import { describe, expect, it } from "vitest";

import { parseCryptoPositions } from "./crypto";

describe("parseCryptoPositions", () => {
  it("computes value and gain/loss, largest holding first", () => {
    const rows = parseCryptoPositions([
      { symbol: "DOGE", name: "Dogecoin", quantity: "100", costBasis: "20", price: "0.1" },
      { symbol: "BTC", name: "Bitcoin", quantity: "0.5", costBasis: "20000", price: "40000" },
    ]);

    expect(rows?.map((r) => r.symbol)).toEqual(["BTC", "DOGE"]);
    expect(Number(rows?.[0].value)).toBe(20000);
    expect(Number(rows?.[0].gainLoss)).toBe(0);
    expect(Number(rows?.[1].value)).toBe(10);
    expect(Number(rows?.[1].gainLoss)).toBe(-10);
    expect(Number(rows?.[1].gainLossPct)).toBe(-50);
  });

  it("skips malformed entries and gives no % without a cost basis", () => {
    const rows = parseCryptoPositions([
      { symbol: "ETH", quantity: "1", costBasis: "0", price: "3000" },
      { symbol: "BAD", quantity: "x", costBasis: "1", price: "1" },
      "junk",
      null,
    ]);

    expect(rows).toHaveLength(1);
    expect(rows?.[0].gainLossPct).toBeNull();
    expect(rows?.[0].name).toBe("ETH");
  });

  it("returns null when the column isn't a list", () => {
    expect(parseCryptoPositions(null)).toBeNull();
    expect(parseCryptoPositions({ a: 1 })).toBeNull();
  });
});
