import { endpoint } from "@/lib/api-client";
import type { UpdatePolicyBody } from "../policies.schemas";
import type { PolicyDto } from "../policies.types";

export const policiesApi = {
  get: endpoint<{ response: PolicyDto }>("GET", "/policies"),
  update: endpoint<{ body: UpdatePolicyBody; response: PolicyDto }>("PUT", "/policies"),
};
