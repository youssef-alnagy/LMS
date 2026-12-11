"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookDown,
  BookOpen,
  BookUp,
  CalendarCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { LucideIcon } from "lucide-react";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import type { LoanDto } from "@/features/loans/loans.types";
import type { UserProfile } from "@/features/users/users.types";
import { useCirculationDialogs } from "@/features/loans/components/circulation/circulation-dialogs-provider";
import { Link } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { dashboardApi } from "../client/dashboard.api";
import { dashboardLinkClass, ListCard, ListSkeleton, StatCard } from "./dashboard-parts";

const QUICK_ACTION_BASE =
  "focus-visible:ring-ring flex w-full items-center gap-4 rounded-lg border p-5 text-start shadow-card transition-colors focus-visible:ring-2 focus-visible:outline-none";

/** A link tile, or (with `onClick`) a button tile that opens a dialog. */
function QuickAction({
  href,
  onClick,
  icon: Icon,
  title,
  hint,
  primary = false,
}: {
  href?: string;
  onClick?: () => void;
  icon: LucideIcon;
  title: string;
  hint: string;
  primary?: boolean;
}) {
  const className = cn(
    QUICK_ACTION_BASE,
    primary
      ? "border-primary bg-primary text-primary-foreground hover:bg-primary-hover"
      : "border-border bg-surface text-foreground hover:border-primary/50",
  );
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-full",
          primary ? "bg-primary-foreground/15" : "bg-primary-soft text-primary-soft-foreground",
        )}
      >
        <Icon className="size-6" />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold">{title}</span>
        <span
          className={cn(
            "block text-sm",
            primary ? "text-primary-foreground/80" : "text-muted-foreground",
          )}
        >
          {hint}
        </span>
      </span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" aria-haspopup="dialog" onClick={onClick} className={className}>
        {content}
      </button>
    );
  }
  return (
    <Link href={href ?? "/"} className={className}>
      {content}
    </Link>
  );
}

function OverdueList({ loans }: { loans: LoanDto[] }) {
  const t = useTranslations("dashboard.staff.overdue");
  return (
    <ul className="divide-border divide-y" aria-label={t("title")}>
      {loans.map((loan) => (
        <li
          key={loan.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <Link href={`/books/${loan.book.id}`} className={dashboardLinkClass}>
              {loan.book.title}
            </Link>
            <p className="text-muted-foreground text-sm">
              <Link href={`/staff/members/${loan.member.id}`} className={dashboardLinkClass}>
                {loan.member.fullName}
              </Link>
              {" · "}
              <IdText value={loan.id} prefix="#" />
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("dueOn")}</span>
            <DateText value={loan.dueDate} className="text-danger font-semibold" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function PendingList({ members }: { members: UserProfile[] }) {
  const t = useTranslations("dashboard.staff.pending");
  return (
    <ul className="divide-border divide-y" aria-label={t("title")}>
      {members.map((member) => (
        <li
          key={member.id}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <p className="font-medium">{member.fullName}</p>
            <p className="text-muted-foreground text-sm">
              <span dir="ltr" className="inline-block">
                {member.email}
              </span>
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href={`/staff/members/${member.id}`}>{t("review")}</Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Staff home (SRS §3.3.1): the desk actions first, then today's activity and what needs attention. */
export function StaffDashboardView() {
  const t = useTranslations("dashboard.staff");
  const tc = useTranslations("common");
  const dialogs = useCirculationDialogs();
  const query = useApiQuery(dashboardApi.staff);
  const data = query.data;
  const loading = query.isPending;

  return (
    <div className="space-y-6">
      <section
        aria-label={t("quickActions.title")}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <QuickAction
          primary
          onClick={() => dialogs.openIssue()}
          icon={BookUp}
          title={t("quickActions.issue")}
          hint={t("quickActions.issueHint")}
        />
        <QuickAction
          onClick={() => dialogs.openReturn()}
          icon={BookDown}
          title={t("quickActions.return")}
          hint={t("quickActions.returnHint")}
        />
        <QuickAction
          href="/staff/members"
          icon={Users}
          title={t("quickActions.members")}
          hint={t("quickActions.membersHint")}
        />
        <QuickAction
          href="/"
          icon={BookOpen}
          title={t("quickActions.catalogue")}
          hint={t("quickActions.catalogueHint")}
        />
      </section>

      {query.isError ? (
        <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <section
            aria-label={t("stats.title")}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
          >
            <StatCard
              icon={BookUp}
              label={t("stats.issuedToday")}
              value={data?.today.issued}
              loading={loading}
            />
            <StatCard
              icon={BookDown}
              label={t("stats.returnedToday")}
              value={data?.today.returned}
              loading={loading}
            />
            <StatCard
              icon={AlertTriangle}
              tone={data && data.overdueCount > 0 ? "danger" : "default"}
              label={t("stats.overdue")}
              value={data?.overdueCount}
              loading={loading}
              href="/staff/loans?status=OVERDUE"
            />
            <StatCard
              icon={UserCheck}
              tone={data && data.pendingMembersCount > 0 ? "warning" : "default"}
              label={t("stats.pendingApprovals")}
              value={data?.pendingMembersCount}
              loading={loading}
              href="/staff/members?status=PENDING"
            />
            <StatCard
              icon={CalendarCheck}
              tone={data && data.readyReservationsCount > 0 ? "success" : "default"}
              label={t("stats.readyForPickup")}
              value={data?.readyReservationsCount}
              loading={loading}
              href="/staff/reservations"
            />
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <ListCard
              title={t("overdue.title")}
              description={t("overdue.description")}
              footer={
                data && data.overdueCount > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {t("showing", { shown: data.overdueLoans.length, total: data.overdueCount })}
                    </span>
                    <Link
                      href="/staff/loans?status=OVERDUE"
                      className={cn(dashboardLinkClass, "inline-flex items-center gap-1")}
                    >
                      {t("overdue.viewAll")}
                      <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                    </Link>
                  </div>
                ) : undefined
              }
            >
              {!data ? (
                <ListSkeleton label={tc("loading")} />
              ) : data.overdueLoans.length === 0 ? (
                <EmptyState
                  className="py-6"
                  title={t("overdue.emptyTitle")}
                  description={t("overdue.emptyDescription")}
                />
              ) : (
                <OverdueList loans={data.overdueLoans} />
              )}
            </ListCard>

            <ListCard
              title={t("pending.title")}
              description={t("pending.description")}
              footer={
                data && data.pendingMembersCount > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {t("showing", {
                        shown: data.pendingMembers.length,
                        total: data.pendingMembersCount,
                      })}
                    </span>
                    <Link
                      href="/staff/members?status=PENDING"
                      className={cn(dashboardLinkClass, "inline-flex items-center gap-1")}
                    >
                      {t("pending.viewAll")}
                      <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
                    </Link>
                  </div>
                ) : undefined
              }
            >
              {!data ? (
                <ListSkeleton label={tc("loading")} />
              ) : data.pendingMembers.length === 0 ? (
                <EmptyState
                  className="py-6"
                  title={t("pending.emptyTitle")}
                  description={t("pending.emptyDescription")}
                />
              ) : (
                <PendingList members={data.pendingMembers} />
              )}
            </ListCard>
          </div>
        </>
      )}
    </div>
  );
}
