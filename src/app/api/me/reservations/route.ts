import { UserRole } from "@/enums";
import { myReservationsQuery } from "@/features/reservations/reservations.schemas";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { apiHandler } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: [UserRole.MEMBER], query: myReservationsQuery }, async ({ query, user }) =>
  reservationsService.listForMember(user.id, query),
);
