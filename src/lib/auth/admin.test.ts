import { describe, expect, it } from "vitest";

// Imported lazily-free: the pure helper has no env dependency at call time,
// but the module imports env, so stub it.
import { vi } from "vitest";
vi.mock("@/lib/env", () => ({ env: {} }));
vi.mock("@/lib/auth/session", () => ({ requireUser: vi.fn() }));

import { isAdminUserId } from "./admin";

describe("isAdminUserId", () => {
  it("matches ids in the list, ignoring case and spaces", () => {
    expect(isAdminUserId("ABC", "x, abc ,y")).toBe(true);
  });
  it("rejects ids not in the list", () => {
    expect(isAdminUserId("zzz", "x,abc")).toBe(false);
  });
  it("admits nobody when the list is unset or empty", () => {
    expect(isAdminUserId("abc", undefined)).toBe(false);
    expect(isAdminUserId("abc", "")).toBe(false);
    expect(isAdminUserId("abc", " , ")).toBe(false);
  });
});
