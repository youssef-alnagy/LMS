import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { IsNull, MoreThan } from "typeorm";
import { Language, UserRole, UserStatus } from "@/enums";
import { toUserProfile } from "@/features/users/server/user.mapper";
import { usersService } from "@/features/users/server/users.service";
import type { UserProfile } from "@/features/users/users.types";
import { env } from "@/lib/config/env";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { repo } from "@/lib/database/database";
import { withTransaction } from "@/lib/database/transaction";
import { passwordResetEmail } from "@/lib/email/templates";
import { sendEmail } from "@/lib/email/mailer";
import { ConflictError, LockedError, UnauthorizedError, ForbiddenError, ValidationError } from "@/lib/http/errors";
import type {
  ChangePasswordBody,
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
} from "../auth.schemas";
import type { RegisterResponse } from "../auth.types";
import { addMinutes, blockedStatusCode, isLocked, registerFailure, RESET_TOKEN_TTL_MINUTES } from "./auth.rules";
import { PasswordResetToken } from "./password-reset-token.entity";

const PG_UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; driverError?: { code?: string } } | null;
  return e?.code === PG_UNIQUE_VIOLATION || e?.driverError?.code === PG_UNIQUE_VIOLATION;
}

/** SHA-256 hex of a reset token (only the hash is stored, D-08). */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Hash compared against when the email is unknown, so response time does not reveal accounts. */
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("lms-timing-equaliser"));

type LoginOutcome =
  | { kind: "ok"; user: UserProfile }
  | { kind: "invalid" }
  | { kind: "locked"; lockedUntil: Date }
  | { kind: "blocked"; code: string };

class AuthService {
  /**
   * UC-01 / FR-06 / D-31. The user row is locked (`FOR UPDATE`) for the whole attempt, so parallel
   * guesses against one account are serialised and cannot bypass the counter. Outcomes are returned
   * from the transaction and turned into errors afterwards, so the counter update is committed
   * even when the attempt fails.
   *
   * The 5th consecutive wrong password applies the lock and answers 423 (not 401): the user is
   * told immediately that the account is locked and until when.
   */
  async login(body: LoginBody): Promise<UserProfile> {
    const outcome = await withTransaction<LoginOutcome>(async ({ manager }) => {
      const now = new Date();
      const user = await usersService.findByEmail(body.email, { manager, withPassword: true, lock: true });
      if (!user) {
        await verifyPassword(body.password, await getDummyHash());
        return { kind: "invalid" };
      }
      if (isLocked(user.lockedUntil, now)) return { kind: "locked", lockedUntil: user.lockedUntil as Date };

      if (!(await verifyPassword(body.password, user.passwordHash))) {
        const failure = registerFailure(user.failedLoginAttempts, now);
        await usersService.setAuthState(
          user.id,
          { failedLoginAttempts: failure.failedLoginAttempts, lockedUntil: failure.lockedUntil },
          manager,
        );
        return failure.locked && failure.lockedUntil
          ? { kind: "locked", lockedUntil: failure.lockedUntil }
          : { kind: "invalid" };
      }

      const blocked = blockedStatusCode(user.status);
      if (blocked) return { kind: "blocked", code: blocked };

      if (user.failedLoginAttempts !== 0 || user.lockedUntil !== null) {
        await usersService.setAuthState(user.id, { failedLoginAttempts: 0, lockedUntil: null }, manager);
        user.failedLoginAttempts = 0;
        user.lockedUntil = null;
      }
      return { kind: "ok", user: toUserProfile(user) };
    });

    switch (outcome.kind) {
      case "ok":
        return outcome.user;
      case "locked":
        throw new LockedError("ACCOUNT_LOCKED", { lockedUntil: outcome.lockedUntil.toISOString() });
      case "blocked":
        throw new ForbiddenError(outcome.code);
      default:
        throw new UnauthorizedError("INVALID_CREDENTIALS");
    }
  }

  /** FR-02: self-registration creates a PENDING MEMBER; staff activate it. No auto-login. */
  async register(body: RegisterBody): Promise<RegisterResponse> {
    if (await usersService.findByEmail(body.email)) throw new ConflictError("EMAIL_TAKEN");
    const passwordHash = await hashPassword(body.password);
    try {
      await usersService.create({
        fullName: body.fullName,
        email: body.email,
        passwordHash,
        phone: body.phone ?? null,
        role: UserRole.MEMBER,
        status: UserStatus.PENDING,
        preferredLanguage: body.preferredLanguage,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError("EMAIL_TAKEN");
      throw error;
    }
    return { status: UserStatus.PENDING };
  }

  /** FR-04: a wrong current password is a validation error on `currentPassword`. */
  async changePassword(userId: number, body: ChangePasswordBody): Promise<void> {
    const user = await usersService.findByIdWithPassword(userId);
    if (!user || !(await verifyPassword(body.currentPassword, user.passwordHash))) {
      throw new ValidationError([{ field: "currentPassword", message: "errors.WRONG_CURRENT_PASSWORD" }]);
    }
    await usersService.setAuthState(userId, { passwordHash: await hashPassword(body.newPassword) });
  }

  /**
   * FR-04: always succeeds from the caller's point of view. Only an existing ACTIVE account gets a
   * token and an email (sent after commit, in the user's preferred language). Earlier unused
   * tokens of that user are invalidated.
   */
  async forgotPassword(body: ForgotPasswordBody): Promise<void> {
    await withTransaction(async ({ manager, afterCommit }) => {
      const user = await usersService.findByEmail(body.email, { manager });
      if (!user || user.status !== UserStatus.ACTIVE) return;

      const now = new Date();
      const tokens = await repo(PasswordResetToken, manager);
      await tokens.update({ userId: user.id, usedAt: IsNull() }, { usedAt: now });

      const rawToken = randomBytes(32).toString("base64url");
      await tokens.insert({
        userId: user.id,
        tokenHash: hashResetToken(rawToken),
        expiresAt: addMinutes(now, RESET_TOKEN_TTL_MINUTES),
      });

      const language = user.preferredLanguage ?? Language.AR;
      const url = `${env.appUrl}/${language}/reset-password?token=${rawToken}`;
      const email = passwordResetEmail(language, user.fullName, url);
      // Fire and forget: SMTP latency must not reveal whether the account exists. sendEmail never throws.
      afterCommit(() => {
        void sendEmail({ to: user.email, ...email });
      });
    });
  }

  /** FR-04 / D-31: single-use, unexpired token → new password; also clears the failure counter and lock. */
  async resetPassword(body: ResetPasswordBody): Promise<void> {
    const passwordHash = await hashPassword(body.newPassword);
    await withTransaction(async ({ manager }) => {
      const now = new Date();
      const tokens = await repo(PasswordResetToken, manager);
      const token = await tokens.findOne({
        where: { tokenHash: hashResetToken(body.token), usedAt: IsNull(), expiresAt: MoreThan(now) },
        lock: { mode: "pessimistic_write" },
      });
      if (!token) throw new ConflictError("RESET_TOKEN_INVALID");

      await tokens.update({ userId: token.userId, usedAt: IsNull() }, { usedAt: now });
      await usersService.setAuthState(
        token.userId,
        { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
        manager,
      );
    });
  }
}

export const authService = new AuthService();
