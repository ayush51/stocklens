import { beforeEach, describe, expect, it, vi } from "vitest";

const db = {
  workspaceMember: { findFirst: vi.fn() },
  auditLog: { count: vi.fn(), create: vi.fn() },
};
vi.mock("@/lib/db/rls", () => ({ forUser: () => db }));

import { DAILY_CHAT_LIMIT, recordChatMessageOrLimit } from "./chat-limit";

describe("recordChatMessageOrLimit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.workspaceMember.findFirst.mockResolvedValue({ workspaceId: "ws" });
  });

  it("records a message and allows it while under the cap", async () => {
    db.auditLog.count.mockResolvedValue(DAILY_CHAT_LIMIT - 1);
    await expect(recordChatMessageOrLimit("u")).resolves.toBe(false);
    expect(db.auditLog.create).toHaveBeenCalledOnce();
  });

  it("blocks without recording once the cap is reached", async () => {
    db.auditLog.count.mockResolvedValue(DAILY_CHAT_LIMIT);
    await expect(recordChatMessageOrLimit("u")).resolves.toBe(true);
    expect(db.auditLog.create).not.toHaveBeenCalled();
  });

  it("doesn't block when the user has no workspace to attribute to", async () => {
    db.workspaceMember.findFirst.mockResolvedValue(null);
    await expect(recordChatMessageOrLimit("u")).resolves.toBe(false);
    expect(db.auditLog.count).not.toHaveBeenCalled();
  });
});
