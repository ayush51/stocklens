import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { TimeRangeSelector } from "./time-range-selector";

describe("TimeRangeSelector", () => {
  it("links every period, marks the current one, and uses the bare path for All", () => {
    const html = renderToStaticMarkup(<TimeRangeSelector current="ytd" basePath="/dashboard" />);

    for (const label of ["1D", "1W", "2W", "3W", "1M", "3M", "5M", "YTD", "1Y", "All"]) {
      expect(html).toContain(`>${label}</a>`);
    }
    expect(html).toContain('href="/dashboard?range=ytd"');
    expect(html).toContain('href="/dashboard"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(
      /aria-current="page"[^>]*>YTD<|href="\/dashboard\?range=ytd"[^>]*aria-current="page"/,
    );
  });
});
