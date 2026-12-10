import { beforeEach, describe, expect, it, vi } from "vitest";
import { Language, UserRole, UserStatus } from "@/enums";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";
import { signSession } from "@/lib/auth/jwt";
import { repo } from "@/lib/database/database";
import { insertUser } from "../../../../test/people";
import { resetDatabase } from "../../../../test/db";
import { createMemberSchema, listMembersQuery, memberStatusSchema, updateMemberSchema } from "../members.schemas";
import * as hooks from "./member-hooks";
import { membersService } from "./members.service";

const sessionToken = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("@/lib/auth/session", () => ({ readSessionToken: async () => sessionToken.value }));

beforeEach(resetDatabase);

const newMember = (over: Record<string, unknown> = {}) =>
  createMemberSchema.parse({
    fullName: "Sara Ali",
    email: "Sara@Test.Local",
    phone: "0100 111 2222",
    preferredLanguage: "ar",
    password: "Member123",
    ...over,
  });
const list = (query: Record<string, unknown> = {}) => membersService.list(listMembersQuery.parse(query));

describe("members: staff IDs are not members", () => {
  it("returns 404 MEMBER_NOT_FOUND for details, update, status and lookup of a librarian/admin", async () => {
    const librarian = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    const admin = await insertUser({ role: UserRole.ADMIN, email: "adm@test.local" });
    for (const staff of [librarian, admin]) {
      const notFound = { statusCode: 404, code: "MEMBER_NOT_FOUND" };
      await expect(membersService.getById(staff.id)).rejects.toMatchObject(notFound);
      await expect(membersService.update(staff.id, { fullName: "Hacked" })).rejects.toMatchObject(notFound);
      await expect(
        membersService.setStatus(staff.id, memberStatusSchema.parse({ status: "SUSPENDED" })),
      ).rejects.toMatchObject(notFound);
      await expect(membersService.lookup({ q: String(staff.id) })).rejects.toMatchObject(notFound);
      await expect(membersService.lookup({ q: staff.email })).rejects.toMatchObject(notFound);
    }
    expect(await (await repo(User)).findOneBy({ id: librarian.id })).toMatchObject({
      status: "ACTIVE",
      fullName: librarian.fullName,
    });
    expect(await membersService.assertMemberExists(0).catch((e: unknown) => e)).toMatchObject({ code: "MEMBER_NOT_FOUND" });
  });

  it("lists only members", async () => {
    await insertUser({ role: UserRole.ADMIN, email: "adm@test.local" });
    const member = await insertUser({ email: "m@test.local" });
    expect((await list()).data.map((m) => m.id)).toEqual([member.id]);
  });
});

