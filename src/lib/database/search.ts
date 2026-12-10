import "server-only";

/** Escapes `%`, `_` and `\` so user input is matched literally inside an ILIKE pattern. */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** `%term%` pattern for a contains match (trigram GIN indexes accelerate it, FR-14). */
export function containsPattern(term: string): string {
  return `%${escapeLike(term)}%`;
}

const PG_UNIQUE_VIOLATION = "23505";

/** True for a PostgreSQL unique-constraint violation (TypeORM wraps the driver error). */
export function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; driverError?: { code?: string } } | null;
  return e?.code === PG_UNIQUE_VIOLATION || e?.driverError?.code === PG_UNIQUE_VIOLATION;
}
