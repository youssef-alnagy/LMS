import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { STAFF_ROLES } from "@/enums";
import { AuthorDetailsView } from "@/features/authors/components/author-details-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function AuthorDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, STAFF_ROLES, `/staff/authors/${id}`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();

  // The books table reuses the book list strings (columns, languages, catalogue filters).
  return (
    <IntlScope files={["authors", "books"]}>
      <AuthorDetailsView id={Number(id)} />
    </IntlScope>
  );
}
