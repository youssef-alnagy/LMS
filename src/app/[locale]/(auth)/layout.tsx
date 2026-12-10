import { BookOpen } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { AuthLanguageSwitch } from "@/features/auth/components/auth-language-switch";
import { Link } from "@/i18n/navigation";

export default async function AuthLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app");
  const tl = await getTranslations("auth.layout");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-4 py-10">
      <div className="flex w-full max-w-md items-center justify-between">
        <Link
          href="/"
          aria-label={tl("home")}
          className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <BookOpen className="size-5" aria-hidden />
          </span>
          <span className="text-base font-semibold text-foreground">{t("name")}</span>
        </Link>
        <Suspense fallback={null}>
          <AuthLanguageSwitch />
        </Suspense>
      </div>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
