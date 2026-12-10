import { setRequestLocale } from "next-intl/server";
import type { UserRole } from "@/enums";
import { requirePageUser } from "@/lib/auth/page-guard";
import { ComingSoon } from "@/components/layout/coming-soon";

/**
 * Builds a guarded "coming soon" page. Pages re-run the guard because layouts do not re-render on
 * client navigation. Later phases replace each page that uses this.
 */
export function placeholderPage(options: { titleKey: string; roles?: readonly UserRole[]; returnTo: string }) {
  return async function PlaceholderPage({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    setRequestLocale(locale);
    await requirePageUser(locale, options.roles, options.returnTo);
    return <ComingSoon titleKey={options.titleKey} />;
  };
}
