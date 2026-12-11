import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { RunMaintenanceCard } from "@/features/maintenance/components/run-maintenance-card";
import { PoliciesForm } from "@/features/policies/components/policies-form";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminPoliciesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/policies");
  const t = await getTranslations("policies");

  return (
    <div className="space-y-6">
      <PageHeader title={t("pageTitle")} description={t("pageDescription")} className="pb-0" />
      <PoliciesForm />
      <RunMaintenanceCard />
    </div>
  );
}
