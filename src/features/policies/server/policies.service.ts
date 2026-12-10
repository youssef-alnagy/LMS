import "server-only";
import type { EntityManager } from "typeorm";
import { getDataSource } from "@/lib/database/database";
import { PolicySettings } from "./policy-settings.entity";

/** Read access to the singleton policy row (id = 1). Writes arrive with the policies screens (Phase 9). */
export const policiesService = {
  async get(manager?: EntityManager): Promise<PolicySettings> {
    const executor = manager ?? (await getDataSource()).manager;
    const policy = await executor.getRepository(PolicySettings).findOneBy({ id: 1 });
    if (!policy) throw new Error("policy_settings row (id = 1) is missing; run the seed");
    return policy;
  },
};
