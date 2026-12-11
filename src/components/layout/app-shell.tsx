"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { UserRole } from "@/enums";
import {
  CirculationDialogsProvider,
  useOptionalCirculationDialogs,
} from "@/features/loans/components/circulation/circulation-dialogs-provider";
import { Brand } from "./brand";
import { LanguageSwitcher } from "./language-switcher";
import { navFooterFor, navFor, type NavAction } from "./nav-config";
import { NavFooter, NavList } from "./nav-list";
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
 * small screens. Staff and admins get the circulation dialogs (Issue book / Return book).
 */
export function AppShell(props: AppShellProps) {
  const isStaff = props.user.role === UserRole.ADMIN || props.user.role === UserRole.LIBRARIAN;
  if (!isStaff) return <ShellFrame {...props} />;
  return (
    <CirculationDialogsProvider>
      <ShellFrame {...props} />
    </CirculationDialogsProvider>
  );
}

function ShellFrame({ user, notificationSlot, children }: AppShellProps) {
  const t = useTranslations("shell");
  const [menuOpen, setMenuOpen] = useState(false);
  const dialogs = useOptionalCirculationDialogs();
  const sections = navFor(user.role);
  const footer = navFooterFor(user.role);

  const onAction = dialogs
    ? (action: NavAction) => (action === "issue" ? dialogs.openIssue() : dialogs.openReturn())
    : undefined;

  return (
    <div className="bg-background min-h-dvh print:bg-transparent">
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-medium print:hidden"
      >
        {t("skipToContent")}
      </a>

      <aside className="border-border bg-surface fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e lg:flex print:hidden">
        <div className="border-border flex h-16 shrink-0 items-center border-b px-4">
          <Brand />
        </div>
        <nav aria-label={t("mainNavigation")} className="min-h-0 flex-1 overflow-y-auto p-3">
          <NavList sections={sections} onAction={onAction} />
        </nav>
        <NavFooter items={footer} />
      </aside>

      <div className="flex min-h-dvh flex-col lg:ps-64 print:min-h-0 print:ps-0">
        <header className="border-border bg-surface sticky top-0 z-20 flex h-16 items-center gap-2 border-b px-4 print:hidden">
          <DialogPrimitive.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <DialogPrimitive.Trigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
                <Menu className="size-5" aria-hidden />
              </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="bg-foreground/40 fixed inset-0 z-50 lg:hidden" />
              <DialogPrimitive.Content
                aria-describedby={undefined}
                className="bg-surface shadow-dialog fixed inset-y-0 start-0 z-50 flex w-72 max-w-[85vw] flex-col lg:hidden"
              >
                <div className="border-border flex h-16 shrink-0 items-center justify-between border-b ps-4 pe-2">
                  <DialogPrimitive.Title className="sr-only">
                    {t("mainNavigation")}
                  </DialogPrimitive.Title>
                  <Brand />
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost" size="icon" aria-label={t("closeMenu")}>
                      <X className="size-5" aria-hidden />
                    </Button>
                  </DialogPrimitive.Close>
                </div>
                <nav
                  aria-label={t("mainNavigation")}
                  className="min-h-0 flex-1 overflow-y-auto p-3"
                >
                  <NavList
                    sections={sections}
                    onNavigate={() => setMenuOpen(false)}
                    onAction={
                      onAction
                        ? (action) => {
                            setMenuOpen(false);
                            onAction(action);
                          }
                        : undefined
                    }
                  />
                </nav>
                <NavFooter items={footer} onNavigate={() => setMenuOpen(false)} />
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

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
