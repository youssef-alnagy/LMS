import { STAFF_ROLES } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "loans", roles: STAFF_ROLES, returnTo: "/staff/loans" });
