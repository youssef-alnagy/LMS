"use client";

import { ChevronDown, LogOut, UserCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLogout } from "@/features/auth/hooks/use-logout";
import { Link } from "@/i18n/navigation";
import type { ShellUser } from "./shell-user";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const ends = parts.length > 1 ? [parts.at(0), parts.at(-1)] : [parts.at(0)];
  return ends.map((part) => Array.from(part ?? "").at(0) ?? "").join("");
}

/** Account dropdown: name, role, profile link and sign out. */
export function UserMenu({ user }: { user: Pick<ShellUser, "fullName" | "email" | "role"> }) {
  const t = useTranslations();
  const logout = useLogout();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" aria-label={t("shell.userMenu")} className="gap-2 px-2">
          <span
            aria-hidden
            className="bg-primary-soft text-primary-soft-foreground flex size-8 items-center justify-center rounded-full text-xs font-semibold"
          >
            {initialsOf(user.fullName)}
          </span>
          <span className="hidden max-w-40 truncate sm:inline">{user.fullName}</span>
          <ChevronDown className="text-muted-foreground size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5 normal-case">
          <span className="text-foreground truncate text-sm font-semibold">{user.fullName}</span>
          <span className="truncate text-xs font-normal" dir="ltr">
            {user.email}
          </span>
          <span className="text-xs font-normal">{t(`roles.${user.role}`)}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserCircle aria-hidden />
            {t("nav.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          destructive
          disabled={logout.isPending}
          onSelect={() => logout.mutate({})}
        >
          <LogOut aria-hidden />
          {t("shell.signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
