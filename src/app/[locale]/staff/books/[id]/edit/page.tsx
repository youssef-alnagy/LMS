import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { EditBookView } from "@/features/books/components/edit-book-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function EditBookPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, `/staff/books/${id}/edit`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const t = await getTranslations("books");

  return (
    <IntlScope files={["books"]}>
      <>
        <PageHeader title={t("editTitle")} description={t("editDescription")} />
        <EditBookView id={Number(id)} />
      </>
    </IntlScope>
  );
}
