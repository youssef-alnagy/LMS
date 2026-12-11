"use client";

import { AlertTriangle, BookCopy, CalendarCheck, Receipt, UserCheck } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DateText, DateTimeText, useDateTimeFormatter } from "@/components/shared/date-text";
import { MoneyText } from "@/components/shared/money-text";
import { AuditAction } from "@/enums";
import { Link } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { daysBetween } from "@/lib/dates";
import { dashboardApi } from "../client/dashboard.api";
import type { ActivityItem, LibrarySummary, StaffDashboard } from "../dashboard.types";
import {
  dashboardLinkClass,
  EmptyLine,
  ListSkeleton,
  MetricTile,
  Panel,
  PanelGroup,
  ROW,
  RowList,
  SectionError,
  useLibraryToday,
  type Tone,
} from "./dashboard-parts";

const tone = (value: number, active: Tone): Tone => (value > 0 ? active : "default");

function MetricRow({ data, loading }: { data: StaffDashboard | undefined; loading: boolean }) {
  const t = useTranslations("dashboard.staff.metrics");
  const format = useFormatter();
  const nextHold = data?.readyReservations[0]?.expiresAt;
  return (
    <section aria-label={t("title")} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      <MetricTile
        icon={BookCopy}
        label={t("activeLoans")}
        value={data?.activeLoansCount}
        context={data ? t("activeLoansContext", { issued: data.today.issued, returned: data.today.returned }) : null}
        href="/staff/loans"
        loading={loading}
      />
      <MetricTile
        icon={AlertTriangle}
        label={t("overdue")}
        value={data?.overdueCount}
        context={data ? (data.overdueCount > 0 ? t("overdueContext") : t("overdueNone")) : null}
        href="/staff/loans?status=OVERDUE"
        tone={data ? tone(data.overdueCount, "danger") : "default"}
        loading={loading}
      />
      <MetricTile
        icon={CalendarCheck}
        label={t("ready")}
        value={data?.readyReservationsCount}
        context={
          data
            ? nextHold
              ? t("readyContext", { date: format.dateTime(new Date(nextHold), { dateStyle: "medium" }) })
              : t("readyNone")
            : null
        }
        href="/staff/reservations?status=READY"
        tone={data ? tone(data.readyReservationsCount, "warning") : "default"}
        loading={loading}
      />
      <MetricTile
        icon={UserCheck}
        label={t("pending")}
        value={data?.pendingMembersCount}
        context={data ? (data.pendingMembersCount > 0 ? t("pendingContext") : t("pendingNone")) : null}
        href="/staff/members?status=PENDING"
        tone={data ? tone(data.pendingMembersCount, "warning") : "default"}
        loading={loading}
      />
      <MetricTile
        className="col-span-2 sm:col-span-1"
        icon={Receipt}
        label={t("fines")}
        value={data ? <MoneyText amount={data.unpaidFines.total} /> : null}
        context={data ? t("finesContext", { count: data.unpaidFines.count }) : null}
        href="/staff/fines"
        tone={data ? tone(data.unpaidFines.count, "warning") : "default"}
        loading={loading}
      />
    </section>
  );
}

function Pair({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-sm">{top}</p>
      <p className="text-muted-foreground truncate text-xs">{bottom}</p>
    </div>
  );
}

function NeedsAttention({ data }: { data: StaffDashboard }) {
  const t = useTranslations("dashboard.staff.attention");
  const today = useLibraryToday();
  return (
    <Panel title={t("title")}>
      <PanelGroup title={t("overdue.title")} count={data.overdueCount} viewAll={{ href: "/staff/loans?status=OVERDUE", label: t("viewAll") }}>
        {data.overdueLoans.length === 0 ? (
          <EmptyLine>{t("overdue.empty")}</EmptyLine>
        ) : (
          <RowList label={t("overdue.title")}>
            {data.overdueLoans.map((loan) => (
              <li key={loan.id} className={ROW}>
                <Pair
                  top={
                    <Link href={`/books/${loan.book.id}`} className={dashboardLinkClass} dir="auto">
                      {loan.book.title}
                    </Link>
                  }
                  bottom={
                    <Link href={`/staff/members/${loan.member.id}`} className="underline-offset-4 hover:underline" dir="auto">
                      {loan.member.fullName}
                    </Link>
                  }
                />
                <div className="shrink-0 text-end">
                  <p className="text-danger-foreground text-sm font-medium">{t("overdue.days", { count: Math.max(1, daysBetween(loan.dueDate, today)) })}</p>
                  <p className="text-muted-foreground text-xs">
                    {t("overdue.due")} <DateText value={loan.dueDate} />
                  </p>
                </div>
              </li>
            ))}
          </RowList>
        )}
      </PanelGroup>

      <PanelGroup title={t("ready.title")} count={data.readyReservationsCount} viewAll={{ href: "/staff/reservations?status=READY", label: t("viewAll") }}>
        {data.readyReservations.length === 0 ? (
          <EmptyLine>{t("ready.empty")}</EmptyLine>
        ) : (
          <RowList label={t("ready.title")}>
            {data.readyReservations.map((reservation) => (
              <li key={reservation.id} className={ROW}>
                <Pair
                  top={
                    <Link href={`/books/${reservation.book.id}`} className={dashboardLinkClass} dir="auto">
                      {reservation.book.title}
                    </Link>
                  }
                  bottom={
                    <Link href={`/staff/members/${reservation.member.id}`} className="underline-offset-4 hover:underline" dir="auto">
                      {reservation.member.fullName}
                    </Link>
                  }
                />
                <p className="text-muted-foreground shrink-0 text-end text-xs">
                  {t("ready.expires")}
                  <br />
                  <DateTimeText value={reservation.expiresAt} dateOnly className="text-foreground text-sm" />
                </p>
              </li>
            ))}
          </RowList>
        )}
      </PanelGroup>

      <PanelGroup title={t("pending.title")} count={data.pendingMembersCount} viewAll={{ href: "/staff/members?status=PENDING", label: t("viewAll") }}>
        {data.pendingMembers.length === 0 ? (
          <EmptyLine>{t("pending.empty")}</EmptyLine>
        ) : (
          <RowList label={t("pending.title")}>
            {data.pendingMembers.map((member) => (
              <li key={member.id} className={ROW}>
                <Pair
                  top={
                    <Link href={`/staff/members/${member.id}`} className={dashboardLinkClass} dir="auto">
                      {member.fullName}
                    </Link>
                  }
                  bottom={<span dir="ltr">{member.email}</span>}
                />
                <p className="text-muted-foreground shrink-0 text-end text-xs">
                  {t("pending.registered")}
                  <br />
                  <DateTimeText value={member.createdAt} dateOnly className="text-foreground text-sm" />
                </p>
              </li>
            ))}
          </RowList>
        )}
      </PanelGroup>
    </Panel>
  );
}

