import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuditAction, UserRole, UserStatus } from "@/enums";
import { AuditLog } from "@/features/audit-log/server/audit-log.entity";
import * as hooks from "@/features/members/server/member-hooks";
import { repo } from "@/lib/database/database";
import { insertUser } from "../../../../test/people";
import { resetDatabase } from "../../../../test/db";
import { createStaffSchema, listUsersQuery, updateStaffSchema } from "../staff.schemas";
import { User } from "./user.entity";
import { staffService } from "./staff.service";

beforeEach(resetDatabase);

const admin = (email = "admin@test.local") => insertUser({ role: UserRole.ADMIN, email });
const audits = async () => (await repo(AuditLog)).find({ order: { id: "ASC" } });
const statusOf = async (id: number) => (await (await repo(User)).findOneByOrFail({ id })).status;
const roleOf = async (id: number) => (await (await repo(User)).findOneByOrFail({ id })).role;

describe("staffService.get", () => {
  it("returns any account (member, librarian, admin) with updatedAt and no secrets", async () => {
    const a = await admin();
    const l = await insertUser({ role: UserRole.LIBRARIAN, fullName: "Lena Lib", email: "lena@test.local" });
    const m = await insertUser({ fullName: "Mo Member", email: "mo@test.local" });
    for (const [user, role] of [[a, "ADMIN"], [l, "LIBRARIAN"], [m, "MEMBER"]] as const) {
      const details = await staffService.get(user.id);
      expect(details).toMatchObject({ id: user.id, role, email: user.email, status: "ACTIVE" });
      expect(Date.parse(details.updatedAt)).not.toBeNaN();
      expect(details.createdAt).toBe(user.createdAt.toISOString());
      expect(JSON.stringify(details)).not.toMatch(/passwordHash|failedLoginAttempts|lockedUntil/);
    }
  });

  it("404 USER_NOT_FOUND for an unknown id", async () => {
    await expect(staffService.get(999999)).rejects.toMatchObject({ statusCode: 404, code: "USER_NOT_FOUND" });
  });
});

describe("staffService.list / create", () => {
  it("lists users of every role with filters, search and sorting", async () => {
    const a = await admin();
    const l = await insertUser({ role: UserRole.LIBRARIAN, fullName: "Lena Lib", email: "lena@test.local" });
    const m = await insertUser({ fullName: "Mo Member", email: "mo@test.local", status: UserStatus.SUSPENDED });
    const all = await staffService.list(listUsersQuery.parse({}));
    expect(all.total).toBe(3);
    expect(all.data.map((u) => u.id)).toEqual([m.id, l.id, a.id]); // newest first
    expect((await staffService.list(listUsersQuery.parse({ role: "LIBRARIAN" }))).data.map((u) => u.id)).toEqual([l.id]);
    expect((await staffService.list(listUsersQuery.parse({ status: "SUSPENDED" }))).data.map((u) => u.id)).toEqual([m.id]);
    expect((await staffService.list(listUsersQuery.parse({ search: "LENA" }))).data.map((u) => u.id)).toEqual([l.id]);
    expect((await staffService.list(listUsersQuery.parse({ search: String(a.id) }))).data.map((u) => u.id)).toContain(a.id);
    expect((await staffService.list(listUsersQuery.parse({ sortBy: "fullName", sortOrder: "ASC" }))).data[0]?.fullName).toBe("Lena Lib");
    expect(JSON.stringify(all)).not.toContain("passwordHash");
  });

  it("creates an ACTIVE librarian/admin with a hashed password; duplicate email is 409", async () => {
    const body = createStaffSchema.parse({
      fullName: "New Lib",
      email: "New.Lib@test.local",
      phone: "",
      preferredLanguage: "en",
      password: "Librarian123",
      role: "LIBRARIAN",
    });
    const profile = await staffService.create(body);
    expect(profile).toMatchObject({ role: "LIBRARIAN", status: "ACTIVE", email: "new.lib@test.local", phone: null });
    await expect(staffService.create(body)).rejects.toMatchObject({ statusCode: 409, code: "EMAIL_TAKEN" });
    expect(createStaffSchema.safeParse({ ...body, role: "MEMBER" }).success).toBe(false);
  });
});

