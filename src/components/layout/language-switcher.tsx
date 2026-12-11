"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { usersApi } from "@/features/users/client/users.api";
import { usePathname, useRouter } from "@/i18n/navigation";
import { requester } from "@/lib/api-client";

/**
 * Switches ar ↔ en keeping the current path and query string. When `persist` is set (a signed-in
 * user) the choice is also saved as `preferredLanguage` before navigating; a failed save never
 * blocks the switch.
 */
export function LanguageSwitcher({ persist = false }: { persist?: boolean }) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const target = locale === "ar" ? "en" : "ar";

  async function switchLanguage() {
    setPending(true);
    if (persist) {
      try {
        await requester(usersApi.updateMyProfile, { body: { preferredLanguage: target } });
      } catch {
        // Non-critical: the URL locale still changes for this visit.
      }
    }
    // Read the query at click time so the component needs no Suspense boundary.
    const query = Object.fromEntries(new URLSearchParams(window.location.search));
    router.replace({ pathname, query }, { locale: target });
    setPending(false);
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={switchLanguage}
      disabled={pending}
      aria-label={t("switchLanguage")}
      leftIcon={<Languages className="size-4 max-sm:hidden" aria-hidden />}
    >
      <span lang={target}>{t(`languageName.${target}`)}</span>
    </Button>
  );
}
