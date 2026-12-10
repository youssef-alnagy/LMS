import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { BookForm } from "@/features/books/components/book-form";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function NewBookPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/books/new");
  const t = await getTranslations("books");

  return (
    <>
      <PageHeader title={t("newTitle")} description={t("newDescription")} />
      <BookForm />
    </>
  );
}