describe("staffService.update", () => {
  it("edits name, phone, language and email of a librarian; role, status and password stay", async () => {
    const lib = await insertUser({ role: UserRole.LIBRARIAN, fullName: "Old Name", email: "old@test.local" });
    const before = await (await repo(User)).createQueryBuilder("u").addSelect("u.passwordHash").where("u.id = :id", { id: lib.id }).getOneOrFail();
    const body = updateStaffSchema.parse({
      fullName: "  New Name ",
      email: "New.Email@Test.local",
      phone: "0100 111 2222",
      preferredLanguage: "en",
    });
    const result = await staffService.update(lib.id, body);
    expect(result).toMatchObject({
      id: lib.id,
      fullName: "New Name",
      email: "new.email@test.local",
      phone: "0100 111 2222",
      preferredLanguage: "en",
      role: "LIBRARIAN",
      status: "ACTIVE",
    });
    const after = await (await repo(User)).createQueryBuilder("u").addSelect("u.passwordHash").where("u.id = :id", { id: lib.id }).getOneOrFail();
    expect(after.passwordHash).toBe(before.passwordHash);
    expect(await audits()).toHaveLength(0);
  });

  it("applies only the keys sent: omitted phone is kept, empty phone clears it; same email is allowed", async () => {
    const adminUser = await insertUser({ role: UserRole.ADMIN, fullName: "Ada Admin", email: "ada@test.local", phone: "0100 000 0001" });
    const kept = await staffService.update(adminUser.id, updateStaffSchema.parse({ fullName: "Ada A." }));
    expect(kept).toMatchObject({ fullName: "Ada A.", phone: "0100 000 0001", email: "ada@test.local" });
    const same = await staffService.update(adminUser.id, updateStaffSchema.parse({ email: "ada@test.local" }));
    expect(same.email).toBe("ada@test.local");
    const cleared = await staffService.update(adminUser.id, updateStaffSchema.parse({ phone: "" }));
    expect(cleared.phone).toBeNull();
  });

  it("409 EMAIL_TAKEN when another account owns the email (case-insensitive)", async () => {
    const lib = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    await insertUser({ email: "taken@test.local" });
    await expect(
      staffService.update(lib.id, updateStaffSchema.parse({ email: "Taken@Test.local" })),
    ).rejects.toMatchObject({ statusCode: 409, code: "EMAIL_TAKEN" });
    expect((await (await repo(User)).findOneByOrFail({ id: lib.id })).email).toBe("lib@test.local");
  });

  it("404 USER_NOT_FOUND for a member (members use the members feature) and an unknown id", async () => {
    const member = await insertUser({ fullName: "Mo Member", email: "mo@test.local" });
    await expect(staffService.update(member.id, updateStaffSchema.parse({ fullName: "Hacked" }))).rejects.toMatchObject({
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
    expect((await (await repo(User)).findOneByOrFail({ id: member.id })).fullName).toBe("Mo Member");
    await expect(staffService.update(999999, updateStaffSchema.parse({ fullName: "Nobody" }))).rejects.toMatchObject({
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
  });

  it("rejects role, status and password keys (strict schema)", () => {
    for (const extra of [{ role: "ADMIN" }, { status: "DEACTIVATED" }, { password: "Secret123" }]) {
      expect(updateStaffSchema.safeParse({ fullName: "Ok Name", ...extra }).success).toBe(false);
    }
  });
});

describe("staffService.changeRole", () => {
  it("changes the role and writes exactly one ROLE_CHANGED audit row with from/to", async () => {
    const actor = await admin();
    const target = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    const result = await staffService.changeRole(actor.id, target.id, { role: UserRole.ADMIN });
    expect(result).toMatchObject({ id: target.id, role: "ADMIN" });
    const rows = await audits();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: AuditAction.ROLE_CHANGED,
      actorId: actor.id,
      entityType: "user",
      entityId: target.id,
      details: { from: "LIBRARIAN", to: "ADMIN" },
    });
  });

  it("can promote a member to librarian", async () => {
    const actor = await admin();
    const member = await insertUser();
    expect((await staffService.changeRole(actor.id, member.id, { role: UserRole.LIBRARIAN })).role).toBe("LIBRARIAN");
  });

  it("is a no-op without an audit row when the role is unchanged", async () => {
    const actor = await admin();
    const target = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    expect((await staffService.changeRole(actor.id, target.id, { role: UserRole.LIBRARIAN })).role).toBe("LIBRARIAN");
    expect(await audits()).toHaveLength(0);
  });

  it("refuses changing your own role (409) and 404s on an unknown user; neither audits", async () => {
    const actor = await admin();
    await expect(staffService.changeRole(actor.id, actor.id, { role: UserRole.LIBRARIAN })).rejects.toMatchObject({
      statusCode: 409,
      code: "CANNOT_CHANGE_OWN_ROLE",
    });
    await expect(staffService.changeRole(actor.id, 9999, { role: UserRole.LIBRARIAN })).rejects.toMatchObject({
      statusCode: 404,
      code: "USER_NOT_FOUND",
    });
    expect(await audits()).toHaveLength(0);
  });

  it("protects the last ACTIVE admin from demotion, and allows it when another active admin exists", async () => {
    const actor = await admin("actor@test.local");
    const other = await admin("other@test.local");
    // actor demotes other while actor remains: fine.
    await staffService.changeRole(actor.id, other.id, { role: UserRole.LIBRARIAN });
    expect(await roleOf(other.id)).toBe("LIBRARIAN");

    // Now `actor` is the only ACTIVE admin. Another (non-acting) admin id is needed to demote it:
    const inactive = await insertUser({ role: UserRole.ADMIN, status: UserStatus.DEACTIVATED, email: "off@test.local" });
    // `inactive` is not active so it cannot act in reality; the service guard is what is under test.
    await expect(staffService.changeRole(inactive.id, actor.id, { role: UserRole.MEMBER })).rejects.toMatchObject({
      statusCode: 409,
      code: "LAST_ADMIN",
    });
    expect(await roleOf(actor.id)).toBe("ADMIN");
    expect(await audits()).toHaveLength(1);
  });

  it("allows demoting a non-active admin even when it is the only admin record left active elsewhere", async () => {
    const actor = await admin();
    const off = await insertUser({ role: UserRole.ADMIN, status: UserStatus.DEACTIVATED, email: "off@test.local" });
    expect((await staffService.changeRole(actor.id, off.id, { role: UserRole.LIBRARIAN })).role).toBe("LIBRARIAN");
  });

  it("serialises concurrent demotions of the last two admins: exactly one succeeds", async () => {
    const a = await admin("a@test.local");
    const b = await admin("b@test.local");
    const results = await Promise.allSettled([
      staffService.changeRole(a.id, b.id, { role: UserRole.LIBRARIAN }),
      staffService.changeRole(b.id, a.id, { role: UserRole.LIBRARIAN }),
    ]);
    // Each demotes the other; after the first commits, the second finds its target the last admin.
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ code: "LAST_ADMIN" });
    const admins = await (await repo(User)).countBy({ role: UserRole.ADMIN });
    expect(admins).toBe(1);
  });
});

