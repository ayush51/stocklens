import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { HoldingSummary } from "@/features/portfolios/server/aggregate";
import { HoldingsTable } from "./holdings-table";

function row(ticker: string, value: string, assetType: "STOCK" | "ETF" = "STOCK"): HoldingSummary {
  return {
    companyId: ticker,
    ticker,
    name: `${ticker} Inc`,
    assetType,
    quantity: "1",
    averageCost: value,
    costBasis: value,
    realizedGainLoss: "0",
    realizedGainLossTracked: true,
    price: value,
    marketValue: value,
    unrealizedGainLoss: "10",
    unrealizedGainLossPct: "1",
    totalGainLoss: "10",
    dailyGainLoss: null,
    dailyGainLossPct: null,
    allocationPct: "5",
    isStale: false,
    quoteUnavailable: false,
    isOverConcentrationThreshold: false,
    isDeepLoss: false,
  };
}

describe("HoldingsTable", () => {
  it("groups into collapsed sector cards, largest sector first, hiding the rows until opened", () => {
    const html = renderToStaticMarkup(
      <HoldingsTable rows={[row("KO", "100"), row("NVDA", "900"), row("AMD", "300")]} groupBySector />,
    );

    expect(html.indexOf("Semiconductors")).toBeLessThan(html.indexOf("Consumer Staples"));
    expect(html).toContain("2 stocks");
    expect(html).toContain("1 stock ");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain(">NVDA<"); // collapsed — rows aren't rendered
    expect(html).toContain("Expand all");
  });

  it("shows a flat table with every row when not grouped", () => {
    const html = renderToStaticMarkup(
      <HoldingsTable rows={[row("VOO", "500", "ETF"), row("SMH", "200", "ETF")]} />,
    );
    expect(html).toContain(">VOO<");
    expect(html).toContain(">SMH<");
    expect(html).not.toContain("Expand all");
  });
});
