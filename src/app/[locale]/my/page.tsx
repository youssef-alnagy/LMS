import { getTranslations, setRequestLocale } from "next-intl/server";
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
  const user = await requirePageUser(locale, [UserRole.MEMBER], "/my");
  const t = await getTranslations("dashboard.member");

  return (
    <IntlScope files={["dashboard", "fines"]}>
      <>
        <PageHeader title={t("title")} description={t("welcome", { name: user.fullName })} />
        <MemberDashboardView />
      </>
    </IntlScope>
  );
}
