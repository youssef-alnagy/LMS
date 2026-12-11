import { setRequestLocale } from "next-intl/server";
import { STAFF_ROLES } from "@/enums";
import { redirect } from "@/i18n/navigation";
import { requirePageUser } from "@/lib/auth/page-guard";

/** Old deep link: the issue desk is now a dialog opened from the staff dashboard. */
export default async function IssuePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/issue");
  redirect({ href: "/staff?action=issue", locale });
}
