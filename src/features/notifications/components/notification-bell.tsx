"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { useApiQuery } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { notificationsApi } from "../client/notifications.api";
import { useNotificationActions } from "../hooks/use-notification-actions";
import { NotificationIcon } from "./notification-icon";
import { RelativeTime } from "./relative-time";

/** The unread count is polled this often (and on window focus). The endpoint is passive: it never extends the session. */
export const UNREAD_POLL_MS = 60_000;
const LATEST_LIMIT = 5;
const BADGE_MAX = 99;

/**
 * Top-bar notification bell (FR-36): unread badge, the latest five notifications in a dropdown,
 * "Mark all as read" and a link to the full list. Members only: staff receive no notifications.
 */
export function NotificationBell() {
  const t = useTranslations("notificationsUi");
  const [open, setOpen] = useState(false);
  const { open: openNotification, markAllRead } = useNotificationActions();

  const unread = useApiQuery(
    notificationsApi.unreadCount,
    {},
    { refetchInterval: UNREAD_POLL_MS, refetchOnWindowFocus: true },
  );
  const latest = useApiQuery(
    notificationsApi.mine,
    { query: { limit: LATEST_LIMIT } },
    { enabled: open, refetchOnMount: "always" },
  );

  const count = unread.data?.count ?? 0;
  const items = latest.data?.data ?? [];

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={count > 0 ? t("bell.labelWithCount", { count }) : t("bell.label")}
        >
          <Bell className="size-5" aria-hidden />
          {count > 0 ? (
            <span
              aria-hidden
              data-testid="unread-badge"
              className="bg-danger text-primary-foreground absolute end-1 top-1 flex min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-4 font-semibold tabular-nums"
            >
              {count > BADGE_MAX ? `${BADGE_MAX}+` : count}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="normal-case">{t("bell.heading")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {latest.isPending ? (
          <div className="space-y-2 p-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : latest.isError ? (
          <p className="text-muted-foreground px-2.5 py-4 text-center text-sm">{t("bell.loadError")}</p>
        ) : items.length === 0 ? (
          <p className="text-muted-foreground px-2.5 py-6 text-center text-sm">{t("bell.empty")}</p>
        ) : (
          items.map((notification) => (
            <DropdownMenuItem
              key={notification.id}
              className="items-start gap-3 py-2.5"
              onSelect={() => void openNotification(notification)}
            >
              <NotificationIcon type={notification.type} />
              <span className="min-w-0 flex-1 space-y-0.5">
                <span
                  dir="auto"
                  className={cn(
                    "line-clamp-3 block text-sm",
                    notification.isRead ? "text-muted-foreground" : "text-foreground font-medium",
                  )}
                >
                  {notification.message}
                </span>
                <RelativeTime value={notification.createdAt} className="text-muted-foreground block text-xs" />
              </span>
              {notification.isRead ? null : (
                <span className="bg-primary mt-1.5 size-2 shrink-0 rounded-full" aria-label={t("unread")} />
              )}
            </DropdownMenuItem>
          ))
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={count === 0}
          onSelect={(event) => {
            event.preventDefault(); // stay open so the list visibly turns read
            void markAllRead({ silent: true });
          }}
        >
          <CheckCheck aria-hidden />
          {t("bell.markAllRead")}
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="text-primary justify-center font-medium">
          <Link href="/my/notifications">{t("bell.viewAll")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
