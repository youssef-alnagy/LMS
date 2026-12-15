import { endpoint } from "@/lib/api-client";
import type { UserProfile } from "@/features/users/users.types";
import type {
  ChangePasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
} from "../auth.schemas";
import type { RegisterResponse, ResetLinkResponse } from "../auth.types";

export const authApi = {
  login: endpoint<{ body: LoginBody; response: UserProfile }>("POST", "/auth/login"),
  logout: endpoint<{ response: void }>("POST", "/auth/logout"),
  register: endpoint<{ body: RegisterBody; response: RegisterResponse }>("POST", "/auth/register"),
  me: endpoint<{ response: UserProfile }>("GET", "/auth/me"),
  changePassword: endpoint<{ body: ChangePasswordBody; response: void }>("POST", "/auth/change-password"),
  /** Staff: one-time password reset link for an account (librarian: members only; admin: any). */
  createResetLink: endpoint<{ params: { id: number }; response: ResetLinkResponse }>(
    "POST",
    "/users/:id/password-reset-link",
  ),
  resetPassword: endpoint<{ body: ResetPasswordBody; response: void }>("POST", "/auth/reset-password"),
};
