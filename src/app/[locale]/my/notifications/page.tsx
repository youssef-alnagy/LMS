import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { NotificationsView } from "@/features/notifications/components/notifications-view";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function MyNotificationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my/notifications");
  const t = await getTranslations("notificationsUi");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <NotificationsView />
    </>
  );
}
