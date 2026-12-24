import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PortfolioSummaryCard } from "./portfolio-summary";

const portfolio = {
  investedCapital: "121303",
  estimatedMarketValue: "115000",
  isPartial: false,
  totalUnrealizedGainLoss: "-6303",
  totalUnrealizedGainLossPct: "-5.2",
  totalDailyGainLoss: "100",
  totalGainLoss: "-6000",
  totalRealizedGainLoss: "-703",
  isRealizedGainLossPartial: false,
  concentrationWarnings: [],
};

describe("PortfolioSummaryCard", () => {
  it("labels cost basis honestly and names the realized period when given", () => {
    const html = renderToStaticMarkup(<PortfolioSummaryCard portfolio={portfolio} rangeLabel="YTD" />);

    expect(html).toContain("Cost basis (shares held)");
    expect(html).toContain("Realized G/L (YTD)");
    expect(html).not.toContain("Cash available");
  });

  it("uses the plain realized label with no period", () => {
    const html = renderToStaticMarkup(<PortfolioSummaryCard portfolio={portfolio} />);
    expect(html).toContain("Realized G/L");
    expect(html).not.toContain("Realized G/L (");
  });
});
