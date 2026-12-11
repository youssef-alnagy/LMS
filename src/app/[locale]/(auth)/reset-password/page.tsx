import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/features/auth/components/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";
import { IntlScope } from "@/i18n/intl-scope";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "auth.reset" });
  return { title: t("title") };
}

export default async function ResetPasswordPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("auth.reset");
  const value = (Array.isArray(token) ? token[0] : token)?.trim() || undefined;
  return (
    <IntlScope files={["auth"]}>
      <AuthCard title={t("title")} description={value ? t("subtitle") : undefined}>
        <ResetPasswordForm token={value} />
      </AuthCard>
    </IntlScope>
  );
}
