import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Language, UserRole, UserStatus } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import { usersService } from "@/features/users/server/users.service";
import { repo } from "@/lib/database/database";
import { AppError } from "@/lib/http/errors";
import { resetDatabase } from "../../../../test/db";
import { authService } from "./auth.service";
import { PasswordResetToken } from "./password-reset-token.entity";

const sendEmail = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/email/mailer", () => ({ sendEmail }));

const PASSWORD = "Correct1pass";
// Low cost keeps the suite fast; bcrypt verification works with any cost factor.
const HASH = bcrypt.hashSync(PASSWORD, 4);

async function createUser(overrides: Partial<User> = {}): Promise<User> {
  return (await repo(User)).save({
    fullName: "Test Member",
    email: "member@test.local",
    passwordHash: HASH,
    role: UserRole.MEMBER,
    status: UserStatus.ACTIVE,
    preferredLanguage: Language.EN,
    ...overrides,
  });
}

async function expectAppError(promise: Promise<unknown>, status: number, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).statusCode).toBe(status);
  expect((error as AppError).code).toBe(code);
  return error as AppError;
}

const login = (password: string, email = "member@test.local") => authService.login({ email, password });
const reload = async (id: number) => (await repo(User)).findOneByOrFail({ id });

beforeEach(async () => {
  await resetDatabase();
  sendEmail.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("login", () => {
  it("returns the profile and never the password hash", async () => {
    await createUser();
    const profile = await login(PASSWORD);
    expect(profile).toMatchObject({ email: "member@test.local", role: "MEMBER", status: "ACTIVE" });
    expect(JSON.stringify(profile)).not.toContain(HASH);
  });

  it("answers 401 INVALID_CREDENTIALS for an unknown email and a wrong password", async () => {
    const user = await createUser();
    await expectAppError(login(PASSWORD, "nobody@test.local"), 401, "INVALID_CREDENTIALS");
    await expectAppError(login("wrong"), 401, "INVALID_CREDENTIALS");
    expect((await reload(user.id)).failedLoginAttempts).toBe(1);
  });

  it("locks on the 5th wrong password (423) and keeps the counter committed", async () => {
    const user = await createUser();
    for (let i = 1; i <= 4; i++) {
      await expectAppError(login("wrong"), 401, "INVALID_CREDENTIALS");
      expect((await reload(user.id)).failedLoginAttempts).toBe(i);
    }
    const error = await expectAppError(login("wrong"), 423, "ACCOUNT_LOCKED");
    const lockedUntil = new Date(error.details?.lockedUntil as string).getTime();
    expect(lockedUntil - Date.now()).toBeGreaterThan(14 * 60_000);
    expect(lockedUntil - Date.now()).toBeLessThanOrEqual(15 * 60_000);

    const stored = await reload(user.id);
    expect(stored.failedLoginAttempts).toBe(0);
    expect(stored.lockedUntil).not.toBeNull();
  });

  it("returns 423 for the correct password while locked, without checking it", async () => {
    await createUser();
    for (let i = 0; i < 5; i++) await login("wrong").catch(() => undefined);
    await expectAppError(login(PASSWORD), 423, "ACCOUNT_LOCKED");
  });

  it("allows 5 fresh attempts after the lock expires, and a success resets the counter", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T10:00:00Z"));
    const user = await createUser();
    for (let i = 0; i < 5; i++) await login("wrong").catch(() => undefined);
    await expectAppError(login(PASSWORD), 423, "ACCOUNT_LOCKED");

    vi.setSystemTime(new Date("2026-12-10T10:14:59Z"));
    await expectAppError(login(PASSWORD), 423, "ACCOUNT_LOCKED");

    vi.setSystemTime(new Date("2026-12-10T10:15:01Z"));
    await expectAppError(login("wrong"), 401, "INVALID_CREDENTIALS");
    expect((await reload(user.id)).failedLoginAttempts).toBe(1);
    await expect(login(PASSWORD)).resolves.toMatchObject({ id: user.id });
    const stored = await reload(user.id);
    expect(stored.failedLoginAttempts).toBe(0);
    expect(stored.lockedUntil).toBeNull();
  });

  it("gives a full set of 5 attempts after the lock expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T10:00:00Z"));
    await createUser();
    for (let i = 0; i < 5; i++) await login("wrong").catch(() => undefined);
    vi.setSystemTime(new Date("2026-12-10T10:16:00Z"));
    for (let i = 0; i < 4; i++) await expectAppError(login("wrong"), 401, "INVALID_CREDENTIALS");
    await expectAppError(login("wrong"), 423, "ACCOUNT_LOCKED");
  });

  it.each([
    [UserStatus.PENDING, "ACCOUNT_PENDING"],
    [UserStatus.SUSPENDED, "ACCOUNT_SUSPENDED"],
    [UserStatus.DEACTIVATED, "ACCOUNT_DEACTIVATED"],
  ])("answers 403 %s accounts with %s (only after the password is right)", async (status, code) => {
    await createUser({ status });
    await expectAppError(login(PASSWORD), 403, code);
    await expectAppError(login("wrong"), 401, "INVALID_CREDENTIALS");
  });

  it("serialises parallel wrong guesses so they cannot bypass the counter", async () => {
    const user = await createUser();
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => login("wrong")));
    const codes = results.map((r) => (r.status === "rejected" ? (r.reason as AppError).code : "ok"));
    expect(codes.filter((c) => c === "ACCOUNT_LOCKED")).toHaveLength(2); // 5th failure + 6th while locked
    expect(codes.filter((c) => c === "INVALID_CREDENTIALS")).toHaveLength(4);
    expect((await reload(user.id)).lockedUntil).not.toBeNull();
  });
});

