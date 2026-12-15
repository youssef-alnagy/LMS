import "server-only";
import type { EntityManager } from "typeorm";
import type { NotificationType } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import type { AppLocale } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { NotFoundError } from "@/lib/http/errors";
import { serverTranslator } from "@/lib/http/translator";
import type { PaginatedResponse } from "@/types/api";
import type { MyNotificationsParams } from "../notifications.schemas";
import type { NotificationDto } from "../notifications.types";
import { Notification } from "./notification.entity";

/** Values interpolated into `notifications.templates.<TYPE>`; dates and money are formatted per locale. */
export interface NotificationParams {
  title: string;
  /** Calendar date `YYYY-MM-DD` (library timezone). */
  dueDate?: string;
  /** Instant (hold expiry). */
  expiresAt?: Date;
  /** Money string, e.g. "12.00". */
  amount?: string;
  days?: number;
}

export interface NotifyInput {
  userId: number;
  type: NotificationType;
  params: NotificationParams;
  /** In-app path without locale, e.g. `/my/loans`. */
  link: string | null;
}

const FORMAT_LOCALES: Record<AppLocale, string> = { ar: "ar-EG-u-nu-latn", en: "en-GB" };

function formatCalendarDate(date: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(FORMAT_LOCALES[locale], { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

function formatInstant(instant: Date, locale: AppLocale): string {
  return new Intl.DateTimeFormat(FORMAT_LOCALES[locale], {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: env.libraryTimezone,
  }).format(instant);
}

export function renderNotificationMessage(type: NotificationType, params: NotificationParams, locale: AppLocale): string {
  const t = serverTranslator(locale);
  const values: Record<string, string | number> = { title: params.title };
  if (params.dueDate !== undefined) values.dueDate = formatCalendarDate(params.dueDate, locale);
  if (params.expiresAt !== undefined) values.expiresAt = formatInstant(params.expiresAt, locale);
  if (params.amount !== undefined) values.amount = params.amount;
  if (params.days !== undefined) values.days = params.days;
  return t(`notifications.templates.${type}`, values);
}

/**
 * FR-36, D-17. Saves the in-app notification inside the caller's transaction, so it exists if and only
 * if the business change commits. The text is rendered once, in the recipient's preferred language.
 * Notifications are in-app only: nothing is e-mailed.
 */
export async function notify(manager: EntityManager, input: NotifyInput): Promise<Notification> {
  const user = await manager.getRepository(User).findOne({
    where: { id: input.userId },
    select: { id: true, preferredLanguage: true },
  });
  if (!user) throw new Error(`Cannot notify unknown user ${input.userId}`);

  const message = renderNotificationMessage(input.type, input.params, user.preferredLanguage);
  const repository = manager.getRepository(Notification);
  return repository.save(
    repository.create({ userId: user.id, type: input.type, message, link: input.link, isRead: false }),
  );
}

function toNotificationDto(row: Notification): NotificationDto {
  return {
    id: row.id,
    type: row.type,
    message: row.message,
    link: row.link,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}

/** The signed-in user's inbox (FR-36, API_DESIGN §10). Every method is scoped to `userId`. */
export const notificationsService = {
  /** Newest first; `unreadOnly` hides read rows. */
  async list(userId: number, params: MyNotificationsParams): Promise<PaginatedResponse<NotificationDto>> {
    const repository = (await getDataSource()).getRepository(Notification);
    const [rows, total] = await repository.findAndCount({
      where: params.unreadOnly ? { userId, isRead: false } : { userId },
      order: { createdAt: "DESC", id: "DESC" },
      skip: (params.page - 1) * params.limit,
      take: params.limit,
    });
    return toPage(rows.map(toNotificationDto), total, params.page, params.limit);
  },

  async unreadCount(userId: number): Promise<number> {
    return (await getDataSource()).getRepository(Notification).countBy({ userId, isRead: false });
  },

  /** Owner only (another user's or a missing id is 404); idempotent. */
  async markRead(userId: number, id: number): Promise<void> {
    const repository = (await getDataSource()).getRepository(Notification);
    if (!(await repository.existsBy({ id, userId }))) throw new NotFoundError("NOTIFICATION_NOT_FOUND");
    await repository.update({ id, userId, isRead: false }, { isRead: true });
  },

  async markAllRead(userId: number): Promise<void> {
    await (await getDataSource()).getRepository(Notification).update({ userId, isRead: false }, { isRead: true });
  },
};
