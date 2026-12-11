import "server-only";
import type { EntityManager } from "typeorm";
import { AuditAction } from "@/enums";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { User } from "@/features/users/server/user.entity";
import { getDataSource } from "@/lib/database/database";
import { withTransaction } from "@/lib/database/transaction";
import { formatMoney } from "@/lib/money";
import type { UpdatePolicyBody } from "../policies.schemas";
import type { PolicyDto, PolicyValues } from "../policies.types";
import { PolicySettings } from "./policy-settings.entity";

const MISSING = "policy_settings row (id = 1) is missing; run the seed";

/** The six editable values with money normalised to 2 decimals, so before/after compare cleanly. */
function valuesOf(policy: PolicySettings | UpdatePolicyBody): PolicyValues {
  return {
    loanPeriodDays: Number(policy.loanPeriodDays),
    maxActiveLoans: Number(policy.maxActiveLoans),
    maxRenewals: Number(policy.maxRenewals),
    reservationHoldDays: Number(policy.reservationHoldDays),
    dailyFineRate: formatMoney(policy.dailyFineRate),
    fineCap: formatMoney(policy.fineCap),
  };
}

function sameValues(a: PolicyValues, b: PolicyValues): boolean {
  return (Object.keys(a) as (keyof PolicyValues)[]).every((key) => a[key] === b[key]);
}

async function toDto(manager: EntityManager, policy: PolicySettings): Promise<PolicyDto> {
  const updater = policy.updatedById
    ? await manager.getRepository(User).findOne({ where: { id: policy.updatedById }, select: { id: true, fullName: true } })
    : null;
  return {
    ...valuesOf(policy),
    updatedAt: policy.updatedAt.toISOString(),
    updatedBy: updater ? { id: updater.id, fullName: updater.fullName } : null,
  };
}

/** Library policies (FR-41): the singleton row (id = 1). Changes apply to future operations only (D-26). */
export const policiesService = {
  async get(manager?: EntityManager): Promise<PolicySettings> {
    const executor = manager ?? (await getDataSource()).manager;
    const policy = await executor.getRepository(PolicySettings).findOneBy({ id: 1 });
    if (!policy) throw new Error(MISSING);
    return policy;
  },

  /** GET /api/policies: the six values plus who changed them last and when. */
  async getDto(): Promise<PolicyDto> {
    const manager = (await getDataSource()).manager;
    return toDto(manager, await this.get(manager));
  },

  /**
   * PUT /api/policies (Admin). Locks the singleton row, saves the six values and records one
   * `POLICY_CHANGED { before, after }` audit row in the same transaction. Submitting the values
   * already in force changes nothing: no write, no audit row.
   */
  async update(actorId: number, body: UpdatePolicyBody): Promise<PolicyDto> {
    return withTransaction(async ({ manager }) => {
      const repository = manager.getRepository(PolicySettings);
      const current = await repository
        .createQueryBuilder("p")
        .setLock("pessimistic_write")
        .where("p.id = :id", { id: 1 })
        .getOne();
      if (!current) throw new Error(MISSING);

      const before = valuesOf(current);
      const after = valuesOf(body);
      if (!sameValues(before, after)) {
        await repository.update({ id: 1 }, { ...after, updatedById: actorId });
        await auditLogService.record(manager, {
          action: AuditAction.POLICY_CHANGED,
          actorId,
          entityType: "policy",
          entityId: 1,
          details: { before, after },
        });
      }
      return toDto(manager, await repository.findOneByOrFail({ id: 1 }));
    });
  },
};
