"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";
import type { ApiError } from "./api-error";
import type { Endpoint, EndpointResponse } from "./endpoint";
import { requester, type RequestOptions } from "./requester";

/** Stable React Query key for an endpoint call. */
export function endpointKey<E extends Endpoint>(endpoint: E, options?: RequestOptions<E>) {
  return [endpoint.method, endpoint.url, options?.params ?? null, options?.query ?? null] as const;
}

/**
 * Invalidation filter for an endpoint. A URL with `:params` also matches queries whose URL was bound
 * to concrete values (e.g. `/members/:id/loans` matches `/members/7/loans`), because some components
 * build per-record endpoints with the id baked into the URL.
 */
export function endpointMatcher(endpoint: Pick<Endpoint, "method" | "url">) {
  if (!endpoint.url.includes(":")) return { queryKey: [endpoint.method, endpoint.url] };
  const escaped = endpoint.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/:[A-Za-z_]\w*/g, "[^/]+");
  const pattern = new RegExp(`^${escaped}$`);
  return {
    predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
      queryKey[0] === endpoint.method && typeof queryKey[1] === "string" && pattern.test(queryKey[1]),
  };
}

/** Typed GET query (adapted from the toolkit's useRequesterQuery). */
export function useApiQuery<E extends Endpoint>(
  endpoint: E,
  options: RequestOptions<E> = {},
  queryOptions?: Omit<UseQueryOptions<EndpointResponse<E>, ApiError>, "queryKey" | "queryFn">,
) {
  return useQuery<EndpointResponse<E>, ApiError>({
    queryKey: endpointKey(endpoint, options),
    queryFn: ({ signal }) => requester(endpoint, { ...options, signal }),
    ...queryOptions,
  });
}

/** Typed mutation. Variables are the request options (params/body/query). */
export function useApiMutation<E extends Endpoint>(
  endpoint: E,
  mutationOptions?: Omit<
    UseMutationOptions<EndpointResponse<E>, ApiError, RequestOptions<E>>,
    "mutationFn"
  > & { invalidate?: readonly Endpoint[] },
) {
  const queryClient = useQueryClient();
  const { invalidate, onSuccess, ...rest } = mutationOptions ?? {};
  return useMutation<EndpointResponse<E>, ApiError, RequestOptions<E>>({
    mutationFn: (variables) => requester(endpoint, variables),
    ...rest,
    onSuccess: async (...args) => {
      if (invalidate?.length) {
        await Promise.all(
          invalidate.map((e) => queryClient.invalidateQueries(endpointMatcher(e))),
        );
      }
      await onSuccess?.(...args);
    },
  });
}
