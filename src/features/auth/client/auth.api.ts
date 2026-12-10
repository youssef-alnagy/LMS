import { endpoint } from "@/lib/api-client";
import type { UserProfile } from "@/features/users/users.types";
import type {
  ChangePasswordBody,
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
} from "../auth.schemas";
import type { RegisterResponse } from "../auth.types";

export const authApi = {
  login: endpoint<{ body: LoginBody; response: UserProfile }>("POST", "/auth/login"),
  logout: endpoint<{ response: void }>("POST", "/auth/logout"),
  register: endpoint<{ body: RegisterBody; response: RegisterResponse }>("POST", "/auth/register"),
  me: endpoint<{ response: UserProfile }>("GET", "/auth/me"),
  changePassword: endpoint<{ body: ChangePasswordBody; response: void }>("POST", "/auth/change-password"),
  forgotPassword: endpoint<{ body: ForgotPasswordBody; response: null }>("POST", "/auth/forgot-password"),
  resetPassword: endpoint<{ body: ResetPasswordBody; response: void }>("POST", "/auth/reset-password"),
};
