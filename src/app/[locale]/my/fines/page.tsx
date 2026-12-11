import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { MyFinesView } from "@/features/fines/components/my-fines-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MyFinesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my/fines");
  const t = await getTranslations("fines.my");

  return (
    <IntlScope files={["fines"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <MyFinesView />
        </Suspense>
      </>
    </IntlScope>
  );
}
