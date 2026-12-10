import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "notifications", roles: [UserRole.MEMBER], returnTo: "/my/notifications" });
