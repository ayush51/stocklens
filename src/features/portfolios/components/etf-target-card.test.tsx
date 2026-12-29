import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { planEtfTarget } from "@/features/portfolios/lib/etf-target";
import { EtfTargetCard } from "./etf-target-card";

describe("EtfTargetCard", () => {
  it("offers target presets that keep the period, marking the current one", () => {
    const html = renderToStaticMarkup(
      <EtfTargetCard plan={planEtfTarget(10_000, 100_000, 12_000, 40)} range="ytd" />,
    );

    expect(html).toContain("Goal: 40%");
    expect(html).toContain('href="/dashboard?range=ytd&amp;etf=30"');
    expect(html).toContain('href="/dashboard?range=ytd"'); // 50% is the default, so no etf param
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain("$30,000.00"); // 40% of 100k needs 40k, 10k held
  });
});