describe("members: create / update", () => {
  it("creates an ACTIVE MEMBER with a bcrypt hash and lower-cased email", async () => {
    const profile = await membersService.create(newMember());
    expect(profile).toMatchObject({ role: "MEMBER", status: "ACTIVE", email: "sara@test.local", phone: "0100 111 2222" });
    const row = await (await repo(User)).createQueryBuilder("u").addSelect("u.passwordHash").where("u.id = :id", { id: profile.id }).getOneOrFail();
    expect(row.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(row.passwordHash).not.toContain("Member123");
  });

  it("rejects a duplicate email (409 EMAIL_TAKEN), also against staff accounts", async () => {
    await membersService.create(newMember());
    await expect(membersService.create(newMember({ email: "SARA@test.local" }))).rejects.toMatchObject({
      statusCode: 409,
      code: "EMAIL_TAKEN",
    });
    await insertUser({ role: UserRole.ADMIN, email: "boss@test.local" });
    await expect(membersService.create(newMember({ email: "boss@test.local" }))).rejects.toMatchObject({ code: "EMAIL_TAKEN" });
  });

  it("updates only the fields sent; omitted phone unchanged, empty phone clears", async () => {
    const m = await membersService.create(newMember());
    const a = await membersService.update(m.id, updateMemberSchema.parse({ fullName: "Sara B" }));
    expect(a).toMatchObject({ fullName: "Sara B", phone: "0100 111 2222", email: "sara@test.local" });
    const b = await membersService.update(m.id, updateMemberSchema.parse({ preferredLanguage: Language.EN, phone: "" }));
    expect(b).toMatchObject({ preferredLanguage: "en", phone: null, fullName: "Sara B" });
  });

  it("enforces email uniqueness excluding self", async () => {
    const a = await membersService.create(newMember());
    const b = await membersService.create(newMember({ email: "other@test.local" }));
    await expect(membersService.update(b.id, { email: "sara@test.local" })).rejects.toMatchObject({ code: "EMAIL_TAKEN" });
    expect((await membersService.update(a.id, { email: "sara@test.local", fullName: "Same Email" })).fullName).toBe("Same Email");
    expect((await membersService.update(b.id, { email: "new@test.local" })).email).toBe("new@test.local");
  });
});

describe("members: list and lookup", () => {
  it("searches name (escaped), email and exact id, filters status, sorts and pages", async () => {
    const a = await membersService.create(newMember({ fullName: "Alice 100%", email: "alice@test.local" }));
    const b = await membersService.create(newMember({ fullName: "Bob Stone", email: "bob@lib.org" }));
    const c = await membersService.create(newMember({ fullName: "Carol", email: "carol@test.local" }));
    await membersService.setStatus(c.id, { status: UserStatus.SUSPENDED });

    expect((await list({ search: "alice" })).data.map((m) => m.id)).toEqual([a.id]);
    expect((await list({ search: "100%" })).data.map((m) => m.id)).toEqual([a.id]);
    expect((await list({ search: "%" })).total).toBe(1); // literal percent only
    expect((await list({ search: "lib.org" })).data.map((m) => m.id)).toEqual([b.id]);
    expect((await list({ search: String(b.id) })).data.map((m) => m.id)).toContain(b.id);
    expect((await list({ search: "99999999999999" })).total).toBe(0);
    expect((await list({ status: "SUSPENDED" })).data.map((m) => m.id)).toEqual([c.id]);

    expect((await list()).data.map((m) => m.id)).toEqual([c.id, b.id, a.id]); // newest first
    expect((await list({ sortBy: "fullName" })).data.map((m) => m.fullName)).toEqual(["Alice 100%", "Bob Stone", "Carol"]);
    expect((await list({ sortBy: "id", sortOrder: "ASC" })).data.map((m) => m.id)).toEqual([a.id, b.id, c.id]);
    const paged = await list({ page: 2, limit: 2, sortBy: "id", sortOrder: "ASC" });
    expect(paged).toMatchObject({ total: 3, page: 2, limit: 2, totalPages: 2 });
    expect(paged.data).toHaveLength(1);
    expect(paged.data[0]).toMatchObject({ activeLoans: 0, unpaidFinesTotal: "0.00" });
  });

  it("makes one batched counts call per list (no N+1)", async () => {
    await membersService.create(newMember());
    await membersService.create(newMember({ email: "two@test.local" }));
    const spy = vi.spyOn(hooks, "loadMemberCounts");
    await list();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toHaveLength(2);
    spy.mockRestore();
  });

  it("looks up by id, by email case-insensitively, with policy max loans; 404 otherwise", async () => {
    const policies = await repo(PolicySettings);
    await policies.save(policies.create({ id: 1, maxActiveLoans: 7 }));
    const m = await membersService.create(newMember());
    const byId = await membersService.lookup({ q: String(m.id) });
    expect(byId).toMatchObject({ member: { id: m.id }, activeLoans: 0, maxActiveLoans: 7, unpaidFinesTotal: "0.00", readyReservations: [] });
    expect((await membersService.lookup({ q: "  SARA@test.LOCAL " })).member.id).toBe(m.id);
    await expect(membersService.lookup({ q: "nobody@test.local" })).rejects.toMatchObject({ code: "MEMBER_NOT_FOUND" });
    await expect(membersService.lookup({ q: "999999" })).rejects.toMatchObject({ statusCode: 404 });
    await expect(membersService.lookup({ q: "99999999999999" })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("returns details with summary counts", async () => {
    const m = await membersService.create(newMember());
    expect(await membersService.getById(m.id)).toMatchObject({
      id: m.id,
      activeLoans: 0,
      unpaidFinesTotal: "0.00",
      pendingReservations: 0,
      readyReservations: 0,
    });
  });
});

describe("members: status transitions", () => {
  const ALL = Object.values(UserStatus);
  const allowed: Record<string, string[]> = {
    PENDING: ["ACTIVE", "DEACTIVATED"],
    ACTIVE: ["SUSPENDED", "DEACTIVATED"],
    SUSPENDED: ["ACTIVE", "DEACTIVATED"],
    DEACTIVATED: ["ACTIVE"],
  };

  for (const from of ALL) {
    it(`from ${from}: allows ${allowed[from]?.join(", ")} and refuses the rest with 409`, async () => {
      for (const to of ["ACTIVE", "SUSPENDED", "DEACTIVATED"] as const) {
        const m = await insertUser({ status: from, email: `${from}-${to}@test.local`.toLowerCase() });
        const attempt = membersService.setStatus(m.id, memberStatusSchema.parse({ status: to }));
        if (allowed[from]?.includes(to)) {
          expect(await attempt).toMatchObject({ id: m.id, status: to });
        } else {
          await expect(attempt).rejects.toMatchObject({ statusCode: 409, code: "INVALID_STATUS_TRANSITION" });
          expect((await (await repo(User)).findOneByOrFail({ id: m.id })).status).toBe(from);
        }
      }
    });
  }

  it("rejects PENDING as a target and calls the reservation hook only when suspending/deactivating", async () => {
    expect(memberStatusSchema.safeParse({ status: "PENDING" }).success).toBe(false);
    const spy = vi.spyOn(hooks, "cancelOpenReservations");
    const m = await insertUser();
    await membersService.setStatus(m.id, { status: UserStatus.SUSPENDED });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toBe(m.id);
    await membersService.setStatus(m.id, { status: UserStatus.ACTIVE });
    expect(spy).toHaveBeenCalledTimes(1);
    await membersService.setStatus(m.id, { status: UserStatus.DEACTIVATED });
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("rolls the status back when the reservation hook fails (same transaction)", async () => {
    const spy = vi.spyOn(hooks, "cancelOpenReservations").mockRejectedValueOnce(new Error("boom"));
    const m = await insertUser();
    await expect(membersService.setStatus(m.id, { status: UserStatus.SUSPENDED })).rejects.toThrow("boom");
    expect((await (await repo(User)).findOneByOrFail({ id: m.id })).status).toBe("ACTIVE");
    spy.mockRestore();
  });

  it("a suspended member's session no longer resolves (status is re-read on every request)", async () => {
    const { resolveSession } = await import("@/lib/auth/current-user");
    const m = await insertUser();
    sessionToken.value = await signSession(m.id, UserRole.MEMBER);
    expect((await resolveSession())?.user.id).toBe(m.id);

    await membersService.setStatus(m.id, { status: UserStatus.SUSPENDED });
    expect(await resolveSession()).toBeNull();

    await membersService.setStatus(m.id, { status: UserStatus.ACTIVE });
    expect((await resolveSession())?.user.id).toBe(m.id);
    await membersService.setStatus(m.id, { status: UserStatus.DEACTIVATED });
    expect(await resolveSession()).toBeNull();
  });
});
