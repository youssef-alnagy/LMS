// @vitest-environment node
import { describe, expect, it } from "vitest";
import { hasValidCronBearer } from "./cron-auth";

const req = (authorization?: string) =>
  new Request("http://localhost:3000/api/admin/jobs/run", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });

describe("hasValidCronBearer", () => {
  it("accepts the exact secret as a Bearer token", () => {
    expect(hasValidCronBearer(req("Bearer s3cret-value"), "s3cret-value")).toBe(true);
    expect(hasValidCronBearer(req("bearer s3cret-value"), "s3cret-value")).toBe(true);
  });

  it("rejects a wrong, truncated, longer, empty or malformed token", () => {
    expect(hasValidCronBearer(req("Bearer nope"), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req("Bearer s3cret"), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req("Bearer s3cret-value-and-more"), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req("Bearer "), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req("s3cret-value"), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req("Basic s3cret-value"), "s3cret-value")).toBe(false);
    expect(hasValidCronBearer(req(), "s3cret-value")).toBe(false);
  });

  it("is always false when no secret is configured, even for an empty token", () => {
    expect(hasValidCronBearer(req("Bearer anything"), "")).toBe(false);
    expect(hasValidCronBearer(req("Bearer "), "")).toBe(false);
  });
});
