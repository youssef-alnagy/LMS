// @vitest-environment node
import { describe, expect, it } from "vitest";
import { assertCsrf } from "./csrf";
import { AppError } from "./errors";

function request(method: string, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/x", { method, headers: { host: "localhost:3000", ...headers } });
}

function codeOf(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).statusCode).toBe(403);
    return (error as AppError).code;
  }
}

describe("assertCsrf", () => {
  it("ignores safe methods", () => {
    expect(codeOf(() => assertCsrf(request("GET"), true))).toBeNull();
  });

  it("requires the header and cookie for authenticated mutations (CSRF_TOKEN_MISSING)", () => {
    expect(codeOf(() => assertCsrf(request("POST"), true))).toBe("CSRF_TOKEN_MISSING");
    expect(codeOf(() => assertCsrf(request("POST", { cookie: "lms_csrf=abc" }), true))).toBe("CSRF_TOKEN_MISSING");
    expect(codeOf(() => assertCsrf(request("PATCH", { "x-csrf-token": "abc" }), true))).toBe("CSRF_TOKEN_MISSING");
  });

  it("rejects a mismatching token (CSRF_TOKEN_INVALID)", () => {
    const req = request("DELETE", { cookie: "lms_csrf=abc", "x-csrf-token": "abd" });
    expect(codeOf(() => assertCsrf(req, true))).toBe("CSRF_TOKEN_INVALID");
    const longer = request("POST", { cookie: "lms_csrf=abc", "x-csrf-token": "abcd" });
    expect(codeOf(() => assertCsrf(longer, true))).toBe("CSRF_TOKEN_INVALID");
  });

  it("accepts a matching double-submit token", () => {
    const req = request("POST", { cookie: "a=1; lms_csrf=tok-123; b=2", "x-csrf-token": "tok-123" });
    expect(codeOf(() => assertCsrf(req, true))).toBeNull();
  });

  it("does not require a token for anonymous mutations but checks Origin", () => {
    expect(codeOf(() => assertCsrf(request("POST"), false))).toBeNull();
    expect(codeOf(() => assertCsrf(request("POST", { origin: "http://localhost:3000" }), false))).toBeNull();
    expect(codeOf(() => assertCsrf(request("POST", { origin: "https://evil.example" }), false))).toBe("CSRF_ORIGIN_MISMATCH");
  });
});
