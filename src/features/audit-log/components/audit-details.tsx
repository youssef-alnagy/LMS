"use client";

import { useTranslations } from "next-intl";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { AuditAction, UserRole } from "@/enums";
import { useDisplayFormatters } from "@/features/loans/hooks/use-display-formatters";
import { Link } from "@/i18n/navigation";
import type { AuditLogDto } from "../audit-log.types";

type Details = Record<string, unknown>;

const linkClass = "text-primary font-medium underline-offset-4 hover:underline";
const MONEY_FIELDS = new Set(["dailyFineRate", "fineCap"]);

const asRecord = (value: unknown): Details => (value && typeof value === "object" && !Array.isArray(value) ? (value as Details) : {});
const asText = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const asNumber = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** The policy fields whose value differs between `before` and `after` (D-26: only changes are shown). */
export function changedPolicyFields(details: Details): string[] {
  const before = asRecord(details.before);
  const after = asRecord(details.after);
  return Object.keys(after).filter((key) => String(before[key]) !== String(after[key]));
}

function PolicyChanges({ details }: { details: Details }) {
  const t = useTranslations("auditLog.details");
  const tp = useTranslations("policies.fields");
  const display = useDisplayFormatters();
  const before = asRecord(details.before);
  const after = asRecord(details.after);
  const changed = changedPolicyFields(details);
  if (changed.length === 0) return <span className="text-muted-foreground">{t("none")}</span>;
  const show = (field: string, value: unknown) =>
    MONEY_FIELDS.has(field) && typeof value === "string" ? display.money(value) : String(value);
  return (
    <ul className="space-y-0.5">
      {changed.map((field) => (
        <li key={field}>{t("changed", { field: tp(`${field}.label`), before: show(field, before[field]), after: show(field, after[field]) })}</li>
      ))}
    </ul>
  );
}

function MemberLink({ id }: { id: number }) {
  const t = useTranslations("auditLog.details");
  return (
    <Link href={`/staff/members/${id}`} className={linkClass}>
      {t("member")} <IdText value={id} />
    </Link>
  );
}

function BookLink({ id }: { id: number }) {
  const t = useTranslations("auditLog.details");
  return (
    <Link href={`/books/${id}`} className={linkClass}>
      {t("book")} <IdText value={id} />
    </Link>
  );
}

/** Human-readable `details` of one audit row, per action (what each service writes). */
export function AuditDetails({ log }: { log: Pick<AuditLogDto, "action" | "details"> }) {
  const t = useTranslations("auditLog.details");
  const tRoles = useTranslations("roles");
  const display = useDisplayFormatters();
  const details = log.details;
  if (!details) return <span className="text-muted-foreground">{t("none")}</span>;

  switch (log.action) {
    case AuditAction.POLICY_CHANGED:
      return <PolicyChanges details={details} />;

    case AuditAction.FINE_WAIVED: {
      const amount = asText(details.amount);
      const reason = asText(details.reason);
      return (
        <div className="space-y-0.5">
          {amount ? <p>{t("waivedAmount", { amount: display.money(amount) })}</p> : null}
          {reason ? <p className="text-muted-foreground">{t("reason", { reason })}</p> : null}
        </div>
      );
    }

    case AuditAction.ROLE_CHANGED: {
      const from = asText(details.from);
      const to = asText(details.to);
      const roleLabel = (role: string | null) => (role && role in UserRole ? tRoles(role) : (role ?? t("none")));
      return <p>{t("roleChanged", { from: roleLabel(from), to: roleLabel(to) })}</p>;
    }

    case AuditAction.LOAN_ISSUED: {
      const memberId = asNumber(details.memberId);
      const bookId = asNumber(details.bookId);
      const dueDate = asText(details.dueDate);
      return (
        <div className="space-y-0.5">
          <p className="flex flex-wrap gap-x-3">
            {memberId ? <MemberLink id={memberId} /> : null}
            {bookId ? <BookLink id={bookId} /> : null}
          </p>
          {dueDate ? (
            <p className="text-muted-foreground">
              {t("dueOn")} <DateText value={dueDate} />
            </p>
          ) : null}
          {asNumber(details.fromReservation) ? <p className="text-muted-foreground">{t("fromReservation")}</p> : null}
        </div>
      );
    }

    case AuditAction.LOAN_RETURNED: {
      const memberId = asNumber(details.memberId);
      const bookId = asNumber(details.bookId);
      const daysLate = asNumber(details.daysLate);
      const fine = asText(details.fine);
      return (
        <div className="space-y-0.5">
          <p className="flex flex-wrap gap-x-3">
            {memberId ? <MemberLink id={memberId} /> : null}
            {bookId ? <BookLink id={bookId} /> : null}
          </p>
          {daysLate && daysLate > 0 ? <p className="text-muted-foreground">{t("daysLate", { count: daysLate })}</p> : null}
          {fine ? <p className="text-muted-foreground">{t("fineCharged", { amount: display.money(fine) })}</p> : null}
        </div>
      );
    }

    default:
      return <code className="text-muted-foreground text-xs break-all">{JSON.stringify(details)}</code>;
  }
}
