import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { UserRole } from "@/enums";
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
  await requirePageUser(locale, [UserRole.ADMIN], "/admin");
  return children;
}
