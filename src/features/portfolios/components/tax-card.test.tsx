import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { summarizeTax } from "@/features/portfolios/lib/tax";
import { SyncBanner } from "./sync-banner";
import { TaxCard } from "./tax-card";

describe("TaxCard", () => {
  it("shows a net loss as a deduction with the room left, and lists wash-sale dates", () => {
    const html = renderToStaticMarkup(
      <TaxCard
        tax={summarizeTax(-703)}
        washSales={[
          {
            ticker: "ORCL",
            loss: 546,
            lastSoldAt: new Date("2026-12-14T21:00:00Z"),
            safeToRebuyOn: new Date("2027-01-14T00:00:00Z"),
          },
        ]}
      />,
    );

    expect(html).toContain("Loss you can deduct");
    expect(html).toContain("$703.00");
    expect(html).toContain("$2,297.00");
    expect(html).toContain("ORCL");
    expect(html).toContain("safe from Jan 14");
    expect(html).toContain("wash-sale adjusted");
  });

  it("says every stock is clear when there are no recent loss sales", () => {
    const html = renderToStaticMarkup(<TaxCard tax={summarizeTax(1000)} washSales={[]} />);
    expect(html).toContain("Estimated tax on gains");
    expect(html).toContain("clear to rebuy");
  });

  it("renders nothing without trades or watch rows", () => {
    expect(renderToStaticMarkup(<TaxCard tax={null} washSales={[]} />)).toBe("");
  });
});

describe("SyncBanner", () => {
  const now = new Date("2026-12-24T12:00:00Z");

  it("is calm when the sync is recent", () => {
    const html = renderToStaticMarkup(
      <SyncBanner lastSyncedAt={new Date("2026-12-24T09:00:00Z")} now={now} />,
    );
    expect(html).toContain("3 hours ago");
    expect(html).not.toContain("Ask Claude to sync");
  });

  it("warns once the data is more than a day old", () => {
    const html = renderToStaticMarkup(
      <SyncBanner lastSyncedAt={new Date("2026-12-21T12:00:00Z")} now={now} />,
    );
    expect(html).toContain("3 days ago");
    expect(html).toContain("Ask Claude to sync");
  });

  it("renders nothing for a portfolio that was never synced", () => {
    expect(renderToStaticMarkup(<SyncBanner lastSyncedAt={null} now={now} />)).toBe("");
  });
});