describe("staffService.setStatus", () => {
  it("refuses deactivating yourself (409), allows reactivating from any non-active status", async () => {
    const actor = await admin();
    await expect(staffService.setStatus(actor.id, actor.id, { status: UserStatus.DEACTIVATED })).rejects.toMatchObject({
      statusCode: 409,
      code: "CANNOT_DEACTIVATE_SELF",
    });
    for (const from of [UserStatus.SUSPENDED, UserStatus.DEACTIVATED, UserStatus.PENDING]) {
      const u = await insertUser({ status: from, email: `${from}@test.local`.toLowerCase() });
      expect((await staffService.setStatus(actor.id, u.id, { status: UserStatus.ACTIVE })).status).toBe("ACTIVE");
    }
  });

  it("deactivates a librarian; unchanged status is a no-op; unknown id is 404", async () => {
    const actor = await admin();
    const lib = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    expect((await staffService.setStatus(actor.id, lib.id, { status: UserStatus.DEACTIVATED })).status).toBe("DEACTIVATED");
    expect((await staffService.setStatus(actor.id, lib.id, { status: UserStatus.DEACTIVATED })).status).toBe("DEACTIVATED");
    await expect(staffService.setStatus(actor.id, 9999, { status: UserStatus.ACTIVE })).rejects.toMatchObject({ statusCode: 404 });
  });

  it("protects the last ACTIVE admin from deactivation, and allows it when another active admin exists", async () => {
    const actor = await admin("actor@test.local");
    const other = await admin("other@test.local");
    expect((await staffService.setStatus(actor.id, other.id, { status: UserStatus.DEACTIVATED })).status).toBe("DEACTIVATED");
    // `actor` is now the only active admin; a (hypothetical) other caller tries to deactivate it.
    await expect(staffService.setStatus(other.id, actor.id, { status: UserStatus.DEACTIVATED })).rejects.toMatchObject({
      statusCode: 409,
      code: "LAST_ADMIN",
    });
    expect(await statusOf(actor.id)).toBe("ACTIVE");
    // Reactivating the other admin lifts the protection.
    await staffService.setStatus(actor.id, other.id, { status: UserStatus.ACTIVE });
    expect((await staffService.setStatus(other.id, actor.id, { status: UserStatus.DEACTIVATED })).status).toBe("DEACTIVATED");
  });

  it("runs the reservation-cancel hook only when a MEMBER becomes DEACTIVATED", async () => {
    const actor = await admin();
    const member = await insertUser();
    const lib = await insertUser({ role: UserRole.LIBRARIAN, email: "lib@test.local" });
    const spy = vi.spyOn(hooks, "cancelOpenReservations");
    await staffService.setStatus(actor.id, lib.id, { status: UserStatus.DEACTIVATED });
    expect(spy).not.toHaveBeenCalled();
    await staffService.setStatus(actor.id, member.id, { status: UserStatus.DEACTIVATED });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toBe(member.id);
    await staffService.setStatus(actor.id, member.id, { status: UserStatus.ACTIVE });
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
