/**
 * Typed endpoint descriptors (adapted from the user's frontend toolkit).
 * Each feature declares its endpoints once in `features/<feature>/client/<feature>.api.ts`;
 * that file is the only place a feature's URLs appear.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface EndpointSchema {
  params?: Record<string, string | number>;
  query?: object;
  body?: unknown;
  response?: unknown;
}

export interface Endpoint<TSchema extends EndpointSchema = EndpointSchema> {
  /** Path relative to `/api`, with `:param` placeholders, e.g. `/books/:id`. */
  url: string;
  method: HttpMethod;
  /** Type-only phantom field; never set at runtime. */
  readonly _schema?: TSchema;
}

type SchemaOf<E> = E extends Endpoint<infer S> ? S : never;

export type EndpointParams<E> = SchemaOf<E> extends { params: infer P } ? P : undefined;
export type EndpointQuery<E> = SchemaOf<E> extends { query: infer Q } ? Q : undefined;
export type EndpointBody<E> = SchemaOf<E> extends { body: infer B } ? B : undefined;
export type EndpointResponse<E> = SchemaOf<E> extends { response: infer R } ? R : unknown;

/** Helper to declare an endpoint with full type inference. */
export function endpoint<TSchema extends EndpointSchema>(
  method: HttpMethod,
  url: string,
): Endpoint<TSchema> {
  return { method, url };
}