describe("register", () => {
  const body = {
    fullName: "New Member",
    email: "new@test.local",
    password: PASSWORD,
    phone: null,
    preferredLanguage: Language.AR,
  };

  it("creates a PENDING MEMBER with a bcrypt hash", async () => {
    await expect(authService.register(body)).resolves.toEqual({ status: "PENDING" });
    const stored = await usersService.findByEmail("new@test.local", { withPassword: true });
    expect(stored).toMatchObject({ role: "MEMBER", status: "PENDING", preferredLanguage: "ar" });
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(stored?.passwordHash).not.toContain(PASSWORD);
  });

  it("rejects a duplicate email with 409 EMAIL_TAKEN, also under a race", async () => {
    await authService.register(body);
    await expectAppError(authService.register(body), 409, "EMAIL_TAKEN");

    const race = await Promise.allSettled([
      authService.register({ ...body, email: "race@test.local" }),
      authService.register({ ...body, email: "race@test.local" }),
    ]);
    expect(race.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = race.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect((rejected.reason as AppError).code).toBe("EMAIL_TAKEN");
  });
});

describe("changePassword", () => {
  it("reports a wrong current password as a validation error on currentPassword", async () => {
    const user = await createUser();
    const error = await expectAppError(
      authService.changePassword(user.id, { currentPassword: "nope", newPassword: "Another1pass" }),
      400,
      "VALIDATION_ERROR",
    );
    expect(error.validationErrors).toEqual([{ field: "currentPassword", message: "errors.WRONG_CURRENT_PASSWORD" }]);
  });

  it("changes the password when the current one is right", async () => {
    const user = await createUser();
    await authService.changePassword(user.id, { currentPassword: PASSWORD, newPassword: "Another1pass" });
    await expectAppError(login(PASSWORD), 401, "INVALID_CREDENTIALS");
    await expect(login("Another1pass")).resolves.toMatchObject({ id: user.id });
  });
});

describe("forgotPassword / resetPassword", () => {
  const tokenFromEmail = () => {
    const calls = sendEmail.mock.calls as unknown as Array<[{ to: string; text: string; html: string }]>;
    const message = calls.at(-1)?.[0];
    const match = /reset-password\?token=([\w-]+)/.exec(message?.text ?? "");
    return { message, token: match?.[1] ?? "" };
  };

  it("creates nothing and does not throw for an unknown, pending or suspended account", async () => {
    await createUser({ email: "pending@test.local", status: UserStatus.PENDING });
    await createUser({ email: "susp@test.local", status: UserStatus.SUSPENDED });
    for (const email of ["ghost@test.local", "pending@test.local", "susp@test.local"]) {
      await expect(authService.forgotPassword({ email })).resolves.toBeUndefined();
    }
    expect(await (await repo(PasswordResetToken)).count()).toBe(0);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("stores only the token hash and emails a localised link after commit", async () => {
    const user = await createUser({ preferredLanguage: Language.AR });
    await authService.forgotPassword({ email: "member@test.local" });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));

    const { message, token } = tokenFromEmail();
    expect(message?.to).toBe("member@test.local");
    expect(message?.text).toContain("/ar/reset-password?token=");
    expect(message?.html).toContain('lang="ar"');
    expect(message?.html).toContain('dir="rtl"');
    expect(token).toHaveLength(43); // 32 bytes base64url

    const rows = await (await repo(PasswordResetToken)).find();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: user.id, usedAt: null });
    expect(rows[0]?.tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
    const ttl = (rows[0]?.expiresAt.getTime() ?? 0) - Date.now();
    expect(ttl).toBeGreaterThan(59 * 60_000);
    expect(ttl).toBeLessThanOrEqual(60 * 60_000);
  });

  it("makes a token single-use and invalidates earlier tokens", async () => {
    await createUser();
    await authService.forgotPassword({ email: "member@test.local" });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    const first = tokenFromEmail().token;
    await authService.forgotPassword({ email: "member@test.local" });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(2));
    const second = tokenFromEmail().token;

    await expectAppError(authService.resetPassword({ token: first, newPassword: "Brandnew1pass" }), 409, "RESET_TOKEN_INVALID");
    await expect(authService.resetPassword({ token: second, newPassword: "Brandnew1pass" })).resolves.toBeUndefined();
    await expectAppError(authService.resetPassword({ token: second, newPassword: "Other1pass22" }), 409, "RESET_TOKEN_INVALID");
    await expect(login("Brandnew1pass")).resolves.toMatchObject({ email: "member@test.local" });
  });

  it("rejects an unknown token and an expired token", async () => {
    await createUser();
    await expectAppError(authService.resetPassword({ token: "unknown", newPassword: "Brandnew1pass" }), 409, "RESET_TOKEN_INVALID");

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-10T10:00:00Z"));
    await authService.forgotPassword({ email: "member@test.local" });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    const { token } = tokenFromEmail();
    vi.setSystemTime(new Date("2026-12-10T11:00:01Z"));
    await expectAppError(authService.resetPassword({ token, newPassword: "Brandnew1pass" }), 409, "RESET_TOKEN_INVALID");
  });

  it("clears the lock and the failure counter (D-31)", async () => {
    const user = await createUser();
    for (let i = 0; i < 5; i++) await login("wrong").catch(() => undefined);
    await expectAppError(login(PASSWORD), 423, "ACCOUNT_LOCKED");

    await authService.forgotPassword({ email: "member@test.local" });
    await vi.waitFor(() => expect(sendEmail).toHaveBeenCalledTimes(1));
    await authService.resetPassword({ token: tokenFromEmail().token, newPassword: "Brandnew1pass" });

    const stored = await reload(user.id);
    expect(stored.lockedUntil).toBeNull();
    expect(stored.failedLoginAttempts).toBe(0);
    await expect(login("Brandnew1pass")).resolves.toMatchObject({ id: user.id });
  });
});
