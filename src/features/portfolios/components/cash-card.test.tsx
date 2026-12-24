import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CashCard } from "./cash-card";

describe("CashCard", () => {
  it("shows cash, crypto with its share of the account, and the account total", () => {
    const html = renderToStaticMarkup(
      <CashCard
        cash="12196.22"
        crypto="1072.15"
        accountValue="128639.00"
        asOf={new Date("2026-12-24T12:00:00Z")}
      />,
    );

    expect(html).toContain("Available cash");
    expect(html).toContain("$12,196.22");
    expect(html).toContain("$1,072.15");
    expect(html).toContain("0.8% of account");
    expect(html).toContain("$128,639.00");
  });

  it("flags unsynced values instead of showing a made-up zero", () => {
    const html = renderToStaticMarkup(<CashCard cash={null} crypto={null} accountValue={null} asOf={null} />);
    expect(html).toContain("not synced");
    expect(html).not.toContain("$0.00");
  });
});
