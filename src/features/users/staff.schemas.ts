import { z } from "zod";
import { Language, UserRole, UserStatus, enumValues } from "@/enums";
import { emailField, passwordField, paginationQuery, phoneField, requiredText } from "@/lib/validation/fields";

const REQUIRED = "validation.required";
const STAFF_ROLE_VALUES = [UserRole.LIBRARIAN, UserRole.ADMIN] as const;

/** POST /api/users (Admin): staff account, ACTIVE immediately (D-04). */
export const createStaffSchema = z.object({
  fullName: requiredText(150, 2),
  email: emailField(),
  phone: phoneField(),
  preferredLanguage: z.enum(enumValues(Language), { error: REQUIRED }),
  password: passwordField(),
  role: z.enum(STAFF_ROLE_VALUES, { error: REQUIRED }),
});
export type CreateStaffInput = z.input<typeof createStaffSchema>;
export type CreateStaffBody = z.output<typeof createStaffSchema>;

/**
 * PATCH /api/users/:id (Admin): profile fields of a Librarian/Admin account. Role and status have
 * their own endpoints; the password is never edited here. Omitted = unchanged, phone "" / null clears.
 */
export const updateStaffSchema = z
  .object({
    fullName: requiredText(150, 2),
    email: emailField(),
    phone: z.union([z.undefined(), phoneField()]).optional(),
    preferredLanguage: z.enum(enumValues(Language), { error: REQUIRED }),
  })
  .partial()
  .strict();
export type UpdateStaffInput = z.input<typeof updateStaffSchema>;
export type UpdateStaffBody = z.output<typeof updateStaffSchema>;

/** PATCH /api/users/:id/role — any role, so an Admin can also promote a member (FR-38). */
export const changeRoleSchema = z.object({ role: z.enum(enumValues(UserRole), { error: REQUIRED }) });
export type ChangeRoleBody = z.output<typeof changeRoleSchema>;

/** PATCH /api/users/:id/status — activate / deactivate. */
export const staffStatusSchema = z.object({
  status: z.enum([UserStatus.ACTIVE, UserStatus.DEACTIVATED], { error: REQUIRED }),
});
export type StaffStatusBody = z.output<typeof staffStatusSchema>;

export const listUsersQuery = paginationQuery.extend({
  role: z.enum(enumValues(UserRole)).optional(),
  status: z.enum(enumValues(UserStatus)).optional(),
  sortBy: z.enum(["fullName", "createdAt", "role"]).optional(),
});
export type ListUsersQuery = z.input<typeof listUsersQuery>;
export type ListUsersParams = z.output<typeof listUsersQuery>;
