import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { UserRole } from "@/enums";
import { UserDetailsView } from "@/features/users/components/user-details-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function AdminUserDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, [UserRole.ADMIN], `/admin/users/${id}`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();

  return (
    <IntlScope
      files={[
        "users",
        "auth",
        "audit-log",
        "policies",
        "members",
        "loans",
        "circulation",
        "reservations",
        "fines",
      ]}
    >
      <Suspense>
        <UserDetailsView id={Number(id)} currentUserId={user.id} />
      </Suspense>
    </IntlScope>
  );
}
