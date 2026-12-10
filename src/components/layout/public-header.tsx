import { useTranslations } from "next-intl";
import { UserRole } from "@/enums";
import { Button } from "@/components/ui/button";
import { homePathFor } from "@/features/auth/auth.paths";
import { Link } from "@/i18n/navigation";
import { Brand } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import type { ShellUser } from "./shell-user";
import { UserMenu } from "./user-menu";

/** Header for public pages (catalogue). Shows sign-in/register for visitors, the user menu otherwise. */
export function PublicHeader({ user }: { user: ShellUser | null }) {
  const t = useTranslations("shell");
  const tn = useTranslations("nav");

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Brand />
        <div className="ms-auto flex items-center gap-1 sm:gap-2">
          <LanguageSwitcher persist={Boolean(user)} />
          {user ? (
            <>
              <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
                <Link href={homePathFor(user.role)}>
                  {tn(user.role === UserRole.MEMBER ? "myDashboard" : "staffDashboard")}
                </Link>
              </Button>
              <UserMenu user={user} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">{t("signIn")}</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">{t("register")}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
