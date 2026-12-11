import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { UserRole } from "@/enums";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function ProfileLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, undefined, "/profile");
  // Only members receive notifications (every type targets a member), so staff get no bell.
  const bell = user.role === UserRole.MEMBER ? <NotificationBell /> : undefined;
  return (
    <IntlScope files={["circulation", "loans", "notifications"]}>
      <AppShell user={user} notificationSlot={bell}>
        {children}
      </AppShell>
    </IntlScope>
  );
}
