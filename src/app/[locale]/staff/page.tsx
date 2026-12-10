import { setRequestLocale } from "next-intl/server";
import { STAFF_ROLES } from "@/enums";
import { PlaceholderWelcome } from "@/features/auth/components/placeholder-welcome";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function StaffPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, STAFF_ROLES, "/staff");
  return <PlaceholderWelcome name={user.fullName} area="staff" />;
}
