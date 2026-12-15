"use client";

import { ArrowLeft, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { UserRole, UserStatus } from "@/enums";
import { ResetLinkButton } from "@/features/auth/components/reset-link-button";
import { MemberProfileView } from "@/features/members/components/member-profile-view";
import { Link } from "@/i18n/navigation";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { usersApi } from "../client/users.api";
import type { UserDetails } from "../users.types";
import { AccountActions } from "./account-actions";
import { StaffActivity } from "./staff-activity";

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-foreground min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-12 w-1/2" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

function AccountCard({ user }: { user: UserDetails }) {
  const t = useTranslations("staffAccounts.details");
  const tRoles = useTranslations("roles");
  const tLanguages = useTranslations("languages");
  const language = tLanguages.has(user.preferredLanguage)
    ? tLanguages(user.preferredLanguage)
    : user.preferredLanguage;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("accountTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <DetailRow label={t("fields.email")}>
            <span dir="ltr" className="inline-block">
              {user.email}
            </span>
          </DetailRow>
          <DetailRow label={t("fields.phone")}>
            {user.phone ? (
              <span dir="ltr" className="inline-block">
                {user.phone}
              </span>
            ) : (
              "—"
            )}
          </DetailRow>
          <DetailRow label={t("fields.language")}>{language}</DetailRow>
          <DetailRow label={t("fields.role")}>{tRoles(user.role)}</DetailRow>
          <DetailRow label={t("fields.status")}>
            <UserStatusBadge status={user.status} />
          </DetailRow>
          <DetailRow label={t("fields.created")}>
            <DateTimeText value={user.createdAt} />
          </DetailRow>
          <DetailRow label={t("fields.updated")}>
            <DateTimeText value={user.updatedAt} />
          </DetailRow>
          <DetailRow label={t("fields.id")}>
            <IdText value={user.id} />
          </DetailRow>
        </dl>
      </CardContent>
    </Card>
  );
}

/**
 * Users & Roles detail page for any account (Admin). Members reuse the staff member profile
 * (with an account strip for role/status); Librarians and Admins get account details plus the
 * audit-log activity they performed.
 */
export function UserDetailsView({ id, currentUserId }: { id: number; currentUserId: number }) {
  const t = useTranslations("staffAccounts.details");
  const tc = useTranslations("common");
  const tRoles = useTranslations("roles");
  const query = useApiQuery(usersApi.get, { params: { id } });

  const backLink = (
    <Button asChild variant="ghost" size="sm" className="-ms-3 mb-2">
      <Link href="/admin/users">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {t("backToList")}
      </Link>
    </Button>
  );

  if (query.isLoading) return <DetailsSkeleton />;
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return (
      <>
        {backLink}
        <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />
      </>
    );
  }
  if (query.error || !query.data)
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;

  const user = query.data;

  if (user.role === UserRole.MEMBER) {
    return (
      <MemberProfileView
        id={user.id}
        back={{ href: "/admin/users", label: t("backToList") }}
        extraActions={<AccountActions user={user} currentUserId={currentUserId} roleOnly />}
      />
    );
  }

  return (
    <>
      {backLink}
      <PageHeader
        title={user.fullName}
        description={
          <span className="inline-flex flex-wrap items-center gap-3">
            <Badge variant="primary">{tRoles(user.role)}</Badge>
            <UserStatusBadge status={user.status} />
            {user.id === currentUserId ? <span>{t("thisIsYou")}</span> : null}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/admin/users/${user.id}/edit`}>
                <Pencil aria-hidden="true" className="size-4" />
                {tc("edit")}
              </Link>
            </Button>
            <ResetLinkButton userId={user.id} name={user.fullName} disabled={user.status !== UserStatus.ACTIVE} />
            <AccountActions user={user} currentUserId={currentUserId} />
          </>
        }
      />
      <div className="space-y-6">
        <AccountCard user={user} />
        <StaffActivity userId={user.id} />
      </div>
    </>
  );
}
