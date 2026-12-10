import { UserRole } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "myFines", roles: [UserRole.MEMBER], returnTo: "/my/fines" });
