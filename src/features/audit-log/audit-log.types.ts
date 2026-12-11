import type { AuditAction } from "@/enums";
import type { UserSummary } from "@/features/users/users.types";

export interface AuditLogDto {
  id: number;
  action: AuditAction;
  actor: UserSummary;
  entityType: "loan" | "fine" | "user" | "policy";
  entityId: number | null;
  /** Free-form JSON written by the service (e.g. `{ before, after }` for POLICY_CHANGED). */
  details: Record<string, unknown> | null;
  createdAt: string;
}
