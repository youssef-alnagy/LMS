import { z } from "zod";
import { paginationQuery } from "@/lib/validation/fields";

export const myNotificationsQuery = paginationQuery.extend({
  unreadOnly: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .optional()
    .transform((value) => value === true || value === "true"),
});
export type MyNotificationsQuery = z.input<typeof myNotificationsQuery>;
export type MyNotificationsParams = z.output<typeof myNotificationsQuery>;
