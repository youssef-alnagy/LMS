import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { MyReservationsView } from "@/features/reservations/components/my-reservations-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MyReservationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my/reservations");
  const t = await getTranslations("reservations.my");

  return (
    <IntlScope files={["reservations"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <MyReservationsView />
        </Suspense>
      </>
    </IntlScope>
  );
}
