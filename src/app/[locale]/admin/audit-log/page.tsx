import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "auditLog", roles: [UserRole.ADMIN], returnTo: "/admin/audit-log" });
