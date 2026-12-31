import { afterEach, describe, expect, it, vi } from "vitest";

import { logger } from "./logger";

describe("logger redaction", () => {
  afterEach(() => vi.restoreAllMocks());

  it("redacts secret-looking keys at any depth, including inside arrays", () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => {});
    logger.info("test", {
      ok: "visible",
      apiKey: "abc",
      nested: { password: "p", fine: 1, deeper: [{ Authorization: "Bearer x", n: 2 }] },
      userEmail: "a@b.c",
    });
    const entry = JSON.parse(spy.mock.calls[0]![0] as string);
    expect(entry.ok).toBe("visible");
    expect(entry.apiKey).toBe("[redacted]");
    expect(entry.nested.password).toBe("[redacted]");
    expect(entry.nested.fine).toBe(1);
    expect(entry.nested.deeper[0].Authorization).toBe("[redacted]");
    expect(entry.nested.deeper[0].n).toBe(2);
    expect(entry.userEmail).toBe("[redacted]");
  });
});
