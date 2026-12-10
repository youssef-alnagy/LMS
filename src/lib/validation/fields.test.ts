import { describe, expect, it } from "vitest";
import { emailField, moneyField, optionalText, passwordField, phoneField, requiredText } from "./fields";

describe("validation fields", () => {
  it("requiredText trims and enforces length", () => {
    expect(requiredText(5).parse("  ab ")).toBe("ab");
    expect(requiredText(5).safeParse("   ").error?.issues[0]?.message).toBe("validation.required");
    expect(requiredText(3).safeParse("abcd").error?.issues[0]?.message).toBe("validation.maxLength?max=3");
  });

  it("optionalText maps empty to null", () => {
    expect(optionalText(10).parse("")).toBeNull();
    expect(optionalText(10).parse(undefined)).toBeNull();
    expect(optionalText(10).parse(" x ")).toBe("x");
  });

  it("emailField lower-cases and validates", () => {
    expect(emailField().parse(" A@B.COM ")).toBe("a@b.com");
    expect(emailField().safeParse("nope").error?.issues[0]?.message).toBe("validation.invalidEmail");
  });

  it("passwordField enforces D-09", () => {
    expect(passwordField().safeParse("abcdefg1").success).toBe(true);
    expect(passwordField().safeParse("abcdefgh").success).toBe(false);
    expect(passwordField().safeParse("1234567").success).toBe(false);
    expect(passwordField().safeParse("a1".repeat(37)).success).toBe(false);
  });

  it("phoneField is optional and validated", () => {
    expect(phoneField().parse("")).toBeNull();
    expect(phoneField().parse("+20 100 123 4567")).toBe("+20 100 123 4567");
    expect(phoneField().safeParse("abc").success).toBe(false);
  });

  it("moneyField normalises to 2 decimals", () => {
    expect(moneyField(0, 100).parse("2")).toBe("2.00");
    expect(moneyField(0, 100).parse(2.5)).toBe("2.50");
    expect(moneyField(0, 100).safeParse("2.555").success).toBe(false);
    expect(moneyField(0, 100).safeParse("101").success).toBe(false);
  });
});
