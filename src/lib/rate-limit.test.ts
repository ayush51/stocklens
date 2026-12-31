import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();
vi.mock("@/lib/db/prisma-service", () => ({
  prismaService: { $queryRaw: (...a: unknown[]) => queryRaw(...a) },
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { checkRateLimit, clientIp } from "./rate-limit";

describe("checkRateLimit", () => {
  beforeEach(() => queryRaw.mockReset());

  it("allows calls up to the limit and reports what is left", async () => {
    queryRaw.mockResolvedValueOnce([{ count: 3 }]);
    await expect(checkRateLimit("k", 5, 60)).resolves.toEqual({ allowed: true, remaining: 2 });
  });

  it("allows the call that exactly reaches the limit", async () => {
    queryRaw.mockResolvedValueOnce([{ count: 5 }]);
    await expect(checkRateLimit("k", 5, 60)).resolves.toEqual({ allowed: true, remaining: 0 });
  });

  it("blocks once the limit is exceeded", async () => {
    queryRaw.mockResolvedValueOnce([{ count: 6 }]);
    await expect(checkRateLimit("k", 5, 60)).resolves.toEqual({ allowed: false, remaining: 0 });
  });

  it("fails closed when the database call fails", async () => {
    queryRaw.mockRejectedValueOnce(new Error("relation does not exist"));
    await expect(checkRateLimit("k", 5, 60)).resolves.toEqual({ allowed: false, remaining: 0 });
  });
});

describe("clientIp", () => {
  const h = (m: Record<string, string>) => ({ get: (k: string) => m[k] ?? null });
  it("takes the first forwarded address", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
  });
  it("falls back to x-real-ip then unknown", () => {
    expect(clientIp(h({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIp(h({}))).toBe("unknown");
  });
});
