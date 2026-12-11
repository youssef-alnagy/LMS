"use client";

import { BookCopy, Bookmark, Receipt } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import type { MemberLookupResult } from "@/features/members/members.types";
import { cn } from "@/lib/utils";
import { useDisplayFormatters } from "../../hooks/use-display-formatters";
import type { IssueBlock } from "./issue-blocks";

function Stat({
  icon,
  label,
  children,
  tone = "default",
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  tone?: "default" | "danger" | "success";
}) {
  return (
    <div className="bg-surface flex min-w-0 flex-col gap-1 rounded-md px-3 py-2.5">
      <dt className="text-muted-foreground flex items-center gap-1.5 text-xs [&_svg]:size-3.5">
        {icon}
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={cn(
          "text-base font-semibold tabular-nums",
          tone === "danger" && "text-danger",
          tone === "success" && "text-success-foreground",
        )}
      >
        {children}
      </dd>
    </div>
  );
}

/** Who the member is and whether they may borrow (UC-10 step 2), with the business-rule messages. */
export function MemberEligibilitySummary({
  lookup,
  blocks,
}: {
  lookup: MemberLookupResult;
  blocks: readonly IssueBlock[];
}) {
  const t = useTranslations("circulation.issueDialog");
  const display = useDisplayFormatters();
  const { member } = lookup;
  const hasFines = blocks.includes("fines");
  const holds = lookup.readyReservations.length;

  return (
    <section
      aria-label={t("eligibility.title")}
      className="border-border bg-surface-muted space-y-3 rounded-lg border p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{member.fullName}</p>
          <p className="text-muted-foreground truncate text-xs">
            <span dir="ltr">{member.email}</span>
            {" · "}
            {t("eligibility.memberNo")} <IdText value={member.id} />
          </p>
        </div>
        <UserStatusBadge status={member.status} />
      </div>

      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Stat
          icon={<BookCopy aria-hidden="true" />}
          label={t("eligibility.activeLoans")}
          tone={blocks.includes("limit") ? "danger" : "default"}
        >
          {t("eligibility.activeLoansValue", {
            count: lookup.activeLoans,
            max: lookup.maxActiveLoans,
          })}
        </Stat>
        <Stat
          icon={<Receipt aria-hidden="true" />}
          label={t("eligibility.unpaidFines")}
          tone={hasFines ? "danger" : "default"}
        >
          <MoneyText amount={lookup.unpaidFinesTotal} />
        </Stat>
        <Stat
          icon={<Bookmark aria-hidden="true" />}
          label={t("eligibility.holds")}
          tone={holds > 0 ? "success" : "default"}
        >
          {holds}
        </Stat>
      </dl>

      {blocks.map((block) => (
        <Alert key={block} variant="danger">
          {block === "notActive" ? t("blocked.notActive") : null}
          {block === "limit"
            ? t("blocked.limit", { count: lookup.activeLoans, max: lookup.maxActiveLoans })
            : null}
          {block === "fines"
            ? t("blocked.fines", { amount: display.money(lookup.unpaidFinesTotal) })
            : null}
        </Alert>
      ))}
    </section>
  );
}
