import { setRequestLocale } from "next-intl/server";
import { UserRole } from "@/enums";
import { redirect } from "@/i18n/navigation";
import { requirePageUser } from "@/lib/auth/page-guard";

/** /admin opens the dashboard: admins get the desk view plus the library and staff-account summary. */
export default async function AdminIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin");
  redirect({ href: "/staff", locale });
}
