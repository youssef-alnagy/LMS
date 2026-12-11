import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffDashboardView } from "@/features/dashboard/components/staff-dashboard-view";
import { StaffQuickActions } from "@/features/dashboard/components/staff-quick-actions";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff");
  const t = await getTranslations("dashboard.staff");
  const format = await getFormatter();

  return (
    <IntlScope files={["dashboard", "circulation", "loans"]}>
      <>
        <PageHeader
          className="pb-4"
          title={t("title")}
          description={format.dateTime(new Date(), { dateStyle: "full" })}
          actions={<StaffQuickActions />}
        />
        <StaffDashboardView />
      </>
    </IntlScope>
  );
}
