"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@/i18n/navigation";
import { useApiMutation } from "@/lib/api-client";
import { authApi } from "../client/auth.api";

/** Ends the session, clears cached data and returns to the login page. */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useApiMutation(authApi.logout, {
    onSuccess: () => {
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    },
  });
}
