import type { ApiValidationError } from "@/types/api";

/** Error thrown by the requester for any failed request (adapted from the toolkit's normalizeApiError). */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly validationErrors: ApiValidationError[];
  readonly details: Record<string, unknown> | undefined;

  constructor(init: {
    statusCode: number;
    message: string;
    code: string;
    validationErrors?: ApiValidationError[];
    details?: Record<string, unknown>;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.statusCode = init.statusCode;
    this.code = init.code;
    this.validationErrors = init.validationErrors ?? [];
    this.details = init.details;
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Builds an ApiError from an HTTP status and an already-parsed body. */
export function toApiError(status: number, body: unknown, fallbackMessage: string): ApiError {
  const record = isRecord(body) ? body : {};
  return new ApiError({
    statusCode: status,
    message: typeof record.message === "string" ? record.message : fallbackMessage,
    code: typeof record.error === "string" ? record.error : "REQUEST_FAILED",
    validationErrors: Array.isArray(record.validationErrors)
      ? (record.validationErrors as ApiValidationError[])
      : undefined,
    details: isRecord(record.details) ? record.details : undefined,
  });
}
