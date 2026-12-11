"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BookDown, CheckCircle2 } from "lucide-react";
import { useTimeZone, useTranslations } from "next-intl";
import { useId, useMemo, useState, type ReactNode } from "react";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { LoanStatusBadge, UserStatusBadge } from "@/components/shared/status-badge";
import { DataTable, type DataTableColumn } from "@/components/table/data-table";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { LoanStatus } from "@/enums";
import { dashboardApi } from "@/features/dashboard/client/dashboard.api";
import { membersApi } from "@/features/members/client/members.api";
import { endpointMatcher, useApiQuery } from "@/lib/api-client";
import { calendarDateIn, daysBetween } from "@/lib/dates";
import { loansApi } from "../../client/loans.api";
import { useDisplayFormatters } from "../../hooks/use-display-formatters";
import { useLoanActions } from "../../hooks/use-loan-actions";
import type { LoanDto, ReturnResult } from "../../loans.types";
import { displayLoanStatus } from "../loan-status-cell";
import { MemberPicker } from "./member-picker";

type View =
  { name: "list" } | { name: "confirm"; loan: LoanDto } | { name: "result"; result: ReturnResult };

function useLibraryToday(): string {
  const timeZone = useTimeZone() ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  return calendarDateIn(timeZone);
}

function DetailRows({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="divide-border border-border divide-y rounded-lg border text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-center justify-between gap-4 px-4 py-2.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 truncate text-end font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReturnConfirm({
  loan,
  daysLate,
  busy,
  onBack,
  onConfirm,
}: {
  loan: LoanDto;
  daysLate: number;
  busy: boolean;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("circulation.returnDialog.confirm");
  const tc = useTranslations("common");
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <DetailRows
        rows={[
          [t("book"), loan.book.title],
          [t("member"), loan.member.fullName],
          [t("borrowed"), <DateText key="b" value={loan.issueDate} />],
          [
            t("due"),
            <DateText
              key="d"
              value={loan.dueDate}
              className={daysLate > 0 ? "text-danger" : undefined}
            />,
          ],
          [t("loanNumber"), <IdText key="n" value={loan.id} />],
        ]}
      />
      {daysLate > 0 ? (
        <Alert variant="warning" title={t("overdue", { count: daysLate })}>
          {t("fineNotice")}
        </Alert>
      ) : (
        <Alert variant="success">{t("onTime")}</Alert>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onBack} disabled={busy}>
          {tc("back")}
        </Button>
        <Button data-autofocus autoFocus loading={busy} onClick={onConfirm}>
          {t("submit")}
        </Button>
      </DialogFooter>
    </>
  );
}

function ReturnOutcome({
  result,
  onAnother,
  onClose,
}: {
  result: ReturnResult;
  onAnother: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("circulation.returnDialog.result");
  const tc = useTranslations("common");
  const display = useDisplayFormatters();
  const { loan, fine, heldForReservation } = result;
  const daysLate = loan.returnDate ? Math.max(0, daysBetween(loan.dueDate, loan.returnDate)) : 0;
  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <span
          aria-hidden="true"
          className="bg-success-soft text-success-foreground flex size-14 items-center justify-center rounded-full"
        >
          <CheckCircle2 className="size-8" />
        </span>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>
          {t("description", { title: loan.book.title, member: loan.member.fullName })}
        </DialogDescription>
      </div>
      <DetailRows
        rows={[
          [t("returnedOn"), <DateText key="r" value={loan.returnDate} />],
          [t("lateness"), t("latenessValue", { count: daysLate })],
        ]}
      />
      {fine ? (
        <Alert variant="warning" title={t("fine")}>
          <p className="text-base font-semibold">
            <MoneyText amount={fine.amount} />
          </p>
          <p>{fine.reason}</p>
        </Alert>
      ) : (
        <Alert variant="success">{t("noFine")}</Alert>
      )}
      {heldForReservation ? (
        <Alert variant="info">
          {t("held", {
            member: heldForReservation.member.fullName,
            date: heldForReservation.expiresAt
              ? display.dateTime(heldForReservation.expiresAt)
              : "—",
          })}
        </Alert>
      ) : (
        <Alert variant="info">{t("shelf")}</Alert>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {tc("close")}
        </Button>
        <Button data-autofocus autoFocus onClick={onAnother}>
          {t("another")}
        </Button>
      </DialogFooter>
    </>
  );
}

/** Member context: who is returning, read-only (replaces the member picker). */
function PresetMember({ memberId }: { memberId: number }) {
  const t = useTranslations("circulation.returnDialog");
  const member = useApiQuery(membersApi.get, { params: { id: memberId } });
  if (!member.data) {
    return member.isError ? null : <Skeleton className="h-14 w-full" aria-busy="true" />;
  }
  return (
    <section
      aria-label={t("memberLabel")}
      className="border-border bg-surface-muted flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold">{member.data.fullName}</p>
        <p className="text-muted-foreground truncate text-xs">
          <span dir="ltr">{member.data.email}</span>
          {" · "}
          {t("memberNo")} <IdText value={member.data.id} />
        </p>
      </div>
      <UserStatusBadge status={member.data.status} />
    </section>
  );
}

function ReturnDialogBody({
  presetMemberId,
  onClose,
}: {
  /** Member context: the member is fixed, so the picker is not shown. */
  presetMemberId?: number;
  onClose: () => void;
}) {
  const t = useTranslations("circulation.returnDialog");
  const tl = useTranslations("loans");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const memberFieldId = useId();
  const today = useLibraryToday();
  const { returnLoan } = useLoanActions();
  const presetMember = presetMemberId !== undefined;
  const [memberId, setMemberId] = useState(presetMember ? String(presetMemberId) : "");
  const [view, setView] = useState<View>({ name: "list" });
  const [busy, setBusy] = useState(false);

  const loans = useApiQuery(
    loansApi.memberLoans,
    { params: { id: Number(memberId) }, query: { scope: "current", limit: 100 } },
    { enabled: memberId !== "", refetchOnMount: "always" },
  );

  const daysLateOf = (loan: LoanDto) => Math.max(0, daysBetween(loan.dueDate, today));

  const columns = useMemo<DataTableColumn<LoanDto>[]>(() => {
    const statusOf = (loan: LoanDto) => {
      const late = daysBetween(loan.dueDate, today);
      const status = late > 0 ? LoanStatus.OVERDUE : displayLoanStatus(loan);
      return (
        <div className="flex flex-col items-start gap-1">
          <LoanStatusBadge status={status} />
          {late > 0 ? (
            <span className="text-danger text-xs">{tl("overdueBy", { count: late })}</span>
          ) : null}
        </div>
      );
    };
    const dueOf = (loan: LoanDto) => (
      <DateText
        value={loan.dueDate}
        className={daysBetween(loan.dueDate, today) > 0 ? "text-danger font-semibold" : undefined}
      />
    );
    // Narrow screens fold Borrowed, Due and Status into the Book cell so the row action stays on screen.
    const wide = {
      className: "hidden whitespace-nowrap sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    };
    return [
      {
        key: "book",
        header: t("columns.book"),
        cell: (loan) => (
          <div className="min-w-0 space-y-0.5">
            <p className="font-medium">{loan.book.title}</p>
            <p className="text-muted-foreground text-xs">
              <IdText value={loan.book.isbn} />
            </p>
            <div className="flex flex-col items-start gap-1 pt-1 text-xs sm:hidden">
              {statusOf(loan)}
              <span className="text-muted-foreground">
                {t("columns.due")}: {dueOf(loan)}
              </span>
            </div>
          </div>
        ),
      },
      {
        key: "issueDate",
        header: t("columns.borrowed"),
        ...wide,
        cell: (loan) => <DateText value={loan.issueDate} />,
      },
      { key: "dueDate", header: t("columns.due"), ...wide, cell: dueOf },
      { key: "status", header: t("columns.status"), ...wide, cell: statusOf },
      {
        // The dialog's only row operation, so it is a visible button rather than a "…" menu item.
        key: "actions",
        header: <span className="sr-only">{t("returnAction")}</span>,
        align: "end",
        cell: (loan) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setView({ name: "confirm", loan })}
            aria-label={`${t("returnAction")}: ${loan.book.title}`}
          >
            <BookDown aria-hidden="true" className="size-4" />
            {t("returnAction")}
          </Button>
        ),
      },
    ];
  }, [t, tl, today]);

  async function confirmReturn(loan: LoanDto) {
    setBusy(true);
    const result = await returnLoan(loan, { silent: true });
    setBusy(false);
    if (result) {
      setView({ name: "result", result });
      void queryClient.invalidateQueries(endpointMatcher(dashboardApi.staff));
    } else {
      setView({ name: "list" });
    }
  }

  if (view.name === "confirm") {
    return (
      <ReturnConfirm
        loan={view.loan}
        daysLate={daysLateOf(view.loan)}
        busy={busy}
        onBack={() => setView({ name: "list" })}
        onConfirm={() => void confirmReturn(view.loan)}
      />
    );
  }

  if (view.name === "result") {
    return (
      <ReturnOutcome
        result={view.result}
        onClose={onClose}
        onAnother={() => setView({ name: "list" })}
      />
    );
  }

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3">
        <span
          aria-hidden="true"
          className="bg-primary-soft text-primary-soft-foreground flex size-10 shrink-0 items-center justify-center rounded-full"
        >
          <BookDown className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {presetMember ? t("descriptionForMember") : t("description")}
          </DialogDescription>
        </div>
      </DialogHeader>

      {presetMember ? (
        <PresetMember memberId={presetMemberId} />
      ) : (
        <div className="space-y-2">
          <Label htmlFor={memberFieldId}>{t("memberLabel")}</Label>
          <MemberPicker
            id={memberFieldId}
            value={memberId}
            onChange={(next) => {
              setMemberId(next);
              setView({ name: "list" });
            }}
          />
        </div>
      )}

      {memberId !== "" ? (
        <DataTable<LoanDto>
          // The columns fold into the Book cell on narrow screens, so drop the table's own minimum width.
          className="[&_table]:min-w-0"
          caption={t("tableCaption")}
          data={loans.data?.data ?? []}
          loading={loans.isFetching}
          error={loans.error}
          onRetry={() => void loans.refetch()}
          rowKey={(loan) => loan.id}
          columns={columns}
          emptyTitle={t("emptyTitle")}
          emptyDescription={t("emptyDescription")}
        />
      ) : null}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          {tc("close")}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Return a book (UC-11): pick one of the member's current loans, confirm, see the fine / hold outcome.
 * Dashboard context: the member is picked first. Member context (`memberId`): the member is preset
 * and shown read-only, so only their loans are listed.
 */
export function ReturnDialog({
  open,
  onOpenChange,
  memberId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId?: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-4 sm:max-w-3xl sm:p-6">
        <ReturnDialogBody presetMemberId={memberId} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
