import "server-only";
import type { ApiValidationError } from "@/types/api";

/**
 * Typed application errors (ARCHITECTURE §4). Services throw these; `apiHandler`
 * serialises them once into `{ statusCode, message, error, validationErrors?, details? }`.
 * `code` is a stable machine code; the human message is resolved from `errors.<code>`
 * in the request locale.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    readonly details?: Record<string, unknown>,
    readonly validationErrors?: ApiValidationError[],
  ) {
    super(code);
    this.name = "AppError";
  }
}

export class ValidationError extends AppError {
  constructor(validationErrors: ApiValidationError[], code = "VALIDATION_ERROR") {
    super(400, code, undefined, validationErrors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(code = "UNAUTHENTICATED") {
    super(401, code);
  }
}

export class ForbiddenError extends AppError {
  constructor(code = "FORBIDDEN", details?: Record<string, unknown>) {
    super(403, code, details);
  }
}

export class NotFoundError extends AppError {
  constructor(code = "NOT_FOUND") {
    super(404, code);
  }
}

/** 409: a business rule or uniqueness conflict, e.g. NO_COPY_AVAILABLE, ISBN_TAKEN. */
export class ConflictError extends AppError {
  constructor(code: string, details?: Record<string, unknown>) {
    super(409, code, details);
  }
}

export class LockedError extends AppError {
  constructor(code: string, details?: Record<string, unknown>) {
    super(423, code, details);
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
