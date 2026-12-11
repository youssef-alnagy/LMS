import { z } from "zod";
import { notificationsService } from "@/features/notifications/server/notifications.service";
import { apiHandler, noContent } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

export const POST = apiHandler({ params: z.object({ id: idField() }) }, async ({ params: { id }, user }) => {
  await notificationsService.markRead(user.id, id);
  return noContent();
});
