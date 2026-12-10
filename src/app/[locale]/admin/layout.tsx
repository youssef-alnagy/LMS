import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { UserRole } from "@/enums";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, [UserRole.ADMIN], "/admin");
  return <AppShell user={user}>{children}</AppShell>;
}
