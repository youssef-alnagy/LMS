"use client";

import { ArrowRight, BellRing, BookCopy, BookOpen, CalendarClock, Receipt } from "lucide-react";
import { useTimeZone, useTranslations } from "next-intl";
import { DateText, DateTimeText } from "@/components/shared/date-text";
import { MoneyText } from "@/components/shared/money-text";
import { ReservationStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoanStatus, ReservationStatus } from "@/enums";
import { displayLoanStatus, LoanStatusCell } from "@/features/loans/components/loan-status-cell";
import type { LoanDto } from "@/features/loans/loans.types";
import type { ReservationDto } from "@/features/reservations/reservations.types";
import { Link } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { calendarDateIn, daysBetween } from "@/lib/dates";
import { toMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { dashboardApi } from "../client/dashboard.api";
import { dashboardLinkClass, ListCard, ListSkeleton, StatCard } from "./dashboard-parts";

/** A loan due within this many days (and not yet overdue) is flagged "due soon", like the reminder e-mail. */
const DUE_SOON_DAYS = 2;

function useLibraryToday(): string {
  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return calendarDateIn(timeZone);
}

function LoanRow({ loan, today }: { loan: LoanDto; today: string }) {
  const t = useTranslations("dashboard.member.loans");
  const overdue = displayLoanStatus(loan) === LoanStatus.OVERDUE;
  const dueSoon = !overdue && daysBetween(today, loan.dueDate) <= DUE_SOON_DAYS;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <Link href={`/books/${loan.book.id}`} className={dashboardLinkClass}>
          {loan.book.title}
        </Link>
        <p className="text-muted-foreground text-sm">
          {t("due")} <DateText value={loan.dueDate} className={cn(overdue && "text-danger font-semibold")} />
        </p>
      </div>
      <div className="flex items-center gap-2">
        {dueSoon ? <Badge variant="warning">{t("dueSoon")}</Badge> : null}
        <LoanStatusCell loan={loan} />
      </div>
    </li>
  );
}

function ReservationRow({ reservation }: { reservation: ReservationDto }) {
  const t = useTranslations("dashboard.member.reservations");
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <Link href={`/books/${reservation.book.id}`} className={dashboardLinkClass}>
          {reservation.book.title}
        </Link>
        <p className="text-muted-foreground text-sm">
          {reservation.status === ReservationStatus.READY && reservation.expiresAt ? (
            <>
              {t("holdUntil")} <DateTimeText value={reservation.expiresAt} />
            </>
          ) : reservation.queuePosition !== null ? (
            t("queuePosition", { position: reservation.queuePosition })
          ) : null}
        </p>
      </div>
      <ReservationStatusBadge status={reservation.status} />
    </li>
  );
}

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className={cn(dashboardLinkClass, "inline-flex items-center gap-1")}>
      {label}
      <ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" />
    </Link>
  );
}

/** A member's home (SRS §3.3.1): what is on loan, what is reserved, fines and unread notifications. */
export function MemberDashboardView() {
  const t = useTranslations("dashboard.member");
  const tc = useTranslations("common");
  const tFines = useTranslations("fines.my");
  const query = useApiQuery(dashboardApi.member);
  const today = useLibraryToday();
  const data = query.data;
  const loading = query.isPending;
  const hasFines = data ? toMoney(data.unpaidFinesTotal).gt(0) : false;
  const overdueLoans = data?.currentLoans.filter((loan) => displayLoanStatus(loan) === LoanStatus.OVERDUE).length ?? 0;

  if (query.isError) return <ErrorState title={t("loadError")} onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      {hasFines && data ? (
        <Alert variant="warning">
          <p>{tFines("unpaidWarning")}</p>
          <Link href="/my/fines" className={dashboardLinkClass}>
            {t("fines.view")}
          </Link>
        </Alert>
      ) : null}

      <section aria-label={t("summary")} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={BookCopy}
          tone={overdueLoans > 0 ? "danger" : "default"}
          label={t("stats.onLoan")}
          value={data?.currentLoans.length}
          loading={loading}
          href="/my/loans"
        />
        <StatCard
          icon={CalendarClock}
          label={t("stats.reservations")}
          value={data?.reservations.length}
          loading={loading}
          href="/my/reservations"
        />
        <StatCard
          icon={Receipt}
          tone={hasFines ? "danger" : "success"}
          label={t("stats.unpaidFines")}
          value={data ? <MoneyText amount={data.unpaidFinesTotal} /> : undefined}
          loading={loading}
          href="/my/fines"
        />
        <StatCard
          icon={BellRing}
          tone={data && data.unreadNotifications > 0 ? "warning" : "default"}
          label={t("stats.unreadNotifications")}
          value={data?.unreadNotifications}
          loading={loading}
          href="/my/notifications"
        />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ListCard title={t("loans.title")} footer={<ViewAll href="/my/loans" label={t("loans.viewAll")} />}>
          {!data ? (
            <ListSkeleton label={tc("loading")} />
          ) : data.currentLoans.length === 0 ? (
            <EmptyState className="py-6" title={t("loans.emptyTitle")} description={t("loans.emptyDescription")} />
          ) : (
            <ul className="divide-border divide-y" aria-label={t("loans.title")}>
              {data.currentLoans.map((loan) => (
                <LoanRow key={loan.id} loan={loan} today={today} />
              ))}
            </ul>
          )}
        </ListCard>

        <ListCard title={t("reservations.title")} footer={<ViewAll href="/my/reservations" label={t("reservations.viewAll")} />}>
          {!data ? (
            <ListSkeleton label={tc("loading")} />
          ) : data.reservations.length === 0 ? (
            <EmptyState className="py-6" title={t("reservations.emptyTitle")} description={t("reservations.emptyDescription")} />
          ) : (
            <ul className="divide-border divide-y" aria-label={t("reservations.title")}>
              {data.reservations.map((reservation) => (
                <ReservationRow key={reservation.id} reservation={reservation} />
              ))}
            </ul>
          )}
        </ListCard>
      </div>

      <ListCard title={t("browse.title")} description={t("browse.description")}>
        <Button asChild>
          <Link href="/">
            <BookOpen className="size-4" aria-hidden />
            {t("browse.action")}
          </Link>
        </Button>
      </ListCard>
    </div>
  );
}
