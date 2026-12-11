import { describe, expect, it } from "vitest";
import { endpointMatcher } from "./hooks";

const keyOf = (method: string, url: string) => ({ queryKey: [method, url, null, null] as const });

describe("endpointMatcher", () => {
  it("uses the plain [method, url] prefix for URLs without params", () => {
    expect(endpointMatcher({ method: "GET", url: "/loans" })).toEqual({ queryKey: ["GET", "/loans"] });
  });

  it("matches bound and unbound URLs of a parameterised endpoint", () => {
    const matcher = endpointMatcher({ method: "GET", url: "/members/:id/loans" });
    const predicate = "predicate" in matcher ? matcher.predicate : undefined;
    if (!predicate) throw new Error("expected a predicate matcher");
    expect(predicate(keyOf("GET", "/members/:id/loans"))).toBe(true);
    expect(predicate(keyOf("GET", "/members/7/loans"))).toBe(true);
    expect(predicate(keyOf("GET", "/members/7/fines"))).toBe(false);
    expect(predicate(keyOf("GET", "/members/7/loans/extra"))).toBe(false);
    expect(predicate(keyOf("POST", "/members/7/loans"))).toBe(false);
  });
});
