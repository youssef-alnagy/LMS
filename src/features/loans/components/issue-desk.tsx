"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { IdText, toLatinDigits } from "@/components/shared/id-text";
import { BookAvailabilityBadge } from "@/components/shared/status-badge";
import { CustomForm } from "@/components/forms/custom-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { booksApi } from "@/features/books/client/books.api";
import type { BookDetails } from "@/features/books/books.types";
import { membersApi } from "@/features/members/client/members.api";
import { memberLookupQuery } from "@/features/members/members.schemas";
import type { MemberLookupResult } from "@/features/members/members.types";
import { reservationsApi } from "@/features/reservations/client/reservations.api";
import { isApiError, requester, useApiMutation, type ApiError } from "@/lib/api-client";
import { loansApi } from "../client/loans.api";
import { issueByIsbnSchema } from "../loans.schemas";
import type { LoanDto } from "../loans.types";
import { AutoFocus } from "./auto-focus";
import { IssueReceiptCard } from "./issue-receipt-card";
import { issueBlocks, MemberEligibilityCard } from "./member-eligibility-card";

const isbnOnlySchema = issueByIsbnSchema.pick({ isbn: true });

type Stage =
  { name: "isbn" } | { name: "confirm"; book: BookDetails } | { name: "receipt"; loan: LoanDto };

function ConfirmStep({
  lookup,
  book,
  onBack,
  onIssued,
  onReserved,
}: {
  lookup: MemberLookupResult;
  book: BookDetails;
  onBack: () => void;
  onIssued: (loan: LoanDto) => void;
  onReserved: () => void;
}) {
  const t = useTranslations("circulation.issue");
  const tc = useTranslations("common");
  const [error, setError] = useState<ApiError | null>(null);
  const issue = useApiMutation(loansApi.issue, {
    invalidate: [loansApi.list, membersApi.get],
  });
  const reserve = useApiMutation(reservationsApi.create, { invalidate: [reservationsApi.list] });
  const hasHold = lookup.readyReservations.some((reservation) => reservation.book.id === book.id);

  async function submitIssue() {
    setError(null);
    try {
      onIssued(await issue.mutateAsync({ body: { memberId: lookup.member.id, isbn: book.isbn } }));
    } catch (caught) {
      if (isApiError(caught)) setError(caught);
      else toast.error(tc("somethingWentWrong"));
    }
  }

  async function reserveForMember() {
    try {
      const reservation = await reserve.mutateAsync({
        body: { bookId: book.id, memberId: lookup.member.id },
      });
      toast.success(t("noCopy.reserved", { position: reservation.queuePosition ?? 1 }));
      onReserved();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : tc("somethingWentWrong"));
    }
  }

  const canReserve = error?.code === "NO_COPY_AVAILABLE" && error.details?.canReserve === true;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("confirm.title")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1 sm:col-span-2">
            <dt className="text-muted-foreground text-sm">{t("confirm.book")}</dt>
            <dd className="text-lg font-semibold">{book.title}</dd>
            <dd className="text-muted-foreground text-sm">
              <IdText value={book.isbn} />
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("confirm.member")}</dt>
            <dd className="font-medium">{lookup.member.fullName}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("confirm.availability")}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <BookAvailabilityBadge available={book.isAvailable} archived={book.archived} />
              <span className="text-sm tabular-nums">
                {t("confirm.copies", { available: book.availableCopies, total: book.totalCopies })}
              </span>
            </dd>
          </div>
        </dl>

        {book.archived ? <Alert variant="danger">{t("confirm.archived")}</Alert> : null}
        {hasHold ? <Alert variant="info">{t("confirm.heldNote")}</Alert> : null}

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

        <AutoFocus className="flex flex-wrap justify-end gap-3">
          <Button variant="ghost" onClick={onBack} disabled={issue.isPending}>
            {t("confirm.changeBook")}
          </Button>
          {canReserve ? null : (
            <Button
              data-autofocus
              loading={issue.isPending}
              disabled={book.archived}
              onClick={() => void submitIssue()}
            >
              {t("confirm.submit")}
            </Button>
          )}
        </AutoFocus>
      </CardContent>
    </Card>
  );
}

