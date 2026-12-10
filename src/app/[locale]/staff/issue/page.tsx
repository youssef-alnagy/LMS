import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { IssueDesk } from "@/features/loans/components/issue-desk";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function IssuePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/issue");
  const t = await getTranslations("circulation.issue");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="max-w-3xl">
        <IssueDesk />
      </div>
    </>
  );
}
