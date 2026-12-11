import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { AuthorForm } from "@/features/authors/components/author-form";
import { authorsApi } from "@/features/authors/client/authors.api";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function NewAuthorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/authors/new");
  const t = await getTranslations("authors");

  return (
    <IntlScope files={["authors"]}>
      <>
        <PageHeader title={t("newTitle")} description={t("newDescription")} />
        <AuthorForm endpoint={authorsApi.create} />
      </>
    </IntlScope>
  );
}
