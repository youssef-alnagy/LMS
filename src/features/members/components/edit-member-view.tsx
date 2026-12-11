"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { membersApi } from "../client/members.api";
import { MemberForm } from "./member-form";

/** Loads one member and renders the edit form. */
export function EditMemberView({ id }: { id: number }) {
  const t = useTranslations("members");
  const query = useApiQuery(membersApi.get, { params: { id } });

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />;
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  return <MemberForm key={query.data.id} endpoint={membersApi.update} oldData={query.data} />;
}
