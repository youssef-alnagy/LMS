import { z } from "zod";
import { Language, UserStatus, enumValues } from "@/enums";
import { emailField, passwordField, paginationQuery, phoneField, requiredText } from "@/lib/validation/fields";

const REQUIRED = "validation.required";

/** Staff-created member: ACTIVE immediately (verified at the desk), initial password typed by staff (D-04). */
export const createMemberSchema = z.object({
  fullName: requiredText(150, 2),
  email: emailField(),
  phone: phoneField(),
  preferredLanguage: z.enum(enumValues(Language), { error: REQUIRED }),
  password: passwordField(),
});
export type CreateMemberInput = z.input<typeof createMemberSchema>;
export type CreateMemberBody = z.output<typeof createMemberSchema>;

export const updateMemberSchema = z
  .object({
    fullName: requiredText(150, 2),
    email: emailField(),
    // Omitted = unchanged; "" / null clears (same convention as PATCH /api/me/profile).
    phone: z.union([z.undefined(), phoneField()]).optional(),
    preferredLanguage: z.enum(enumValues(Language), { error: REQUIRED }),
  })
  .partial()
  .strict();
export type UpdateMemberInput = z.input<typeof updateMemberSchema>;
export type UpdateMemberBody = z.output<typeof updateMemberSchema>;

export const memberStatusSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.SUSPENDED, UserStatus.DEACTIVATED], { error: REQUIRED }),
});
export type MemberStatusBody = z.output<typeof memberStatusSchema>;

export const listMembersQuery = paginationQuery.extend({
  status: z.enum(enumValues(UserStatus)).optional(),
  sortBy: z.enum(["fullName", "createdAt", "id"]).optional(),
});
export type ListMembersQuery = z.input<typeof listMembersQuery>;
export type ListMembersParams = z.output<typeof listMembersQuery>;

/** q = member ID (digits) or email. */
export const memberLookupQuery = z.object({
  q: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(254),
});
export type MemberLookupQuery = z.input<typeof memberLookupQuery>;
