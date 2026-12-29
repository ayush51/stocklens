import { describe, expect, it } from "vitest";

import { LOSS_DEDUCTION_LIMIT, TAX_RATE, summarizeTax, washSaleWatch } from "./tax";

describe("summarizeTax", () => {
  it("taxes a net gain at the effective rate", () => {
    const s = summarizeTax(1000);
    expect(s.estimatedTax).toBeCloseTo(1000 * TAX_RATE);
    expect(s.lossDeductible).toBe(0);
    expect(s.deductionRoomLeft).toBe(LOSS_DEDUCTION_LIMIT);
  });

  it("deducts a small net loss and shows the room left under the cap", () => {
    const s = summarizeTax(-703);
    expect(s.estimatedTax).toBe(0);
    expect(s.lossDeductible).toBe(703);
    expect(s.deductionRoomLeft).toBe(2297);
    expect(s.estimatedTaxSavedFromLoss).toBeCloseTo(703 * TAX_RATE);
    expect(s.lossCarryforward).toBe(0);
  });

  it("caps the deduction and carries the rest forward", () => {
    const s = summarizeTax(-5000);
    expect(s.lossDeductible).toBe(3000);
    expect(s.deductionRoomLeft).toBe(0);
    expect(s.lossCarryforward).toBe(2000);
  });
});

describe("washSaleWatch", () => {
  const now = new Date("2026-12-24T12:00:00Z");
  const d = (iso: string) => new Date(iso);

  it("lists recent loss sales with the first safe rebuy date (sale + 31 days)", () => {
    const rows = washSaleWatch(
      [
        { ticker: "ORCL", soldAt: d("2026-12-14T21:00:00Z"), realizedGain: -546 },
        { ticker: "META", soldAt: d("2026-11-30T14:00:00Z"), realizedGain: -102 },
        { ticker: "NBIS", soldAt: d("2026-11-23T15:00:00Z"), realizedGain: -773 }, // window ended Dec 24
        { ticker: "PLTR", soldAt: d("2026-12-10T15:00:00Z"), realizedGain: 400 }, // a gain — no wash sale
      ],
      now,
    );

    expect(rows.map((r) => r.ticker)).toEqual(["META", "ORCL"]);
    expect(rows[0].safeToRebuyOn.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(rows[1].safeToRebuyOn.toISOString().slice(0, 10)).toBe("2027-01-14");
  });

  it("sums multiple loss sales of one ticker and uses the latest sale for the window", () => {
    const rows = washSaleWatch(
      [
        { ticker: "AVGO", soldAt: d("2026-12-14T17:00:00Z"), realizedGain: -8 },
        { ticker: "AVGO", soldAt: d("2026-12-20T17:00:00Z"), realizedGain: -2 },
      ],
      now,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].loss).toBe(10);
    expect(rows[0].safeToRebuyOn.toISOString().slice(0, 10)).toBe("2027-01-20");
  });
});
