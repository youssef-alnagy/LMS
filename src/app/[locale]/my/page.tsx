import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { MemberDashboardView } from "@/features/dashboard/components/member-dashboard-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MemberDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my");
  const t = await getTranslations("dashboard.member");
  const format = await getFormatter();

  return (
    <IntlScope files={["dashboard", "books"]}>
      <>
        <PageHeader className="pb-4" title={t("title")} description={format.dateTime(new Date(), { dateStyle: "full" })} />
        <MemberDashboardView />
      </>
    </IntlScope>
  );
}
