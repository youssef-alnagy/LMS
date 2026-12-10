import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "policies", roles: [UserRole.ADMIN], returnTo: "/admin/policies" });
