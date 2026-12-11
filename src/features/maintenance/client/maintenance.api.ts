import { endpoint } from "@/lib/api-client";
import type { MaintenanceResult } from "../maintenance.types";

export const maintenanceApi = {
  run: endpoint<{ response: MaintenanceResult }>("POST", "/admin/jobs/run"),
};
