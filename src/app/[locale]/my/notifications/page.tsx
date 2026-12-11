import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { NotificationsView } from "@/features/notifications/components/notifications-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MyNotificationsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my/notifications");
  const t = await getTranslations("notificationsUi");

  return (
    <IntlScope files={["notifications"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <NotificationsView />
      </>
    </IntlScope>
  );
}
