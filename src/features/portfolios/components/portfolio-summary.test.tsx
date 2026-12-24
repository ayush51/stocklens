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
  it("shows cash and account value, and names the realized period, when given", () => {
    const html = renderToStaticMarkup(
      <PortfolioSummaryCard
        portfolio={portfolio}
        cash={{
          balance: "13530.55",
          crypto: "1072.15",
          accountValue: "129602.70",
          asOf: new Date("2026-12-24T12:00:00Z"),
        }}
        rangeLabel="YTD"
      />,
    );

    expect(html).toContain("Cash available");
    expect(html).toContain("$13,530.55");
    expect(html).toContain("Crypto");
    expect(html).toContain("$1,072.15");
    expect(html).toContain("Account value (shares + cash + crypto)");
    expect(html).toContain("$129,602.70");
    expect(html).toContain("Realized G/L (YTD)");
    expect(html).toContain("Cost basis (shares held)");
  });

  it("flags cash as not synced yet instead of showing a made-up zero", () => {
    const html = renderToStaticMarkup(
      <PortfolioSummaryCard
        portfolio={portfolio}
        cash={{ balance: null, crypto: null, accountValue: null, asOf: null }}
      />,
    );
    expect(html).toContain("not synced");
    expect(html).not.toContain("$0.00</p>");
  });

  it("omits the cash cards when no cash data is passed (per-portfolio view)", () => {
    const html = renderToStaticMarkup(<PortfolioSummaryCard portfolio={portfolio} />);
    expect(html).not.toContain("Cash available");
    expect(html).toContain("Realized G/L");
  });
});
