import { describe, expect, it } from "vitest";

import { safeNextPath } from "./safe-redirect";

describe("safeNextPath", () => {
  it.each(["/dashboard", "/portfolios?range=1y", "/companies/AAPL#top"])("keeps %s", (path) => {
    expect(safeNextPath(path)).toBe(path);
  });

  it.each([
    "@evil.com",
    ".evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "/ok\nSet-Cookie: x=1",
    "evil",
    "",
  ])("rejects %j", (path) => {
    expect(safeNextPath(path)).toBe("/dashboard");
  });

  it("falls back for null and undefined", () => {
    expect(safeNextPath(null)).toBe("/dashboard");
    expect(safeNextPath(undefined)).toBe("/dashboard");
  });
});
