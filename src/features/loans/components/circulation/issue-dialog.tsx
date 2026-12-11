"use client";

import { useQueryClient } from "@tanstack/react-query";
import { BookUp, Bookmark, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type ReactNode } from "react";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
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
import { ErrorState } from "@/components/ui/error-state";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { booksApi } from "@/features/books/client/books.api";
import { dashboardApi } from "@/features/dashboard/client/dashboard.api";
import { membersApi } from "@/features/members/client/members.api";
import { reservationsApi } from "@/features/reservations/client/reservations.api";
import {
  endpointMatcher,
  isApiError,
  useApiMutation,
  useApiQuery,
  type ApiError,
} from "@/lib/api-client";
import { loansApi } from "../../client/loans.api";
import type { LoanDto } from "../../loans.types";
import { BookPicker, type BookChoice } from "./book-picker";
import { issueBlocks } from "./issue-blocks";
import { MemberEligibilitySummary } from "./member-eligibility-summary";
import { MemberPicker } from "./member-picker";

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}

function Receipt({
  loan,
  onAnother,
  onClose,
}: {
  loan: LoanDto;
  onAnother: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("circulation.issueDialog.receipt");
  const tc = useTranslations("common");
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
        <DialogDescription>{t("description", { member: loan.member.fullName })}</DialogDescription>
      </div>

      <div className="border-success/30 bg-success-soft/40 rounded-lg border p-4 text-center">
        <p className="text-muted-foreground text-sm">{t("dueDate")}</p>
        <p className="mt-1 text-2xl font-semibold">
          <DateText value={loan.dueDate} />
        </p>
      </div>

      <dl className="divide-border border-border divide-y rounded-lg border text-sm">
        {[
          [t("book"), loan.book.title],
          [t("member"), loan.member.fullName],
          [t("loanNumber"), <IdText key="id" value={loan.id} />],
          [t("issueDate"), <DateText key="date" value={loan.issueDate} />],
        ].map(([label, value]) => (
          <div key={String(label)} className="flex items-center justify-between gap-4 px-4 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 truncate text-end font-medium">{value}</dd>
          </div>
        ))}
      </dl>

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

function IssueDialogBody({
  presetMemberId,
  onClose,
}: {
  /** Member context: the member is fixed, so the picker is not shown. */
  presetMemberId?: number;
  onClose: () => void;
}) {
  const t = useTranslations("circulation.issueDialog");
  const tc = useTranslations("common");
  const queryClient = useQueryClient();
  const memberFieldId = useId();
  const bookFieldId = useId();
  const presetMember = presetMemberId !== undefined;
  const [memberId, setMemberId] = useState(presetMember ? String(presetMemberId) : "");
  const [book, setBook] = useState<BookChoice | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loan, setLoan] = useState<LoanDto | null>(null);

  const lookup = useApiQuery(
    membersApi.lookup,
    { query: { q: memberId } },
    { enabled: memberId !== "", gcTime: 0, refetchOnMount: "always" },
  );
  const issue = useApiMutation(loansApi.issue, {
    invalidate: [
      loansApi.list,
      loansApi.memberLoans,
      membersApi.get,
      booksApi.list,
      reservationsApi.list,
      reservationsApi.memberReservations,
    ],
  });
  const reserve = useApiMutation(reservationsApi.create, { invalidate: [reservationsApi.list] });

  const lookupData = lookup.data;
  const blocks = lookupData ? issueBlocks(lookupData) : [];
  const canPickBook = lookupData !== undefined && blocks.length === 0;
  const canReserve = error?.code === "NO_COPY_AVAILABLE" && error.details?.canReserve === true;

  function changeMember(next: string) {
    setMemberId(next);
    setBook(null);
    setError(null);
  }

  async function submit() {
    if (!lookupData || !book) return;
    setError(null);
    try {
      const issued = await issue.mutateAsync({
        body: { memberId: lookupData.member.id, bookId: book.id },
      });
      setLoan(issued);
      void queryClient.invalidateQueries(endpointMatcher(membersApi.lookup));
      void queryClient.invalidateQueries(endpointMatcher(dashboardApi.staff));
    } catch (caught) {
      if (isApiError(caught)) setError(caught);
      else toast.error(tc("somethingWentWrong"));
    }
  }

  async function reserveForMember() {
    if (!lookupData || !book) return;
    try {
      const reservation = await reserve.mutateAsync({
        body: { bookId: book.id, memberId: lookupData.member.id },
      });
      toast.success(t("noCopy.reserved", { position: reservation.queuePosition ?? 1 }));
      setBook(null);
      setError(null);
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : tc("somethingWentWrong"));
    }
  }

  if (loan) {
    return (
      <Receipt
        loan={loan}
        onClose={onClose}
        onAnother={() => {
          setLoan(null);
          setBook(null);
          setError(null);
        }}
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
          <BookUp className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {presetMember ? t("descriptionForMember") : t("description")}
          </DialogDescription>
        </div>
      </DialogHeader>

      <div className="space-y-5">
        {presetMember ? null : (
          <Field label={t("memberLabel")} htmlFor={memberFieldId}>
            <MemberPicker id={memberFieldId} value={memberId} onChange={changeMember} onlyActive />
          </Field>
        )}

        {memberId !== "" ? (
          lookup.isPending ? (
            <div
              className="border-border bg-surface-muted space-y-3 rounded-lg border p-3"
              aria-busy="true"
            >
              <Skeleton className="h-5 w-1/2" />
              <div className="grid grid-cols-3 gap-2">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            </div>
          ) : lookup.isError ? (
            <ErrorState
              title={lookup.error.message || t("lookupError")}
              onRetry={() => void lookup.refetch()}
            />
          ) : lookupData ? (
            <MemberEligibilitySummary lookup={lookupData} blocks={blocks} />
          ) : null
        ) : null}

        <Field
          label={t("bookLabel")}
          htmlFor={bookFieldId}
          hint={memberId === "" ? t("bookNeedsMember") : canPickBook ? t("bookHint") : undefined}
        >
          <BookPicker
            id={bookFieldId}
            value={book ? String(book.id) : ""}
            onChange={(next) => {
              setBook(next);
              setError(null);
            }}
            holds={lookupData?.readyReservations ?? []}
            disabled={!canPickBook}
          />
        </Field>

        {book ? (
          <div className="border-border flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md border px-3 py-2 text-sm">
            <span className="min-w-0 truncate font-medium">{book.title}</span>
            <span className="text-muted-foreground flex items-center gap-3">
              <IdText value={book.isbn} />
              {book.held ? (
                <span className="text-primary inline-flex items-center gap-1 font-medium">
                  <Bookmark aria-hidden="true" className="size-3.5" />
                  {t("heldNote")}
                </span>
              ) : book.availableCopies !== null && book.totalCopies !== null ? (
                <span className="tabular-nums">
                  {t("copies", { available: book.availableCopies, total: book.totalCopies })}
                </span>
              ) : null}
            </span>
          </div>
        ) : null}

        {canReserve ? (
          <Alert variant="warning" title={t("noCopy.title")}>
            <p>{t("noCopy.description")}</p>
            <Button
              className="mt-3"
              size="sm"
              loading={reserve.isPending}
              onClick={() => void reserveForMember()}
            >
              {t("noCopy.reserve")}
            </Button>
          </Alert>
        ) : error ? (
          <Alert variant="danger">{error.message}</Alert>
        ) : null}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={issue.isPending}>
          {tc("cancel")}
        </Button>
        <Button
          loading={issue.isPending}
          disabled={!book || !canPickBook || canReserve}
          onClick={() => void submit()}
        >
          {t("submit")}
        </Button>
      </DialogFooter>
    </>
  );
}

/**
 * Issue a book (UC-10, NFR-08): see the member's eligibility, pick the book, confirm, receipt.
 * Dashboard context: the member is picked first. Member context (`memberId`): the member is preset
 * and shown read-only, so only the book is chosen.
 */
export function IssueDialog({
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
      <DialogContent className="p-4 sm:max-w-xl sm:p-6">
        <IssueDialogBody presetMemberId={memberId} onClose={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