const ACTIVITY_LINK = "font-medium underline decoration-border-strong underline-offset-4 hover:text-primary hover:decoration-primary";

const MESSAGE_KEY = {
  [AuditAction.LOAN_ISSUED]: "issued",
  [AuditAction.LOAN_RETURNED]: "returned",
  [AuditAction.FINE_WAIVED]: "fineWaived",
  [AuditAction.ROLE_CHANGED]: "roleChanged",
  [AuditAction.POLICY_CHANGED]: "policyChanged",
} as const;

function ActivityLine({ item }: { item: ActivityItem }) {
  const t = useTranslations("dashboard.staff.activity");
  const format = useFormatter();
  const formatDateTime = useDateTimeFormatter();
  const { book, member } = item;
  const memberHref = item.action === AuditAction.ROLE_CHANGED ? `/admin/users/${member?.id}` : `/staff/members/${member?.id}`;
  // `dir="auto"` keeps an English name readable inside Arabic text and vice versa.
  const text = t.rich(MESSAGE_KEY[item.action], {
    actorName: item.actor.fullName,
    bookTitle: book?.title ?? t("aBook"),
    memberName: member?.fullName ?? t("aMember"),
    actor: (chunks) => (
      <strong className="font-medium" dir="auto">
        {chunks}
      </strong>
    ),
    book: (chunks) =>
      book ? (
        <Link href={`/books/${book.id}`} className={ACTIVITY_LINK} dir="auto">
          {chunks}
        </Link>
      ) : (
        chunks
      ),
    member: (chunks) =>
      member ? (
        <Link href={memberHref} className={ACTIVITY_LINK} dir="auto">
          {chunks}
        </Link>
      ) : (
        chunks
      ),
  });
  const created = new Date(item.createdAt);
  return (
    <li className="px-4 py-2.5">
      <p className="text-sm leading-snug">{text}</p>
      <time
        dateTime={item.createdAt}
        title={formatDateTime(created)}
        className="text-muted-foreground text-xs"
        suppressHydrationWarning
      >
        {format.relativeTime(created, new Date())}
      </time>
    </li>
  );
}

function RecentActivity({ items, isAdmin }: { items: ActivityItem[]; isAdmin: boolean }) {
  const t = useTranslations("dashboard.staff.activity");
  return (
    <Panel title={t("title")} viewAll={isAdmin ? { href: "/admin/audit-log", label: t("viewAll") } : undefined}>
      {items.length === 0 ? (
        <EmptyLine>{t("empty")}</EmptyLine>
      ) : (
        <ul aria-label={t("title")} className="divide-border divide-y">
          {items.map((item) => (
            <ActivityLine key={item.id} item={item} />
          ))}
        </ul>
      )}
    </Panel>
  );
}

function LibraryGlance({ library }: { library: LibrarySummary }) {
  const t = useTranslations("dashboard.staff.glance");
  const rows: [string, ReactNode][] = [
    [t("titles"), library.titles],
    [t("copies"), t("copiesValue", { available: library.copiesAvailable, total: library.copiesTotal })],
    [t("members"), library.activeMembers],
    [t("librarians"), library.activeLibrarians],
    [t("admins"), library.activeAdmins],
  ];
  return (
    <Panel title={t("title")} viewAll={{ href: "/admin/users", label: t("manageAccounts") }}>
      <dl className="divide-border divide-y">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

/** Staff home (SRS §3.3.1): metrics row, then what needs attention beside recent activity. Admins get the glance panel. */
export function StaffDashboardView() {
  const t = useTranslations("dashboard.staff");
  const tc = useTranslations("common");
  const query = useApiQuery(dashboardApi.staff);
  const data = query.data;
  const retry = () => void query.refetch();

  return (
    <div className="space-y-4">
      <MetricRow data={data} loading={query.isPending} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {query.isError ? (
          <Panel title={t("attention.title")} className="lg:col-span-2">
            <SectionError title={t("loadError")} onRetry={retry} />
          </Panel>
        ) : !data ? (
          <>
            <Panel title={t("attention.title")}>
              <ListSkeleton rows={5} label={tc("loading")} />
            </Panel>
            <Panel title={t("activity.title")}>
              <ListSkeleton rows={5} label={tc("loading")} />
            </Panel>
          </>
        ) : (
          <>
            {/* The admin-only summary sits under the attention lists so the two columns stay balanced. */}
            <div className="space-y-4">
              <NeedsAttention data={data} />
              {data.library ? <LibraryGlance library={data.library} /> : null}
            </div>
            <RecentActivity items={data.recentActivity} isAdmin={Boolean(data.library)} />
          </>
        )}
      </div>
    </div>
  );
}
