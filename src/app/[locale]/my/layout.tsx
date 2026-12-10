import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { UserRole } from "@/enums";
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
  await requirePageUser(locale, [UserRole.MEMBER], "/my");
  return children;
}
