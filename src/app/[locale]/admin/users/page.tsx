import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "users", roles: [UserRole.ADMIN], returnTo: "/admin/users" });
