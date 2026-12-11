"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { BellOff, CheckCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DateTimeText } from "@/components/shared/date-text";
import { FilterBar } from "@/components/table/filter-bar";
import { Pagination } from "@/components/table/pagination";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useApiQuery } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { notificationsApi } from "../client/notifications.api";
import { useNotificationActions } from "../hooks/use-notification-actions";
import type { NotificationDto } from "../notifications.types";
import { NotificationIcon } from "./notification-icon";
import { RelativeTime } from "./relative-time";

const PAGE_SIZES = [10, 20, 50];

function NotificationRow({ notification, onOpen }: { notification: NotificationDto; onOpen: () => void }) {
  const t = useTranslations("notificationsUi");
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "hover:bg-surface-muted focus-visible:ring-ring flex w-full items-start gap-3 border-s-4 p-4 text-start transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
          notification.isRead ? "border-transparent" : "border-primary bg-primary-soft/40",
        )}
      >
        <NotificationIcon type={notification.type} />
        <span className="min-w-0 flex-1 space-y-1">
          <span
            className={cn("block text-sm", notification.isRead ? "text-muted-foreground" : "text-foreground font-semibold")}
          >
            {notification.isRead ? null : <span className="sr-only">{t("unread")}: </span>}
            <span dir="auto" className="block">
              {notification.message}
            </span>
          </span>
          <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
            <RelativeTime value={notification.createdAt} />
            <span aria-hidden="true">·</span>
            <DateTimeText value={notification.createdAt} />
          </span>
        </span>
      </button>
    </li>
  );
}

/** The member's notifications (FR-36): newest first, unread highlighted; clicking one marks it read and opens its link. */
export function NotificationsView() {
  const t = useTranslations("notificationsUi");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const { open, markAllRead, pending } = useNotificationActions();

  const result = useApiQuery(
    notificationsApi.mine,
    { query: { page, limit, unreadOnly: unreadOnly || undefined } },
    { placeholderData: keepPreviousData },
  );
  const unreadCount = useApiQuery(notificationsApi.unreadCount);
  const items = result.data?.data ?? [];

  return (
    <div className="space-y-4">
      <FilterBar
        searchable={false}
        filters={[{ key: "unreadOnly", label: t("unreadOnly"), type: "toggle" }]}
        values={{ unreadOnly: unreadOnly ? "true" : "" }}
        onFilterChange={(_key, value) => {
          setUnreadOnly(value === "true");
          setPage(1);
        }}
        onClear={() => {
          setUnreadOnly(false);
          setPage(1);
        }}
        toolbar={
          <Button
            variant="outline"
            disabled={pending || unreadCount.data?.count === 0}
            leftIcon={<CheckCheck className="size-4" aria-hidden />}
            onClick={() => void markAllRead()}
          >
            {t("markAllRead")}
          </Button>
        }
      />

      <div className="border-border bg-surface shadow-card overflow-hidden rounded-lg border">
        {result.isPending ? (
          <div className="space-y-3 p-4" aria-busy="true">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : result.isError ? (
          <ErrorState
            title={t("loadError")}
            onRetry={() => {
              void result.refetch();
            }}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<BellOff />}
            title={unreadOnly ? t("emptyUnreadTitle") : t("emptyTitle")}
            description={unreadOnly ? t("emptyUnreadDescription") : t("emptyDescription")}
          />
        ) : (
          <ul aria-label={t("listLabel")} className="divide-border divide-y">
            {items.map((notification) => (
              <NotificationRow
                key={notification.id}
                notification={notification}
                onOpen={() => void open(notification)}
              />
            ))}
          </ul>
        )}
      </div>

      {result.data ? (
        <Pagination
          page={page}
          totalPages={result.data.totalPages}
          total={result.data.total}
          onPageChange={setPage}
          pageSize={limit}
          pageSizeOptions={PAGE_SIZES}
          onPageSizeChange={(size) => {
            setLimit(size);
            setPage(1);
          }}
        />
      ) : null}
    </div>
  );
}
