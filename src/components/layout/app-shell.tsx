"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Brand } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { navFor } from "./nav-config";
import { NavList } from "./nav-list";
import type { ShellUser } from "./shell-user";
import { UserMenu } from "./user-menu";

export interface AppShellProps {
  user: ShellUser;
  /** Top-bar slot for the notification bell (members only; staff receive no notifications). */
  notificationSlot?: ReactNode;
  children: ReactNode;
}

/**
 * Layout of every signed-in page: sidebar on large screens (start side, flips in RTL), a top bar
 * with language switch, notification slot and user menu, and the nav in a start-side sheet on
 * small screens.
 */
export function AppShell({ user, notificationSlot, children }: AppShellProps) {
  const t = useTranslations("shell");
  const [menuOpen, setMenuOpen] = useState(false);
  const sections = navFor(user.role);

  return (
    <div className="min-h-dvh bg-background print:bg-transparent">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground print:hidden"
      >
        {t("skipToContent")}
      </a>

      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-border bg-surface lg:flex print:hidden">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
          <Brand />
        </div>
        <nav aria-label={t("mainNavigation")} className="flex-1 overflow-y-auto p-3">
          <NavList sections={sections} />
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col lg:ps-64 print:min-h-0 print:ps-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-border bg-surface px-4 print:hidden">
          <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
                <Menu className="size-5" aria-hidden />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-foreground/40 lg:hidden" />
              <DialogPrimitive.Content
                aria-describedby={undefined}
                className="fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-dialog lg:hidden"
              >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-border ps-4 pe-2">
                  <DialogPrimitive.Title className="sr-only">{t("mainNavigation")}</DialogPrimitive.Title>
                  <Brand />
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="icon" aria-label={t("closeMenu")}>
                      <X className="size-5" aria-hidden />
                    </Button>
                  </DialogPrimitive.Close>
                </div>
                <nav aria-label={t("mainNavigation")} className="flex-1 overflow-y-auto p-3">
                  <NavList sections={sections} onNavigate={() => setMenuOpen(false)} />
                </nav>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>

          <Brand className="lg:hidden" />

          <div className="ms-auto flex items-center gap-1">
            {notificationSlot}
            <LanguageSwitcher persist />
            <UserMenu user={user} />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
