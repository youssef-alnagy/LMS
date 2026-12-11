import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { MemberForm } from "@/features/members/components/member-form";
import { membersApi } from "@/features/members/client/members.api";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function NewMemberPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/members/new");
  const t = await getTranslations("members");

  return (
    <IntlScope files={["members"]}>
      <>
        <PageHeader title={t("newTitle")} description={t("newDescription")} />
        <MemberForm endpoint={membersApi.create} />
      </>
    </IntlScope>
  );
}
