import { beforeEach, describe, expect, it } from "vitest";
import type { User } from "@/features/users/server/user.entity";
import { getDataSource } from "@/lib/database/database";
import { createLibrarian, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { listAuditLogsQuery } from "../audit-log.schemas";
import { auditLogService } from "./audit-log.service";

let admin: User;
let librarian: User;

beforeEach(async () => {
  await resetDatabase();
  await seedPolicy();
  admin = await createLibrarian({ email: "admin@test.local", role: "ADMIN", fullName: "Ada Admin" });
  librarian = await createLibrarian({ email: "lib@test.local", fullName: "Lena Librarian" });
});

async function insert(action: string, actor: User, createdAt: string, details: Record<string, unknown> | null = null, entity = "loan") {
  const dataSource = await getDataSource();
  const [row] = (await dataSource.query(
    `INSERT INTO audit_logs (action, actor_id, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, $3, 5, $4, $5) RETURNING id`,
    [action, actor.id, entity, details, createdAt],
  )) as { id: string }[];
  return Number(row!.id);
}

const list = (q: Record<string, unknown> = {}) => auditLogService.list(listAuditLogsQuery.parse(q));
const ids = async (q: Record<string, unknown> = {}) => (await list(q)).data.map((row) => row.id);

describe("auditLogService.list", () => {
  it("returns newest first with the actor summary, entity and details", async () => {
    const a = await insert("LOAN_ISSUED", librarian, "2026-03-01T10:00:00Z", { memberId: 3 });
    const b = await insert("POLICY_CHANGED", admin, "2026-03-02T10:00:00Z", { before: { fineCap: "1.00" }, after: { fineCap: "2.00" } }, "policy");
    const page = await list();
    expect(page).toMatchObject({ total: 2, page: 1, totalPages: 1 });
    expect(page.data.map((r) => r.id)).toEqual([b, a]);
    expect(page.data[0]).toEqual({
      id: b,
      action: "POLICY_CHANGED",
      actor: { id: admin.id, fullName: "Ada Admin", email: "admin@test.local", role: "ADMIN", status: "ACTIVE" },
      entityType: "policy",
      entityId: 5,
      details: { before: { fineCap: "1.00" }, after: { fineCap: "2.00" } },
      createdAt: "2026-03-02T10:00:00.000Z",
    });
    expect(page.data[1]?.details).toEqual({ memberId: 3 });
  });

  it("breaks ties on the same instant by newest id and pages the result", async () => {
    const first = await insert("LOAN_ISSUED", librarian, "2026-03-01T10:00:00Z");
    const second = await insert("LOAN_ISSUED", librarian, "2026-03-01T10:00:00Z");
    const third = await insert("LOAN_ISSUED", librarian, "2026-03-01T10:00:00Z");
    expect(await ids()).toEqual([third, second, first]);
    const page2 = await list({ limit: 2, page: 2 });
    expect(page2).toMatchObject({ total: 3, totalPages: 2, limit: 2 });
    expect(page2.data.map((r) => r.id)).toEqual([first]);
  });

  it("filters by action and by actor", async () => {
    const issued = await insert("LOAN_ISSUED", librarian, "2026-03-01T10:00:00Z");
    const policy = await insert("POLICY_CHANGED", admin, "2026-03-02T10:00:00Z", null, "policy");
    const waived = await insert("FINE_WAIVED", admin, "2026-03-03T10:00:00Z", null, "fine");
    expect(await ids({ action: "LOAN_ISSUED" })).toEqual([issued]);
    expect(await ids({ actorId: String(admin.id) })).toEqual([waived, policy]);
    expect(await ids({ actorId: String(admin.id), action: "POLICY_CHANGED" })).toEqual([policy]);
    expect(await ids({ actorId: "99999" })).toEqual([]);
  });

  it("treats from/to as inclusive calendar dates in the library timezone (Africa/Cairo, UTC+2 in March)", async () => {
    // 2026-03-10 in Cairo runs from 2026-03-09T22:00:00Z to 2026-03-10T21:59:59.999Z.
    const beforeDay = await insert("LOAN_ISSUED", librarian, "2026-03-09T21:59:59Z"); // 03-09 23:59:59 Cairo
    const startOfDay = await insert("LOAN_ISSUED", librarian, "2026-03-09T22:00:00Z"); // 03-10 00:00:00 Cairo
    const endOfDay = await insert("LOAN_ISSUED", librarian, "2026-03-10T21:59:59Z"); // 03-10 23:59:59 Cairo
    const nextDay = await insert("LOAN_ISSUED", librarian, "2026-03-10T22:00:00Z"); // 03-11 00:00:00 Cairo

    expect(await ids({ from: "2026-03-10", to: "2026-03-10" })).toEqual([endOfDay, startOfDay]);
    expect(await ids({ from: "2026-03-10" })).toEqual([nextDay, endOfDay, startOfDay]);
    expect(await ids({ to: "2026-03-09" })).toEqual([beforeDay]);
    expect(await ids({ from: "2026-03-09", to: "2026-03-11" })).toEqual([nextDay, endOfDay, startOfDay, beforeDay]);
    expect(await ids({ from: "2026-03-12", to: "2026-03-20" })).toEqual([]);
  });

  it("does not move the boundary across a DST change (summer offset is UTC+3)", async () => {
    // 2026-07-01 in Cairo runs from 2026-06-30T21:00:00Z.
    const before = await insert("LOAN_ISSUED", librarian, "2026-06-30T20:59:59Z");
    const inside = await insert("LOAN_ISSUED", librarian, "2026-06-30T21:00:00Z");
    expect(await ids({ from: "2026-07-01", to: "2026-07-01" })).toEqual([inside]);
    expect(await ids({ to: "2026-06-30" })).toEqual([before]);
  });
});

describe("listAuditLogsQuery", () => {
  it("rejects an unknown action and a reversed range", () => {
    expect(listAuditLogsQuery.safeParse({ action: "NOPE" }).success).toBe(false);
    expect(listAuditLogsQuery.safeParse({ from: "2026-03-10", to: "2026-03-09" }).success).toBe(false);
    expect(listAuditLogsQuery.safeParse({ from: "2026-03-10", to: "2026-03-10" }).success).toBe(true);
    expect(listAuditLogsQuery.safeParse({ from: "10/03/2026" }).success).toBe(false);
  });
});
