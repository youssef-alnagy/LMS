import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "categories", roles: [UserRole.ADMIN], returnTo: "/admin/categories" });
