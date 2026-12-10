import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffReservationsTable } from "@/features/reservations/components/staff-reservations-table";
import { requirePageUser } from "@/lib/auth/page-guard";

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
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense>
        <StaffReservationsTable />
      </Suspense>
    </>
  );
}
