import { describe, expect, it } from "vitest";
import { updateProfileSchema } from "./users.schemas";

describe("updateProfileSchema", () => {
  it("keeps an omitted phone undefined so it is not cleared", () => {
    const parsed = updateProfileSchema.parse({ preferredLanguage: "en" });
    expect(parsed.phone).toBeUndefined();
    expect(parsed.preferredLanguage).toBe("en");
  });

  it("clears the phone for an empty string or null", () => {
    expect(updateProfileSchema.parse({ phone: "" }).phone).toBeNull();
    expect(updateProfileSchema.parse({ phone: null }).phone).toBeNull();
  });

  it("accepts a valid phone and rejects an invalid one", () => {
    expect(updateProfileSchema.parse({ phone: "+20 100 123 4567" }).phone).toBe("+20 100 123 4567");
    expect(updateProfileSchema.safeParse({ phone: "abc" }).success).toBe(false);
  });

  it("refuses any other field (FR-20)", () => {
    expect(updateProfileSchema.safeParse({ fullName: "X" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ role: "ADMIN" }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ preferredLanguage: "fr" }).success).toBe(false);
  });
});
