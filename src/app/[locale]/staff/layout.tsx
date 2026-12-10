import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { STAFF_ROLES } from "@/enums";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function StaffLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff");
  return children;
}
