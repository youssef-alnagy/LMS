import { STAFF_ROLES } from "@/enums";
import { placeholderPage } from "@/app/[locale]/_placeholder-page";

export default placeholderPage({ titleKey: "reservations", roles: STAFF_ROLES, returnTo: "/staff/reservations" });
