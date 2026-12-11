import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { homePathFor, safeReturnPath } from "@/features/auth/auth.paths";
import { AuthCard } from "@/features/auth/components/auth-card";
import { LoginForm } from "@/features/auth/components/login-form";
import { redirect } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { IntlScope } from "@/i18n/intl-scope";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string | string[] }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.login" });
  return { title: t("title") };
}

export default async function LoginPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { next } = await searchParams;
  setRequestLocale(locale);

  const nextPath = safeReturnPath(Array.isArray(next) ? next[0] : next);
  const user = await getCurrentUser();
  if (user) redirect({ href: nextPath ?? homePathFor(user.role), locale });

  const t = await getTranslations("auth.login");
  return (
    <IntlScope files={["auth"]}>
      <AuthCard title={t("title")} description={t("subtitle")}>
        <LoginForm next={nextPath} />
      </AuthCard>
    </IntlScope>
  );
}
