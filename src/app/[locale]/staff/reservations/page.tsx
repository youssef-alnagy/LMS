import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffReservationsTable } from "@/features/reservations/components/staff-reservations-table";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffReservationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/reservations");
  const t = await getTranslations("reservations.staff");

  return (
    <IntlScope files={["reservations"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <StaffReservationsTable />
        </Suspense>
      </>
    </IntlScope>
  );
}
