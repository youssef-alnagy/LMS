import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { EditAuthorView } from "@/features/authors/components/edit-author-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function EditAuthorPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, `/staff/authors/${id}/edit`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const t = await getTranslations("authors");

  return (
    <IntlScope files={["authors"]}>
      <>
        <PageHeader title={t("editTitle")} description={t("editDescription")} />
        <EditAuthorView id={Number(id)} />
      </>
    </IntlScope>
  );
}
