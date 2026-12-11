"use client";

import { AlertTriangle, BookCopy, CalendarCheck, Receipt } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { DateText, DateTimeText } from "@/components/shared/date-text";
import { MoneyText } from "@/components/shared/money-text";
import { BookAvailabilityBadge, ReservationStatusBadge } from "@/components/shared/status-badge";
import { LoanStatus, ReservationStatus } from "@/enums";
import { booksApi } from "@/features/books/client/books.api";
import { BookCover } from "@/features/books/components/book-cover";
import { displayLoanStatus, LoanStatusCell } from "@/features/loans/components/loan-status-cell";
import { Link } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { daysBetween } from "@/lib/dates";
import { toMoney } from "@/lib/money";
import { dashboardApi } from "../client/dashboard.api";
import type { MemberDashboard } from "../dashboard.types";
import {
  dashboardLinkClass,
  EmptyLine,
  ListSkeleton,
  MetricTile,
  Panel,
  ROW,
  RowList,
  SectionError,
  useLibraryToday,
  type Tone,
} from "./dashboard-parts";

/** A loan due within this many days (and not yet overdue) is "due soon", like the reminder e-mail. */
const DUE_SOON_DAYS = 2;
const RECENT_BOOKS = 5;

const tone = (value: number, active: Tone): Tone => (value > 0 ? active : "default");

function MetricRow({ data, loading }: { data: MemberDashboard | undefined; loading: boolean }) {
  const t = useTranslations("dashboard.member.metrics");
  const format = useFormatter();
  const today = useLibraryToday();
  const loans = data?.currentLoans ?? [];
  const overdue = loans.filter((loan) => displayLoanStatus(loan) === LoanStatus.OVERDUE).length;
  const dueSoon = loans.filter(
    (loan) => displayLoanStatus(loan) !== LoanStatus.OVERDUE && daysBetween(today, loan.dueDate) <= DUE_SOON_DAYS,
  ).length;
  const ready = data?.reservations.filter((r) => r.status === ReservationStatus.READY) ?? [];
  const waiting = (data?.reservations.length ?? 0) - ready.length;
  const holdUntil = ready.find((r) => r.expiresAt)?.expiresAt;
  const owes = data ? toMoney(data.unpaidFinesTotal).gt(0) : false;
  return (
    <section aria-label={t("title")} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <MetricTile
        icon={BookCopy}
        label={t("loans")}
        value={loans.length}
        context={t("loansContext", { count: loans.length })}
        href="/my/loans"
        loading={loading}
      />
      <MetricTile
        icon={AlertTriangle}
        label={t("due")}
        value={overdue + dueSoon}
        context={t("dueContext", { overdue, dueSoon })}
        href="/my/loans"
        tone={overdue > 0 ? "danger" : tone(dueSoon, "warning")}
        loading={loading}
      />
      <MetricTile
        icon={CalendarCheck}
        label={t("ready")}
        value={ready.length}
        context={
          holdUntil ? t("readyContext", { date: format.dateTime(new Date(holdUntil), { dateStyle: "medium" }) }) : t("waitingContext", { count: waiting })
        }
        href="/my/reservations"
        tone={tone(ready.length, "warning")}
        loading={loading}
      />
      <MetricTile
        icon={Receipt}
        label={t("fines")}
        value={data ? <MoneyText amount={data.unpaidFinesTotal} /> : null}
        context={owes ? t("finesOwed") : t("finesNone")}
        href="/my/fines"
        tone={owes ? "warning" : "default"}
        loading={loading}
      />
    </section>
  );
}

