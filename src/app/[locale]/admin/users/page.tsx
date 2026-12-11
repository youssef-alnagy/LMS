import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { UsersManager } from "@/features/users/components/users-manager";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function AdminUsersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, [UserRole.ADMIN], "/admin/users");
  const [tn, t] = await Promise.all([getTranslations("nav"), getTranslations("staffAccounts")]);

  return (
    <IntlScope files={["users"]}>
      <>
        <PageHeader title={tn("users")} description={t("listDescription")} />
        <Suspense>
          <UsersManager currentUserId={user.id} />
        </Suspense>
      </>
    </IntlScope>
  );
}
