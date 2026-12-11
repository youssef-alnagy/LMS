import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { MyLoansView } from "@/features/loans/components/my-loans-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function MyLoansPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.MEMBER], "/my/loans");
  const t = await getTranslations("loans.my");

  return (
    <IntlScope files={["loans"]}>
      <>
        <PageHeader title={t("title")} description={t("description")} />
        <Suspense>
          <MyLoansView />
        </Suspense>
      </>
    </IntlScope>
  );
}