function MyLoans({ loans }: { loans: MemberDashboard["currentLoans"] }) {
  const t = useTranslations("dashboard.member.loans");
  const today = useLibraryToday();
  return loans.length === 0 ? (
    <EmptyLine>{t("empty")}</EmptyLine>
  ) : (
    <RowList label={t("title")}>
      {loans.map((loan) => {
        const overdue = displayLoanStatus(loan) === LoanStatus.OVERDUE;
        const left = daysBetween(today, loan.dueDate);
        return (
          <li key={loan.id} className={ROW}>
            <div className="min-w-0">
              <Link href={`/books/${loan.book.id}`} className={`${dashboardLinkClass} block truncate text-sm`}>
                <bdi>{loan.book.title}</bdi>
              </Link>
              <p className="text-muted-foreground text-xs">
                {t("due")} <DateText value={loan.dueDate} />
                {overdue ? <span className="text-danger-foreground font-medium"> · {t("daysOverdue", { count: Math.max(1, -left) })}</span> : null}
                {!overdue && left >= 0 && left <= DUE_SOON_DAYS ? <span className="text-warning-foreground font-medium"> · {t("dueSoon")}</span> : null}
              </p>
            </div>
            <LoanStatusCell loan={loan} />
          </li>
        );
      })}
    </RowList>
  );
}

function MyReservations({ reservations }: { reservations: MemberDashboard["reservations"] }) {
  const t = useTranslations("dashboard.member.reservations");
  return reservations.length === 0 ? (
    <EmptyLine>{t("empty")}</EmptyLine>
  ) : (
    <RowList label={t("title")}>
      {reservations.map((reservation) => (
        <li key={reservation.id} className={ROW}>
          <div className="min-w-0">
            <Link href={`/books/${reservation.book.id}`} className={`${dashboardLinkClass} block truncate text-sm`}>
              <bdi>{reservation.book.title}</bdi>
            </Link>
            <p className="text-muted-foreground text-xs">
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
      ))}
    </RowList>
  );
}

/** "Recently added": its own query, so a failure here never hides the member's loans. */
function RecentBooks() {
  const t = useTranslations("dashboard.member.recent");
  const tc = useTranslations("common");
  const format = useFormatter();
  const query = useApiQuery(booksApi.list, { query: { page: 1, limit: RECENT_BOOKS, sortBy: "createdAt", sortOrder: "DESC" } });
  const books = query.data?.data ?? [];
  return (
    <Panel title={t("title")} viewAll={{ href: "/", label: t("browse") }}>
      {query.isError ? (
        <SectionError title={t("loadError")} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <ListSkeleton label={tc("loading")} />
      ) : books.length === 0 ? (
        <EmptyLine>{t("empty")}</EmptyLine>
      ) : (
        <RowList label={t("title")}>
          {books.map((book) => (
            <li key={book.id} className={ROW}>
              <div className="flex min-w-0 items-center gap-3">
                <BookCover book={book} size="thumb" sizes="40px" className="w-8 shrink-0" />
                <div className="min-w-0">
                  <Link href={`/books/${book.id}`} className={`${dashboardLinkClass} block truncate text-sm`}>
                    <bdi>{book.title}</bdi>
                  </Link>
                  <p className="text-muted-foreground truncate text-xs">
                    <bdi>{format.list(book.authors.map((a) => a.name), { type: "conjunction", style: "short" })}</bdi>
                  </p>
                </div>
              </div>
              <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
            </li>
          ))}
        </RowList>
      )}
    </Panel>
  );
}

/** A member's home (SRS §3.3.1): compact tiles, what is on loan and reserved, and what is new in the catalogue. */
export function MemberDashboardView() {
  const t = useTranslations("dashboard.member");
  const tc = useTranslations("common");
  const query = useApiQuery(dashboardApi.member);
  const data = query.data;
  const retry = () => void query.refetch();

  return (
    <div className="space-y-4">
      <MetricRow data={data} loading={query.isPending} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel title={t("loans.title")} count={data?.currentLoans.length} viewAll={{ href: "/my/loans", label: t("viewAll") }}>
          {query.isError ? (
            <SectionError title={t("loadError")} onRetry={retry} />
          ) : !data ? (
            <ListSkeleton rows={4} label={tc("loading")} />
          ) : (
            <MyLoans loans={data.currentLoans} />
          )}
        </Panel>
        <div className="space-y-4">
          <Panel title={t("reservations.title")} count={data?.reservations.length} viewAll={{ href: "/my/reservations", label: t("viewAll") }}>
            {query.isError ? (
              <SectionError title={t("loadError")} onRetry={retry} />
            ) : !data ? (
              <ListSkeleton label={tc("loading")} />
            ) : (
              <MyReservations reservations={data.reservations} />
            )}
          </Panel>
          <RecentBooks />
        </div>
      </div>
    </div>
  );
}
