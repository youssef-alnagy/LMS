import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { CategoriesManager } from "@/features/categories/components/categories-manager";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminCategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/categories");
  const [tn, t] = await Promise.all([getTranslations("nav"), getTranslations("categories")]);

  return (
    <>
      <PageHeader title={tn("categories")} description={t("listDescription")} />
      <Suspense>
        <CategoriesManager />
      </Suspense>
    </>
  );
}
