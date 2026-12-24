import { describe, expect, it } from "vitest";

import { formatGroundingSources } from "./grounding-sources";

describe("formatGroundingSources", () => {
  it("lists unique https sources and caps the list", () => {
    const chunks = Array.from({ length: 8 }, (_, i) => ({
      web: { uri: `https://example.com/${i}`, title: `site${i}.com` },
    }));
    const out = formatGroundingSources([
      { web: { uri: "https://example.com/dup", title: "site0.com" } },
      ...chunks,
    ]);

    expect(out.startsWith("\n\nSources (web search):")).toBe(true);
    expect(out.match(/^- /gm)).toHaveLength(5);
    expect(out).toContain("site0.com: https://example.com/dup"); // first one wins, no duplicate title
    expect(out).not.toContain("https://example.com/0");
  });

  it("drops entries without a usable https link and falls back to the hostname", () => {
    const out = formatGroundingSources([
      { web: { uri: "http://insecure.test/x", title: "insecure" } },
      { web: { uri: null, title: "nolink" } },
      {},
      { web: { uri: "https://news.example.org/a", title: "" } },
    ]);
    expect(out).toContain("news.example.org: https://news.example.org/a");
    expect(out).not.toContain("insecure");
    expect(out).not.toContain("nolink");
  });

  it("returns nothing when there are no sources", () => {
    expect(formatGroundingSources(undefined)).toBe("");
    expect(formatGroundingSources([])).toBe("");
  });
});
