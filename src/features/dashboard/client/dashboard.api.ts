import { endpoint } from "@/lib/api-client";
import type { MemberDashboard, StaffDashboard } from "../dashboard.types";

export const dashboardApi = {
  staff: endpoint<{ response: StaffDashboard }>("GET", "/dashboard/staff"),
  member: endpoint<{ response: MemberDashboard }>("GET", "/dashboard/member"),
};
