import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { AuthorsManager } from "@/features/authors/components/authors-manager";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffAuthorsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/authors");
  const [tn, t] = await Promise.all([getTranslations("nav"), getTranslations("authors")]);

  return (
    <IntlScope files={["authors"]}>
      <>
        <PageHeader title={tn("authors")} description={t("listDescription")} />
        <Suspense>
          <AuthorsManager />
        </Suspense>
      </>
    </IntlScope>
  );
}
