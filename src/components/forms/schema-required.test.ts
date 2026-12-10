import { describe, expect, it } from "vitest";
import { z } from "zod";
import { isSchemaFieldRequired } from "./schema-required";

describe("isSchemaFieldRequired", () => {
  const schema = z.object({
    title: z.string().min(1),
    subtitle: z.string().optional(),
    note: z.string().max(10),
    copies: z.coerce.number().int(),
    flag: z.boolean().default(false),
    address: z.object({ city: z.string().min(1), zip: z.string().optional() }),
  });

  it("marks non-optional fields as required", () => {
    expect(isSchemaFieldRequired(schema, "title")).toBe(true);
    expect(isSchemaFieldRequired(schema, "copies")).toBe(true);
    expect(isSchemaFieldRequired(schema, "address.city")).toBe(true);
  });

  it("does not mark optional, defaulted or empty-accepting fields", () => {
    expect(isSchemaFieldRequired(schema, "subtitle")).toBe(false);
    expect(isSchemaFieldRequired(schema, "flag")).toBe(false);
    expect(isSchemaFieldRequired(schema, "note")).toBe(false);
    expect(isSchemaFieldRequired(schema, "address.zip")).toBe(false);
  });

  it("returns false for unknown fields", () => {
    expect(isSchemaFieldRequired(schema, "nope")).toBe(false);
    expect(isSchemaFieldRequired(schema, "title.deeper")).toBe(false);
  });

  it("unwraps refine and pipe/transform wrappers", () => {
    const refined = z
      .object({ a: z.string().min(1), b: z.string().optional() })
      .refine(() => true);
    const piped = z.object({ a: z.string().min(1), b: z.string().optional() }).transform((v) => ({ ...v }));
    for (const s of [refined, piped]) {
      expect(isSchemaFieldRequired(s, "a")).toBe(true);
      expect(isSchemaFieldRequired(s, "b")).toBe(false);
    }
  });
});
