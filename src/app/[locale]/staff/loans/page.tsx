import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffLoansTable } from "@/features/loans/components/staff-loans-table";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffLoansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/loans");
  const t = await getTranslations("loans.staff");

  return (
    <IntlScope files={["loans"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <StaffLoansTable />
        </Suspense>
      </>
    </IntlScope>
  );
}
