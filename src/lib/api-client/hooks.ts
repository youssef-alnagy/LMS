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
          invalidate.map((e) =>
            queryClient.invalidateQueries({ queryKey: [e.method, e.url] }),
          ),
        );
      }
      await onSuccess?.(...args);
    },
  });
}
