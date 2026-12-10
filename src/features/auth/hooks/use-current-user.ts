"use client";

import { useApiQuery } from "@/lib/api-client";
import { authApi } from "../client/auth.api";

/** The signed-in user (GET /api/auth/me). Prefer server-provided data when a page already has it. */
export function useCurrentUser() {
  return useApiQuery(authApi.me, {}, { retry: false });
}
