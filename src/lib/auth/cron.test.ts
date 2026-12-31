import { describe, expect, it } from "vitest";

import { isValidCronAuth } from "./cron";

describe("isValidCronAuth", () => {
  it("accepts the exact bearer token", () => {
    expect(isValidCronAuth("Bearer s3cret", "s3cret")).toBe(true);
  });
  it("rejects wrong, short, long and missing headers", () => {
    expect(isValidCronAuth("Bearer wrong!", "s3cret")).toBe(false);
    expect(isValidCronAuth("Bearer s3cre", "s3cret")).toBe(false);
    expect(isValidCronAuth("Bearer s3cretX", "s3cret")).toBe(false);
    expect(isValidCronAuth("s3cret", "s3cret")).toBe(false);
    expect(isValidCronAuth(null, "s3cret")).toBe(false);
  });
});
