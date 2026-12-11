import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHeader } from "@/components/ui/page-header";
import { ChangePasswordForm } from "@/features/users/components/change-password-form";
import { ProfileDetails } from "@/features/users/components/profile-details";
import { ProfilePreferencesForm } from "@/features/users/components/profile-preferences-form";
import { usersService } from "@/features/users/server/users.service";
import { requirePageUser } from "@/lib/auth/page-guard";
import { IntlScope } from "@/i18n/intl-scope";

export default async function ProfilePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await requirePageUser(locale, undefined, "/profile");
  const [profile, t] = await Promise.all([
    usersService.getProfile(user.id),
    getTranslations("profile"),
  ]);

  return (
    <IntlScope files={["profile"]}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader title={t("title")} description={t("description")} />
        <ProfileDetails profile={profile} />
        <ProfilePreferencesForm profile={profile} />
        <ChangePasswordForm />
      </div>
    </IntlScope>
  );
}
