"use client";

import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { UserRole } from "@/enums";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import { StaffForm } from "./staff-form";

/** Loads one Librarian/Admin account and renders the edit form (members are edited in the members feature). */
export function EditStaffView({ id }: { id: number }) {
  const t = useTranslations("staffAccounts.details");
  const query = useApiQuery(usersApi.get, { params: { id } });

  if (query.isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  const notFound =
    (query.error && isApiError(query.error) && query.error.statusCode === 404) ||
    query.data?.role === UserRole.MEMBER;
  if (notFound) {
    return <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />;
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }
  return <StaffForm key={query.data.updatedAt} endpoint={usersApi.update} oldData={query.data} />;
}
