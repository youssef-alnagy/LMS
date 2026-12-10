import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function ProfileLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, undefined, "/profile");
  return children;
}
