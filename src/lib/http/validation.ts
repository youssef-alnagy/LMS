import "server-only";
import type { z } from "zod";
import type { ApiValidationError } from "@/types/api";
import { ValidationError } from "./errors";

/** Converts Zod issues to the wire `validationErrors` shape (messages are still translation keys). */
export function zodIssuesToValidationErrors(error: z.ZodError): ApiValidationError[] {
  return error.issues.map((issue) => ({
    field: issue.path.map(String).join(".") || "_root",
    message: issue.message,
  }));
}

export function parseWith<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError(zodIssuesToValidationErrors(result.error));
  return result.data;
}

/** URLSearchParams → plain object (repeated keys become arrays) for Zod parsing. */
export function searchParamsToObject(params: URLSearchParams): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    out[key] = values.length > 1 ? values : (values[0] ?? "");
  }
  return out;
}
