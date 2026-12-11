import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PublicHeader } from "@/components/layout/public-header";
import { CatalogueBrowser } from "@/features/books/components/catalogue-browser";
import { getCurrentUser } from "@/lib/auth/current-user";
import { IntlScope } from "@/i18n/intl-scope";

export default async function CataloguePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getCurrentUser();

  return (
    <IntlScope files={["books"]}>
      <div className="bg-background min-h-dvh">
        <PublicHeader user={user} />
        <main>
          <Suspense>
            <CatalogueBrowser />
          </Suspense>
        </main>
      </div>
    </IntlScope>
  );
}
