import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { STAFF_ROLES } from "@/enums";
import { AppShell } from "@/components/layout/app-shell";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, STAFF_ROLES, "/staff");
  return (
    <IntlScope files={["circulation", "loans"]}>
      <AppShell user={user}>{children}</AppShell>
    </IntlScope>
  );
}
