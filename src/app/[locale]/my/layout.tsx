import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { UserRole } from "@/enums";
import { AppShell } from "@/components/layout/app-shell";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function MyLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, [UserRole.MEMBER], "/my");
  return <AppShell user={user} notificationSlot={<NotificationBell />}>{children}</AppShell>;
}
