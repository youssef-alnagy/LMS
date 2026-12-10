/**
 * Wire-level types shared by the API (Route Handlers) and the browser client.
 * Client-safe: no server imports.
 */

export type SortOrder = "ASC" | "DESC";

/** Standard list response returned by every paginated endpoint. */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/** Standard list query accepted by every paginated endpoint. */
export interface PaginationQuery {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
}

export interface ApiValidationError {
  /** Dotted field path, e.g. `authorIds` or `address.city`. */
  field: string;
  message: string;
}

/** Error body returned by every failing API request. */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  /** Stable machine-readable code, e.g. `NO_COPY_AVAILABLE`. */
  error: string;
  validationErrors?: ApiValidationError[];
  details?: Record<string, unknown>;
}
