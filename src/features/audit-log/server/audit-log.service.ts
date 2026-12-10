import "server-only";
import type { EntityManager } from "typeorm";
import type { AuditAction } from "@/enums";
import { AuditLog } from "./audit-log.entity";

export interface AuditEntry {
  action: AuditAction;
  actorId: number;
  entityType: "loan" | "fine" | "user" | "policy";
  entityId?: number | null;
  details?: Record<string, unknown> | null;
}

/** Writes audit entries inside the caller's transaction (FR-42). Reads come in Phase 9. */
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
};
