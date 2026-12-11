import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PublicHeader } from "@/components/layout/public-header";
import { CatalogueBrowser } from "@/features/books/components/catalogue-browser";
import { getCurrentUser } from "@/lib/auth/current-user";
import { IntlScope } from "@/i18n/intl-scope";

export default async function CataloguePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, user] = await Promise.all([getTranslations("catalogue"), getCurrentUser()]);

  return (
    <IntlScope files={["books"]}>
      <div className="bg-background min-h-dvh">
        <PublicHeader user={user} />
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="space-y-1 pb-6">
            <h1 className="text-foreground text-2xl font-semibold tracking-tight">{t("title")}</h1>
            <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
          </div>
          <Suspense>
            <CatalogueBrowser />
          </Suspense>
        </main>
      </div>
    </IntlScope>
  );
}
