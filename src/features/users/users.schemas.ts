import { z } from "zod";
import { Language, enumValues } from "@/enums";
import { phoneField } from "@/lib/validation/fields";

/** PATCH /api/me/profile — FR-20 allows only phone and preferred language. */
export const updateProfileSchema = z
  .object({
    // An omitted phone must stay `undefined` (leave unchanged); `phoneField()` alone would turn it
    // into `null` and silently clear the stored number. "" / null still clear it.
    phone: z.union([z.undefined(), phoneField()]).optional(),
    preferredLanguage: z.enum(enumValues(Language), { error: "validation.required" }).optional(),
  })
  .strict();
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
export type UpdateProfileBody = z.output<typeof updateProfileSchema>;
