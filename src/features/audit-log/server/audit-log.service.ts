import "server-only";
import { In, type EntityManager } from "typeorm";
import type { AuditAction } from "@/enums";
import { env } from "@/lib/config/env";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import type { PaginatedResponse } from "@/types/api";
import type { ListAuditLogsParams } from "../audit-log.schemas";
import type { AuditLogDto } from "../audit-log.types";
import { AuditLog } from "./audit-log.entity";

export interface AuditEntry {
  action: AuditAction;
  actorId: number;
  entityType: "loan" | "fine" | "user" | "policy";
  entityId?: number | null;
  details?: Record<string, unknown> | null;
}

export interface RecentAuditEntry {
  id: number;
  action: AuditAction;
  actorId: number;
  entityId: number | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

/** FR-42 audit trail: entries are written inside the caller's transaction, read by the Admin screen. */
export const auditLogService = {
  async record(manager: EntityManager, entry: AuditEntry): Promise<void> {
    const repository = manager.getRepository(AuditLog);
    await repository.save(
      repository.create({
        action: entry.action,
        actorId: entry.actorId,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        details: entry.details ?? null,
      }),
    );
  },

  /** Dashboard: the newest entries of the given actions (read-only; no actor join, ids only). */
  async recent(actions: readonly AuditAction[], limit: number): Promise<RecentAuditEntry[]> {
    const manager = (await getDataSource()).manager;
    const rows = await manager.getRepository(AuditLog).find({
      where: { action: In([...actions]) },
      order: { createdAt: "DESC", id: "DESC" },
      take: limit,
    });
    return rows.map((row) => ({
      id: Number(row.id),
      action: row.action,
      actorId: row.actorId,
      entityId: row.entityId,
      details: row.details,
      createdAt: row.createdAt.toISOString(),
    }));
  },

  /**
   * GET /api/audit-logs (Admin): newest first. `from`/`to` are inclusive calendar dates in the
   * library timezone, applied to `created_at` as `>= from 00:00` and `< (to + 1 day) 00:00` there.
   */
  async list(params: ListAuditLogsParams): Promise<PaginatedResponse<AuditLogDto>> {
    const manager = (await getDataSource()).manager;
    const qb = manager
      .getRepository(AuditLog)
      .createQueryBuilder("a")
      .innerJoin("a.actor", "u")
      .addSelect(["u.id", "u.fullName", "u.email", "u.role", "u.status"]);
    if (params.action) qb.andWhere("a.action = :action", { action: params.action });
    if (params.actorId) qb.andWhere("a.actorId = :actorId", { actorId: params.actorId });
    if (params.from) {
      qb.andWhere("a.createdAt >= CAST(:from AS timestamp) AT TIME ZONE :tz", { from: params.from, tz: env.libraryTimezone });
    }
    if (params.to) {
      qb.andWhere("a.createdAt < (CAST(:to AS date) + 1)::timestamp AT TIME ZONE :tz", { to: params.to, tz: env.libraryTimezone });
    }
    const total = await qb.getCount();
    const order = params.sortOrder ?? "DESC";
    const rows = await qb
      .orderBy("a.createdAt", order)
      .addOrderBy("a.id", order)
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    return toPage(
      rows.map((row) => ({
        id: Number(row.id),
        action: row.action,
        actor: {
          id: row.actor.id,
          fullName: row.actor.fullName,
          email: row.actor.email,
          role: row.actor.role,
          status: row.actor.status,
        },
        entityType: row.entityType as AuditLogDto["entityType"],
        entityId: row.entityId,
        details: row.details,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      params.page,
      params.limit,
    );
  },
};
