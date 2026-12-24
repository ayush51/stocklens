import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { ClosedPositionSummary, HoldingSummary } from "@/features/portfolios/server/aggregate";
import { StockPnlTable } from "./stock-pnl-table";

function holding(ticker: string, id: string, total: string): HoldingSummary {
  return {
    companyId: id,
    ticker,
    name: `${ticker} Inc`,
    assetType: "STOCK",
    quantity: "1",
    averageCost: "100",
    costBasis: "100",
    realizedGainLoss: "0",
    realizedGainLossTracked: true,
    price: "100",
    marketValue: "100",
    unrealizedGainLoss: total,
    unrealizedGainLossPct: "1",
    totalGainLoss: total,
    dailyGainLoss: null,
    dailyGainLossPct: null,
    allocationPct: "5",
    isStale: false,
    quoteUnavailable: false,
    isOverConcentrationThreshold: false,
    isDeepLoss: false,
  };
}

const sold: ClosedPositionSummary = {
  companyId: "s",
  ticker: "INTC",
  name: "Intel",
  assetType: "STOCK",
  realizedGainLoss: "-300",
  realizedGainLossTracked: true,
};

describe("StockPnlTable", () => {
  it("groups stocks into sector sections, best to worst, with sold positions tagged", () => {
    const html = renderToStaticMarkup(
      <StockPnlTable
        holdings={[holding("AMD", "1", "-50"), holding("NVDA", "2", "200"), holding("KO", "3", "10")]}
        closedPositions={[sold]}
      />,
    );

    expect(html).toContain("Semiconductors");
    expect(html).toContain("Consumer Staples");
    // within Semiconductors: NVDA (+200) before AMD (-50) before sold INTC (-300)
    expect(html.indexOf("NVDA")).toBeLessThan(html.indexOf("AMD"));
    expect(html.indexOf("AMD")).toBeLessThan(html.indexOf("INTC"));
    expect(html).toContain(">sold<");
    expect(html).toContain("2 held");
    expect(html).toContain("1 sold");
  });

  it("keeps the same stock held in two portfolios as separate rows without key clashes", () => {
    const html = renderToStaticMarkup(
      <StockPnlTable
        holdings={[holding("NKE", "same", "5"), holding("NKE", "same", "7")]}
        closedPositions={[]}
      />,
    );
    expect(html.match(/>NKE</g)).toHaveLength(2);
  });

  it("renders nothing when there is nothing to show", () => {
    expect(renderToStaticMarkup(<StockPnlTable holdings={[]} closedPositions={[]} />)).toBe("");
  });
});
