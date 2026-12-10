/**
 * Explicit registry of every TypeORM entity (glob patterns do not survive bundling).
 * This is the only module allowed to import every feature's entity (ARCHITECTURE §2.2).
 */
import { PasswordResetToken } from "@/features/auth/server/password-reset-token.entity";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";

export const entities = [User, PolicySettings, PasswordResetToken];
