import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { ReportsView } from "@/features/reports/components/reports-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { env } from "@/lib/config/env";
import { calendarDateIn } from "@/lib/dates";
import { IntlScope } from "@/i18n/intl-scope";

export default async function AdminReportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/reports");
  const t = await getTranslations("reports");

  // First day of the current month → today, both in the library timezone.
  const today = calendarDateIn(env.libraryTimezone);
  const defaultRange = { from: `${today.slice(0, 8)}01`, to: today };

  return (
    <IntlScope files={["reports"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <ReportsView defaultRange={defaultRange} />
      </>
    </IntlScope>
  );
}
