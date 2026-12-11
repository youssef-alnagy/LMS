import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffFinesTable } from "@/features/fines/components/staff-fines-table";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffFinesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, STAFF_ROLES, "/staff/fines");
  const t = await getTranslations("fines.staff");

  return (
    <IntlScope files={["fines"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <StaffFinesTable role={user.role} />
        </Suspense>
      </>
    </IntlScope>
  );
}
