import { BookOpen } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicHeader } from "@/components/layout/public-header";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/current-user";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, user] = await Promise.all([getTranslations("app"), getCurrentUser()]);

  return (
    <div className="min-h-dvh bg-background">
      <PublicHeader user={user} />
      <main className="mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-16 sm:px-6 lg:px-8">
        <Card className="flex max-w-lg flex-col items-center gap-4 p-8 text-center">
          <span className="flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <BookOpen className="size-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold text-foreground">{t("name")}</h1>
          <p className="text-muted-foreground">{t("tagline")}</p>
        </Card>
      </main>
    </div>
  );
}
