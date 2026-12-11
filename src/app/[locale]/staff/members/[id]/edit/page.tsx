import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { EditMemberView } from "@/features/members/components/edit-member-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function EditMemberPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, `/staff/members/${id}/edit`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const t = await getTranslations("members");

  return (
    <IntlScope files={["members"]}>
      <>
        <PageHeader title={t("editTitle")} description={t("editDescription")} />
        <EditMemberView id={Number(id)} />
      </>
    </IntlScope>
  );
}
