import { setRequestLocale } from "next-intl/server";
import { PlaceholderWelcome } from "@/features/auth/components/placeholder-welcome";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, undefined, "/profile");
  return <PlaceholderWelcome name={user.fullName} area="profile" />;
}
