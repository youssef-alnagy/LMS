import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { ReturnDesk } from "@/features/loans/components/return-desk";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function ReturnPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/return");
  const t = await getTranslations("circulation.return");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="max-w-3xl">
        <ReturnDesk />
      </div>
    </>
  );
}
