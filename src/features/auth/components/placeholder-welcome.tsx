import { useTranslations } from "next-intl";
import { PageHeader } from "@/components/ui/page-header";
import { LogoutButton } from "./logout-button";

export type PlaceholderArea = "my" | "staff" | "admin" | "profile";

/** Phase 3 stand-in for the protected areas; replaced by the app shell and real pages in Phase 4+. */
export function PlaceholderWelcome({ name, area }: { name: string; area: PlaceholderArea }) {
  const t = useTranslations("placeholder");
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <PageHeader
        title={t("welcome", { name })}
        description={t("description", { area: t(`areas.${area}`) })}
        actions={<LogoutButton />}
      />
    </main>
  );
}
