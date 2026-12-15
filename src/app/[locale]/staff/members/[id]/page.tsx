import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { STAFF_ROLES } from "@/enums";
import { MemberProfileView } from "@/features/members/components/member-profile-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, `/staff/members/${id}`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();

  return (
    <IntlScope files={["members", "auth", "loans", "circulation", "reservations", "fines"]}>
      <MemberProfileView id={Number(id)} />
    </IntlScope>
  );
}
