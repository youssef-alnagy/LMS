"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { DateText } from "@/components/shared/date-text";
import { IdText } from "@/components/shared/id-text";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LoanDto } from "../loans.types";
import { AutoFocus } from "./auto-focus";

/** Receipt shown after a successful issue (UC-10 step 7): loan number, book, member and due date. */
export function IssueReceiptCard({
  loan,
  onIssueAnother,
  onNewMember,
}: {
  loan: LoanDto;
  onIssueAnother: () => void;
  onNewMember: () => void;
}) {
  const t = useTranslations("circulation.issue.receipt");
  return (
    <Card className="border-success/40">
      <CardHeader>
        <CardTitle className="text-success-foreground flex items-center gap-2">
          <CheckCircle2 aria-hidden="true" className="size-5" />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("loanNumber")}</dt>
            <dd className="font-medium">
              <IdText value={loan.id} />
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("book")}</dt>
            <dd className="font-medium">{loan.book.title}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("member")}</dt>
            <dd className="font-medium">{loan.member.fullName}</dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("issueDate")}</dt>
            <dd className="font-medium">
              <DateText value={loan.issueDate} />
            </dd>
          </div>
          <div className="space-y-1">
            <dt className="text-muted-foreground text-sm">{t("dueDate")}</dt>
            <dd className="text-lg font-semibold">
              <DateText value={loan.dueDate} />
            </dd>
          </div>
        </dl>
        <AutoFocus className="flex flex-wrap gap-3">
          <Button data-autofocus onClick={onIssueAnother}>
            {t("another")}
          </Button>
          <Button variant="outline" onClick={onNewMember}>
            {t("newMember")}
          </Button>
        </AutoFocus>
      </CardContent>
    </Card>
  );
}
