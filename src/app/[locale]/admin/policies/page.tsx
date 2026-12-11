import { setRequestLocale } from "next-intl/server";
import { UserRole } from "@/enums";
import { ComingSoon } from "@/components/layout/coming-soon";
import { RunMaintenanceCard } from "@/features/maintenance/components/run-maintenance-card";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminPoliciesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/policies");

  // The policies form arrives in Phase 9; the maintenance card is available now (Phase 8).
  return (
    <div className="space-y-6">
      <ComingSoon titleKey="policies" />
      <RunMaintenanceCard />
    </div>
  );
}