/**
 * Issue desk (UC-10, NFR-08): member ID/email → eligibility card → ISBN (scanner-friendly, Enter
 * submits) → confirm → receipt. Three steps; the member stays selected for "Issue another".
 */
export function IssueDesk() {
  const t = useTranslations("circulation.issue");
  const tc = useTranslations("common");
  const [lookup, setLookup] = useState<MemberLookupResult | null>(null);
  const [stage, setStage] = useState<Stage>({ name: "isbn" });
  // Bumped to remount (and re-focus) the ISBN form.
  const [isbnKey, setIsbnKey] = useState(0);

  function resetToIsbn() {
    setStage({ name: "isbn" });
    setIsbnKey((key) => key + 1);
  }

  function newMember() {
    setLookup(null);
    resetToIsbn();
  }

  async function previewByIsbn(isbn: string) {
    const book = await requester(booksApi.byIsbn, { params: { isbn } });
    setStage({ name: "confirm", book });
  }

  function onIssued(loan: LoanDto) {
    setLookup((current) =>
      current
        ? {
            ...current,
            activeLoans: current.activeLoans + 1,
            readyReservations: current.readyReservations.filter(
              (hold) => hold.book.id !== loan.book.id,
            ),
          }
        : current,
    );
    setStage({ name: "receipt", loan });
  }

  if (!lookup) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("member.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <AutoFocus>
            <CustomForm
              schema={memberLookupQuery}
              defaultValues={{ q: "" }}
              fields={[
                {
                  name: "q",
                  type: "text",
                  label: t("member.label"),
                  placeholder: t("member.placeholder"),
                  dir: "ltr",
                  autoComplete: "off",
                },
              ]}
              submitLabel={t("member.submit")}
              onSubmit={async (values) => {
                setLookup(
                  await requester(membersApi.lookup, { query: { q: toLatinDigits(values.q) } }),
                );
                resetToIsbn();
              }}
            />
          </AutoFocus>
        </CardContent>
      </Card>
    );
  }

  const blocked = issueBlocks(lookup).length > 0;

  return (
    <div className="space-y-6">
      <MemberEligibilityCard
        lookup={lookup}
        onChangeMember={newMember}
        onIssueHeld={(isbn) => {
          void previewByIsbn(isbn).catch((error: unknown) =>
            toast.error(error instanceof Error ? error.message : tc("somethingWentWrong")),
          );
        }}
      />

      {stage.name === "receipt" ? (
        <IssueReceiptCard loan={stage.loan} onIssueAnother={resetToIsbn} onNewMember={newMember} />
      ) : null}

      {stage.name === "isbn" && !blocked ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("isbn.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <AutoFocus key={isbnKey}>
              <CustomForm
                schema={isbnOnlySchema}
                defaultValues={{ isbn: "" }}
                fields={[
                  {
                    name: "isbn",
                    type: "text",
                    label: t("isbn.label"),
                    placeholder: t("isbn.placeholder"),
                    dir: "ltr",
                    autoComplete: "off",
                    inputMode: "text",
                  },
                ]}
                submitLabel={t("isbn.submit")}
                onSubmit={async (values) => {
                  await previewByIsbn(values.isbn);
                }}
                onError={(_error, form) => form.setFocus("isbn", { shouldSelect: true })}
              />
            </AutoFocus>
          </CardContent>
        </Card>
      ) : null}

      {stage.name === "confirm" ? (
        <ConfirmStep
          lookup={lookup}
          book={stage.book}
          onBack={resetToIsbn}
          onIssued={onIssued}
          onReserved={resetToIsbn}
        />
      ) : null}
    </div>
  );
}
