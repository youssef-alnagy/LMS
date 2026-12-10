"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CustomForm } from "@/components/forms/custom-form";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Link } from "@/i18n/navigation";
import { daysBetween } from "@/lib/dates";
import { requester } from "@/lib/api-client";
import { loansApi } from "../client/loans.api";
import { useDisplayFormatters } from "../hooks/use-display-formatters";
import { useLoanActions } from "../hooks/use-loan-actions";
import { activeLoanLookupQuery } from "../loans.schemas";
import type { LoanDto, ReturnResult } from "../loans.types";
import { AutoFocus } from "./auto-focus";
import { LoanStatusCell } from "./loan-status-cell";

function LoanCandidate({
  loan,
  onReturn,
  busy,
}: {
  loan: LoanDto;
  onReturn: () => void;
  busy: boolean;
}) {
  const t = useTranslations("circulation.return");
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="min-w-0 space-y-1">
        <p className="font-medium">{loan.book.title}</p>
        <dl className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <div className="flex gap-1">
            <dt>{t("loan.loanNumber")}:</dt>
            <dd>
              <IdText value={loan.id} />
            </dd>
          </div>
          <div className="flex gap-1">
            <dt>{t("loan.member")}:</dt>
            <dd>
              <Link
                href={`/staff/members/${loan.member.id}`}
                className="text-primary underline-offset-4 hover:underline"
              >
                {loan.member.fullName}
              </Link>
            </dd>
          </div>
          <div className="flex gap-1">
            <dt>{t("loan.dueDate")}:</dt>
            <dd>
              <DateText
                value={loan.dueDate}
                className={loan.isOverdue ? "text-danger font-semibold" : undefined}
              />
            </dd>
          </div>
        </dl>
      </div>
      <div className="flex items-center gap-3">
        <LoanStatusCell loan={loan} />
        <Button size="sm" loading={busy} onClick={onReturn}>
          {t("action")}
        </Button>
      </div>
    </li>
  );
}

function ReturnResultCard({ result, onAnother }: { result: ReturnResult; onAnother: () => void }) {
  const t = useTranslations("circulation.return");
  const display = useDisplayFormatters();
  const { loan, fine, heldForReservation } = result;
  const daysLate = loan.returnDate ? Math.max(0, daysBetween(loan.dueDate, loan.returnDate)) : 0;

  return (
    <Card className="border-success/40">
      <CardHeader>
        <CardTitle className="text-success-foreground flex items-center gap-2">
          <CheckCircle2 aria-hidden="true" className="size-5" />
          {t("result.title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("loan.book")}</dt>
            <dd className="font-medium">{loan.book.title}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("loan.loanNumber")}</dt>
            <dd className="font-medium">
              <IdText value={loan.id} />
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("loan.member")}</dt>
            <dd className="font-medium">{loan.member.fullName}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("result.returnedOn")}</dt>
            <dd className="font-medium">
              <DateText value={loan.returnDate} />
            </dd>
          </div>
          <div className="space-y-1 sm:col-span-2">
            <dd className={daysLate > 0 ? "text-danger font-medium" : "font-medium"}>
              {t("result.lateness", { count: daysLate })}
            </dd>
          </div>
        </dl>

        {fine ? (
          <Alert variant="warning" title={t("result.fine")}>
            <p className="text-base font-semibold">
              <MoneyText amount={fine.amount} />
            </p>
            <p>{fine.reason}</p>
          </Alert>
        ) : (
          <Alert variant="success">{t("result.noFine")}</Alert>
        )}

        {heldForReservation ? (
          <Alert variant="info">
            {t("result.held", {
              member: heldForReservation.member.fullName,
              date: heldForReservation.expiresAt
                ? display.dateTime(heldForReservation.expiresAt)
                : "—",
            })}
          </Alert>
        ) : (
          <Alert variant="info">{t("result.shelf")}</Alert>
        )}

        <AutoFocus>
          <Button data-autofocus onClick={onAnother}>
            {t("result.another")}
          </Button>
        </AutoFocus>
      </CardContent>
    </Card>
  );
}

/** Strips scanner/typing noise: spaces and hyphens never appear in a loan number or a normalised ISBN. */
function normaliseQuery(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

/**
 * Return desk (UC-11): ISBN or loan number → matching active loan(s) → confirm → result with the fine
 * created and whether the copy is held for a reservation or back on the shelf.
 */
export function ReturnDesk() {
  const t = useTranslations("circulation.return");
  const confirm = useConfirm();
  const display = useDisplayFormatters();
  const { returnLoan } = useLoanActions();
  const [candidates, setCandidates] = useState<LoanDto[] | null>(null);
  const [result, setResult] = useState<ReturnResult | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [formKey, setFormKey] = useState(0);

  function reset() {
    setCandidates(null);
    setResult(null);
    setFormKey((key) => key + 1);
  }

  async function confirmAndReturn(loan: LoanDto) {
    const ok = await confirm({
      title: t("confirmTitle"),
      description: t("confirmDescription", {
        title: loan.book.title,
        member: loan.member.fullName,
        dueDate: display.date(loan.dueDate),
      }),
      confirmLabel: t("confirmLabel"),
    });
    if (!ok) return;
    setBusyId(loan.id);
    const returned = await returnLoan(loan, { silent: true });
    setBusyId(null);
    if (returned) setResult(returned);
  }

  if (result) return <ReturnResultCard result={result} onAnother={reset} />;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <AutoFocus key={formKey}>
            <CustomForm
              schema={activeLoanLookupQuery}
              defaultValues={{ q: "" }}
              fields={[
                {
                  name: "q",
                  type: "text",
                  label: t("lookup.label"),
                  placeholder: t("lookup.placeholder"),
                  dir: "ltr",
                  autoComplete: "off",
                },
              ]}
              submitLabel={t("lookup.submit")}
              onSubmit={async (values) => {
                setCandidates(null);
                const loans = await requester(loansApi.activeLookup, {
                  query: { q: normaliseQuery(values.q) },
                });
                setCandidates(loans);
                const only = loans.length === 1 ? loans[0] : undefined;
                if (only) await confirmAndReturn(only);
              }}
              onError={(_error, form) => form.setFocus("q", { shouldSelect: true })}
            />
          </AutoFocus>
        </CardContent>
      </Card>

      {candidates && candidates.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{candidates.length > 1 ? t("pick.title") : t("pick.single")}</CardTitle>
            {candidates.length > 1 ? (
              <p className="text-muted-foreground text-sm">{t("pick.description")}</p>
            ) : null}
          </CardHeader>
          <CardContent>
            <ul className="divide-border divide-y rounded-lg border">
              {candidates.map((loan) => (
                <LoanCandidate
                  key={loan.id}
                  loan={loan}
                  busy={busyId === loan.id}
                  onReturn={() => void confirmAndReturn(loan)}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
