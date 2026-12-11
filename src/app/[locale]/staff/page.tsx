import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffDashboardView } from "@/features/dashboard/components/staff-dashboard-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, STAFF_ROLES, "/staff");
  const t = await getTranslations("dashboard.staff");

  return (
    <IntlScope files={["dashboard", "circulation", "loans"]}>
      <>
        <PageHeader title={t("title")} description={t("welcome", { name: user.fullName })} />
        <StaffDashboardView />
      </>
    </IntlScope>
  );
}
