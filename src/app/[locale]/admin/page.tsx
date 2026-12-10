import { setRequestLocale } from "next-intl/server";
import { UserRole } from "@/enums";
import { PlaceholderWelcome } from "@/features/auth/components/placeholder-welcome";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, [UserRole.ADMIN], "/admin");
  return <PlaceholderWelcome name={user.fullName} area="admin" />;
}
