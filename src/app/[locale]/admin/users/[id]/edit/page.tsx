import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { EditStaffView } from "@/features/users/components/edit-staff-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function EditStaffAccountPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], `/admin/users/${id}/edit`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const t = await getTranslations("staffAccounts");

  return (
    <IntlScope files={["users"]}>
      <>
        <PageHeader title={t("editTitle")} description={t("editDescription")} />
        <EditStaffView id={Number(id)} />
      </>
    </IntlScope>
  );
}
