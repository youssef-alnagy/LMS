"use client";

import { BookDown, BookPlus, BookUp, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useCirculationDialogs } from "@/features/loans/components/circulation/circulation-dialogs-provider";
import { Link } from "@/i18n/navigation";

/** The desk actions, in the dashboard header: Issue / Return open the shared dialogs (member picked inside). */
export function StaffQuickActions() {
  const t = useTranslations("dashboard.staff.actions");
  const dialogs = useCirculationDialogs();
  return (
    <div role="group" aria-label={t("title")} className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
      <Button aria-haspopup="dialog" onClick={() => dialogs.openIssue()}>
        <BookUp className="size-4" aria-hidden="true" />
        {t("issue")}
      </Button>
      <Button variant="outline" aria-haspopup="dialog" onClick={() => dialogs.openReturn()}>
        <BookDown className="size-4" aria-hidden="true" />
        {t("return")}
      </Button>
      <Button asChild variant="outline">
        <Link href="/staff/members/new">
          <UserPlus className="size-4" aria-hidden="true" />
          {t("newMember")}
        </Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/staff/books/new">
          <BookPlus className="size-4" aria-hidden="true" />
          {t("newBook")}
        </Link>
      </Button>
    </div>
  );
}
