import { describe, expect, it } from "vitest";

import { planEtfTarget } from "./etf-target";

describe("planEtfTarget", () => {
  it("computes the move and add-new-money amounts that reach the target", () => {
    const plan = planEtfTarget(10_000, 100_000, 12_000, 50);

    expect(plan.currentPct).toBe(10);
    expect(plan.moveFromStocks).toBe(40_000); // 50% of 100k = 50k needed, 10k held
    expect(plan.addNewMoney).toBe(80_000); // (10k + 80k) / (100k + 80k) = 50%
    expect((10_000 + plan.addNewMoney) / (100_000 + plan.addNewMoney)).toBeCloseTo(0.5);
    expect(plan.cashAvailable).toBe(12_000);
  });

  it("needs nothing once the target is met", () => {
    const plan = planEtfTarget(60_000, 100_000);
    expect(plan.moveFromStocks).toBe(0);
    expect(plan.addNewMoney).toBe(0);
  });

  it("handles an empty portfolio", () => {
    expect(planEtfTarget(0, 0).currentPct).toBe(0);
  });
});
