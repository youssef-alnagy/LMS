import { BookOpen } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Card } from "@/components/ui/card";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("app");

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <Card className="flex max-w-lg flex-col items-center gap-4 p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <BookOpen className="size-7" aria-hidden />
        </span>
        <h1 className="text-2xl font-semibold text-foreground">{t("name")}</h1>
        <p className="text-muted-foreground">{t("tagline")}</p>
      </Card>
    </main>
  );
}
