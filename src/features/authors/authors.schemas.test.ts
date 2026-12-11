import { describe, expect, it } from "vitest";
import { createAuthorSchema, updateAuthorSchema } from "./authors.schemas";

const YEAR = new Date().getFullYear();

describe("author schemas", () => {
  it("requires only the name and normalises empty optional fields to null", () => {
    expect(createAuthorSchema.safeParse({}).success).toBe(false);
    expect(
      createAuthorSchema.parse({ name: " Jane ", biography: "", nationality: " ", birthYear: "", deathYear: null, achievements: "" }),
    ).toEqual({ name: "Jane", biography: null, nationality: null, birthYear: null, deathYear: null, achievements: null });
  });

  it("accepts years as numbers or numeric strings", () => {
    expect(createAuthorSchema.parse({ name: "A", birthYear: "1903", deathYear: 1950 })).toMatchObject({
      birthYear: 1903,
      deathYear: 1950,
    });
  });

  it("rejects years outside 1…current year and non-integers", () => {
    for (const bad of [0, -5, YEAR + 1, 19.5, "abc"]) {
      expect(createAuthorSchema.safeParse({ name: "A", birthYear: bad }).success, String(bad)).toBe(false);
    }
    expect(createAuthorSchema.safeParse({ name: "A", birthYear: YEAR }).success).toBe(true);
  });

  it("rejects a death year before the birth year on the death field", () => {
    const result = createAuthorSchema.safeParse({ name: "A", birthYear: 1950, deathYear: 1940 });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["deathYear"], message: "authors.validation.deathBeforeBirth" });
    expect(createAuthorSchema.safeParse({ name: "A", birthYear: 1950, deathYear: 1950 }).success).toBe(true);
  });

  it("enforces text limits", () => {
    expect(createAuthorSchema.safeParse({ name: "x".repeat(151) }).success).toBe(false);
    expect(createAuthorSchema.safeParse({ name: "A", nationality: "x".repeat(101) }).success).toBe(false);
    expect(createAuthorSchema.safeParse({ name: "A", biography: "x".repeat(5001) }).success).toBe(false);
  });

  it("PATCH keeps absent fields absent and clears sent empty ones", () => {
    expect(updateAuthorSchema.parse({ name: "B" })).toEqual({ name: "B" });
    expect(updateAuthorSchema.parse({ nationality: "", deathYear: "" })).toEqual({ nationality: null, deathYear: null });
    expect(updateAuthorSchema.safeParse({ birthYear: 2000, deathYear: 1999 }).success).toBe(false);
  });
});
