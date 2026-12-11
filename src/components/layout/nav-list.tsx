"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  isNavAction,
  isNavItemActive,
  type NavAction,
  type NavItem,
  type NavSection,
} from "./nav-config";

interface NavHandlers {
  onNavigate?: () => void;
  /** Runs a dialog action (Issue book, Return book). Action items are hidden without a handler. */
  onAction?: (action: NavAction) => void;
}

const ITEM_CLASS =
  "flex w-full items-center gap-3 rounded-md px-3 py-2 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const IDLE_CLASS = "text-muted-foreground hover:bg-surface-muted hover:text-foreground";
const ACTIVE_CLASS = "bg-primary-soft text-primary-soft-foreground";

function NavEntry({ item, onNavigate, onAction }: { item: NavItem } & NavHandlers) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const Icon = item.icon;

  if (isNavAction(item)) {
    if (!onAction) return null;
    return (
      <li>
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => onAction(item.action)}
          className={cn(ITEM_CLASS, IDLE_CLASS)}
        >
          <Icon className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{t(item.labelKey)}</span>
        </button>
      </li>
    );
  }

  const active = isNavItemActive(item, pathname);
  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(ITEM_CLASS, active ? ACTIVE_CLASS : IDLE_CLASS)}
      >
        <Icon className="size-4 shrink-0" aria-hidden />
        <span className="truncate">{t(item.labelKey)}</span>
      </Link>
    </li>
  );
}

/** The role-based navigation: sections with a heading and links, active item highlighted. */
export function NavList({
  sections,
  onNavigate,
  onAction,
}: { sections: readonly NavSection[] } & NavHandlers) {
  const t = useTranslations("nav");

  return (
    <div className="flex flex-col gap-5">
      {sections.map((section) => (
        <div key={section.id} className="flex flex-col gap-1">
          <h2 className="text-subtle-foreground px-3 pb-1 text-xs font-semibold tracking-wide uppercase">
            {t(`sections.${section.labelKey}`)}
          </h2>
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => (
              <NavEntry
                key={isNavAction(item) ? `action:${item.action}` : item.href}
                item={item}
                onNavigate={onNavigate}
                onAction={onAction}
              />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Secondary and personal destinations, pinned to the bottom of the sidebar. */
export function NavFooter({
  items,
  onNavigate,
}: {
  items: readonly NavItem[];
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("footerNavigation")} className="border-border shrink-0 border-t p-3">
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => (
          <NavEntry
            key={isNavAction(item) ? `action:${item.action}` : item.href}
            item={item}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </nav>
  );
}
