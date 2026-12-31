import { beforeEach, describe, expect, it, vi } from "vitest";

const checkRateLimit = vi.fn();
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: (...a: unknown[]) => checkRateLimit(...a) }));

import { DAILY_CHAT_LIMIT, recordChatMessageOrLimit } from "./chat-limit";

describe("recordChatMessageOrLimit", () => {
  beforeEach(() => checkRateLimit.mockReset());

  it("allows a message while under the cap", async () => {
    checkRateLimit.mockResolvedValue({ allowed: true, remaining: 3 });
    await expect(recordChatMessageOrLimit("u")).resolves.toBe(false);
    expect(checkRateLimit).toHaveBeenCalledWith("chat:u", DAILY_CHAT_LIMIT, 24 * 60 * 60);
  });

  it("reports the user as limited once the cap is reached", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });
    await expect(recordChatMessageOrLimit("u")).resolves.toBe(true);
  });
});
