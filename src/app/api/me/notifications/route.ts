import { myNotificationsQuery } from "@/features/notifications/notifications.schemas";
import { notificationsService } from "@/features/notifications/server/notifications.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ query: myNotificationsQuery }, async ({ query, user }) =>
  notificationsService.list(user.id, query),
);
