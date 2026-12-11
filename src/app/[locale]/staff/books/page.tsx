import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { STAFF_ROLES } from "@/enums";
import { StaffBooksTable } from "@/features/books/components/staff-books-table";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function StaffBooksPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, "/staff/books");
  const [tn, t] = await Promise.all([getTranslations("nav"), getTranslations("books")]);

  return (
    <IntlScope files={["books"]}>
      <>
        <PageHeader title={tn("books")} description={t("listDescription")} />
        <Suspense>
          <StaffBooksTable />
        </Suspense>
      </>
    </IntlScope>
  );
}
