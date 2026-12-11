import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { usersApi } from "@/features/users/client/users.api";
import { StaffForm } from "@/features/users/components/staff-form";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function NewStaffAccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/users/new");
  const t = await getTranslations("staffAccounts");

  return (
    <IntlScope files={["users"]}>
      <>
        <PageHeader title={t("newTitle")} description={t("newDescription")} />
        <StaffForm endpoint={usersApi.create} />
      </>
    </IntlScope>
  );
}
