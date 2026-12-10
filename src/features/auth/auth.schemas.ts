import { z } from "zod";
import { Language, enumValues } from "@/enums";
import { emailField, passwordField, phoneField, requiredText } from "@/lib/validation/fields";

const REQUIRED = "validation.required";
/** Login checks only presence: the password policy must not leak through validation. */
const anyPassword = () => z.string({ error: REQUIRED }).min(1, REQUIRED).max(200);

export const loginSchema = z.object({ email: emailField(), password: anyPassword() });
export type LoginBody = z.output<typeof loginSchema>;

export const registerSchema = z.object({
  fullName: requiredText(150, 2),
  email: emailField(),
  password: passwordField(),
  phone: phoneField(),
  preferredLanguage: z.enum(enumValues(Language), { error: REQUIRED }),
});
export type RegisterBody = z.output<typeof registerSchema>;

/** Client form: adds a confirmation field (not sent to the API). */
export const registerFormSchema = registerSchema
  .extend({ confirmPassword: z.string({ error: REQUIRED }).min(1, REQUIRED) })
  .refine((v) => v.password === v.confirmPassword, {
    message: "validation.passwordMismatch",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z.object({
  currentPassword: anyPassword(),
  newPassword: passwordField(),
});
export type ChangePasswordBody = z.output<typeof changePasswordSchema>;

export const changePasswordFormSchema = changePasswordSchema
  .extend({ confirmPassword: z.string({ error: REQUIRED }).min(1, REQUIRED) })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "validation.passwordMismatch",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email: emailField() });
export type ForgotPasswordBody = z.output<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string({ error: REQUIRED }).trim().min(1, REQUIRED).max(200),
  newPassword: passwordField(),
});
export type ResetPasswordBody = z.output<typeof resetPasswordSchema>;

export const resetPasswordFormSchema = resetPasswordSchema
  .extend({ confirmPassword: z.string({ error: REQUIRED }).min(1, REQUIRED) })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: "validation.passwordMismatch",
    path: ["confirmPassword"],
  });
