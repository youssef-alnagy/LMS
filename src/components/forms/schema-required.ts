import { z } from "zod";

/** Strips wrappers (optional, default, pipe, lazy…) to reach the underlying schema. */
function unwrap(schema: z.ZodType): z.ZodType | undefined {
  if (schema instanceof z.ZodPipe) return schema.def.in as z.ZodType;
  if (
    schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault ||
    schema instanceof z.ZodPrefault ||
    schema instanceof z.ZodNonOptional ||
    schema instanceof z.ZodReadonly ||
    schema instanceof z.ZodCatch
  ) {
    return schema.def.innerType as z.ZodType;
  }
  if (schema instanceof z.ZodLazy) return schema.def.getter() as z.ZodType;
  return undefined;
}

function findObject(schema: z.ZodType): z.ZodObject | undefined {
  let current: z.ZodType | undefined = schema;
  for (let depth = 0; current && depth < 20; depth += 1) {
    if (current instanceof z.ZodObject) return current;
    current = unwrap(current);
  }
  return undefined;
}

function baseType(schema: z.ZodType): z.ZodType {
  let current = schema;
  for (let depth = 0; depth < 20; depth += 1) {
    const inner = unwrap(current);
    if (!inner) return current;
    current = inner;
  }
  return current;
}

/** Finds the schema of `name` ("a.b" for nested objects) inside an object schema, or undefined when not determinable. */
function findFieldSchema(schema: z.ZodType, name: string): z.ZodType | undefined {
  let current: z.ZodType | undefined = schema;
  for (const segment of name.split(".")) {
    if (!current) return undefined;
    const object = findObject(current);
    const next: unknown = object?.shape[segment];
    current = next instanceof z.ZodType ? next : undefined;
  }
  return current;
}

/**
 * A field is required unless its schema accepts `undefined`, or accepts an empty string
 * (string-like schemas only: coerced numbers/booleans turn "" into 0/false and must not count).
 * Returns false when the field cannot be located in the schema.
 */
export function isSchemaFieldRequired(schema: z.ZodType, name: string): boolean {
  const field = findFieldSchema(schema, name);
  if (!field) return false;
  if (field.safeParse(undefined).success) return false;
  const base = baseType(field);
  const coercible = base instanceof z.ZodNumber || base instanceof z.ZodBoolean || base instanceof z.ZodBigInt;
  if (!coercible && field.safeParse("").success) return false;
  return true;
}
