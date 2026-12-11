import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { UserRole } from "@/enums";
import { CategoryDetailsView } from "@/features/categories/components/category-details-view";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function CategoryDetailsPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], `/admin/categories/${id}`);
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();

  return (
    <IntlScope files={["categories", "books"]}>
      <Suspense>
        <CategoryDetailsView id={Number(id)} />
      </Suspense>
    </IntlScope>
  );
}
