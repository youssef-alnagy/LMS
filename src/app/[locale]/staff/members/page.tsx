import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffMembersTable } from "@/features/members/components/staff-members-table";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffMembersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/members");
  const [tn, t] = await Promise.all([getTranslations("nav"), getTranslations("members")]);

  return (
    <IntlScope files={["members"]}>
      <>
        <PageHeader title={tn("members")} description={t("listDescription")} />
        <Suspense>
          <StaffMembersTable />
        </Suspense>
      </>
    </IntlScope>
  );
}
