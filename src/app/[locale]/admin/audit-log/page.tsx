import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { UserRole } from "@/enums";
import { AuditLogTable } from "@/features/audit-log/components/audit-log-table";
import { requirePageUser } from "@/lib/auth/page-guard";

export default async function AdminAuditLogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requirePageUser(locale, [UserRole.ADMIN], "/admin/audit-log");
  const t = await getTranslations("auditLog");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense>
        <AuditLogTable />
      </Suspense>
    </>
  );
}
