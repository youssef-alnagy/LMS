"use client";

import { useTranslations } from "next-intl";
import { IdText } from "@/components/shared/id-text";
import { MoneyText } from "@/components/shared/money-text";
import { UserStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UserStatus } from "@/enums";
import type { MemberLookupResult } from "@/features/members/members.types";
import { Link } from "@/i18n/navigation";
import { toMoney } from "@/lib/money";
import { useDisplayFormatters } from "../hooks/use-display-formatters";

export type IssueBlock = "notActive" | "limit" | "fines";

/** Client-side mirror of the issue eligibility the server enforces (BR-02, BR-07, FR-21/23). */
export function issueBlocks(lookup: MemberLookupResult): IssueBlock[] {
  const blocks: IssueBlock[] = [];
  if (lookup.member.status !== UserStatus.ACTIVE) blocks.push("notActive");
  if (lookup.activeLoans >= lookup.maxActiveLoans) blocks.push("limit");
  if (toMoney(lookup.unpaidFinesTotal).gt(0)) blocks.push("fines");
  return blocks;
}

interface MemberEligibilityCardProps {
  lookup: MemberLookupResult;
  onChangeMember: () => void;
  /** Issue a book the member has on hold (jumps straight to the confirm step). */
  onIssueHeld?: (isbn: string) => void;
}

/** Step-1 result of the issue desk: who the member is and whether they may borrow (UC-10). */
export function MemberEligibilityCard({
  lookup,
  onChangeMember,
  onIssueHeld,
}: MemberEligibilityCardProps) {
  const t = useTranslations("circulation.issue");
  const display = useDisplayFormatters();
  const { member } = lookup;
  const blocks = issueBlocks(lookup);
  const hasFines = toMoney(lookup.unpaidFinesTotal).gt(0);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <CardTitle>
            <Link
              href={`/staff/members/${member.id}`}
              className="underline-offset-4 hover:underline"
            >
              {member.fullName}
            </Link>
          </CardTitle>
          <div className="text-muted-foreground flex flex-wrap items-center gap-3 text-sm">
            <span>
              {t("eligibility.id")}: <IdText value={member.id} />
            </span>
            <UserStatusBadge status={member.status} />
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onChangeMember}>
          {t("member.change")}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("eligibility.activeLoans")}</dt>
            <dd className="text-lg font-semibold tabular-nums">
              {t("eligibility.activeLoansValue", {
                count: lookup.activeLoans,
                max: lookup.maxActiveLoans,
              })}
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("eligibility.unpaidFines")}</dt>
            <dd
              className={hasFines ? "text-danger text-lg font-semibold" : "text-lg font-semibold"}
            >
              <MoneyText amount={lookup.unpaidFinesTotal} />
            </dd>
          </div>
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

        {lookup.readyReservations.length > 0 ? (
          <section aria-label={t("eligibility.holds")} className="space-y-2">
            <h3 className="text-sm font-semibold">{t("eligibility.holds")}</h3>
            <p className="text-muted-foreground text-xs">{t("eligibility.holdsHint")}</p>
            <ul className="divide-border divide-y rounded-lg border">
              {lookup.readyReservations.map((reservation) => (
                <li
                  key={reservation.id}
                  className="flex flex-wrap items-center justify-between gap-2 p-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-medium">{reservation.book.title}</p>
                    <p className="text-muted-foreground text-xs">
                      <IdText value={reservation.book.isbn} />
                      {reservation.expiresAt ? (
                        <>
                          {" · "}
                          {t("eligibility.holdExpires", {
                            date: display.dateTime(reservation.expiresAt),
                          })}
                        </>
                      ) : null}
                    </p>
                  </div>
                  {onIssueHeld ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={blocks.length > 0}
                      onClick={() => onIssueHeld(reservation.book.isbn)}
                    >
                      {t("eligibility.issueHeld")}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </CardContent>
    </Card>
  );
}
