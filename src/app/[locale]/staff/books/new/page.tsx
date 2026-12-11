import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { booksApi } from "@/features/books/client/books.api";
import { BookForm } from "@/features/books/components/book-form";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function NewBookPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/books/new");
  const t = await getTranslations("books");

  return (
    <IntlScope files={["books"]}>
      <>
        <PageHeader title={t("newTitle")} description={t("newDescription")} />
        <BookForm endpoint={booksApi.create} />
      </>
    </IntlScope>
  );
}
