"use client";

import { ArrowLeft, BookDown, BookUp, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { UserStatus } from "@/enums";
import { ResetLinkButton } from "@/features/auth/components/reset-link-button";
import { useOptionalCirculationDialogs } from "@/features/loans/components/circulation/circulation-dialogs-provider";
import { Link } from "@/i18n/navigation";
import { isApiError, useApiQuery } from "@/lib/api-client";
import { membersApi } from "../client/members.api";
import { memberStatusActions, useMemberStatusChange } from "../hooks/use-member-status-change";
import type { MemberDetails } from "../members.types";
import { MemberRecordsTabs } from "./member-records-tabs";

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="text-foreground min-w-0 text-sm font-medium break-words">{children}</dd>
    </div>
  );
}

function SummaryCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <p className="text-muted-foreground text-sm">{label}</p>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{children}</p>
      </CardContent>
    </Card>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-12 w-1/2" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

/**
 * Member profile for staff (UC-09): identity, summary counts, status actions and record tabs.
 * Users & Roles reuses it with its own back link and the account (role) actions in `extraActions`.
 */
export function MemberProfileView({
  id,
  back,
  extraActions,
}: {
  id: number;
  back?: { href: string; label: string };
  extraActions?: ReactNode;
}) {
  const t = useTranslations("members");
  const tLanguages = useTranslations("languages");
  const tc = useTranslations("common");
  const query = useApiQuery(membersApi.get, { params: { id } });
  const { changeStatus, pending } = useMemberStatusChange();
  // Present in the staff/admin shell; without it (any other host) the circulation buttons are omitted.
  const circulation = useOptionalCirculationDialogs();

  const backLink = (
    <Button asChild variant="ghost" size="sm" className="-ms-3 mb-2">
      <Link href={back?.href ?? "/staff/members"}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {back?.label ?? t("backToList")}
      </Link>
    </Button>
  );

  if (query.isLoading) return <ProfileSkeleton />;
  if (query.error && isApiError(query.error) && query.error.statusCode === 404) {
    return (
      <>
        {backLink}
        <EmptyState title={t("notFoundTitle")} description={t("notFoundDescription")} />
      </>
    );
  }
  if (query.error || !query.data) {
    return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;
  }

  const member: MemberDetails = query.data;
  const language = tLanguages.has(member.preferredLanguage)
    ? tLanguages(member.preferredLanguage)
    : member.preferredLanguage;

  return (
    <>
      {backLink}
      <PageHeader
        title={member.fullName}
        description={
          <span className="inline-flex flex-wrap items-center gap-3">
            <IdText value={member.id} />
            <UserStatusBadge status={member.status} />
          </span>
        }
        actions={
          <>
            {circulation ? (
              <>
                <Button
                  disabled={member.status !== UserStatus.ACTIVE}
                  title={
                    member.status !== UserStatus.ACTIVE
                      ? t("profile.actions.issueDisabledNotActive")
                      : undefined
                  }
                  onClick={() => circulation.openIssue({ memberId: member.id })}
                >
                  <BookUp aria-hidden="true" className="size-4" />
                  {t("profile.actions.issue")}
                </Button>
                <Button
                  variant="outline"
                  disabled={member.activeLoans === 0}
                  title={
                    member.activeLoans === 0
                      ? t("profile.actions.returnDisabledNoLoans")
                      : undefined
                  }
                  onClick={() => circulation.openReturn({ memberId: member.id })}
                >
                  <BookDown aria-hidden="true" className="size-4" />
                  {t("profile.actions.return")}
                </Button>
              </>
            ) : null}
            <Button asChild variant="outline">
              <Link href={`/staff/members/${member.id}/edit`}>
                <Pencil aria-hidden="true" className="size-4" />
                {tc("edit")}
              </Link>
            </Button>
            <ResetLinkButton
              userId={member.id}
              name={member.fullName}
              disabled={member.status !== UserStatus.ACTIVE}
            />
            {memberStatusActions(member.status).map((action) => (
              <Button
                key={action.kind}
                variant="outline"
                className={
                  action.destructive
                    ? "border-danger/30 text-danger-foreground hover:bg-danger-soft"
                    : undefined
                }
                disabled={pending}
                onClick={() => void changeStatus(member, action)}
              >
                {t(`statusActions.${action.kind}.label`)}
              </Button>
            ))}
            {extraActions}
          </>
        }
      />

      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard label={t("profile.summary.activeLoans")}>{member.activeLoans}</SummaryCard>
          <SummaryCard label={t("profile.summary.unpaidFines")}>
            <MoneyText amount={member.unpaidFinesTotal} />
          </SummaryCard>
          <SummaryCard label={t("profile.summary.reservations")}>
            <span className="text-base font-medium">
              {t("profile.summary.reservationsValue", {
                pending: member.pendingReservations,
                ready: member.readyReservations,
              })}
            </span>
          </SummaryCard>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("profile.contact")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DetailRow label={t("profile.email")}>
                <span dir="ltr" className="inline-block">
                  {member.email}
                </span>
              </DetailRow>
              <DetailRow label={t("profile.phone")}>
                {member.phone ? (
                  <span dir="ltr" className="inline-block">
                    {member.phone}
                  </span>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label={t("profile.language")}>{language}</DetailRow>
              <DetailRow label={t("profile.joined")}>
                <DateTimeText value={member.createdAt} />
              </DetailRow>
            </dl>
          </CardContent>
        </Card>

        <MemberRecordsTabs memberId={member.id} />
      </div>
    </>
  );
}
