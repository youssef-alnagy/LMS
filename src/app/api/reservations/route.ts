import { STAFF_ROLES, UserRole } from "@/enums";
import { createReservationSchema, listReservationsQuery } from "@/features/reservations/reservations.schemas";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { apiHandler, created } from "@/lib/http/api-handler";

export const GET = apiHandler({ roles: STAFF_ROLES, query: listReservationsQuery }, async ({ query }) =>
  reservationsService.list(query),
);

// Member (self) or Staff on behalf of a member (S-18).
export const POST = apiHandler(
  { roles: [UserRole.MEMBER, ...STAFF_ROLES], body: createReservationSchema },
  async ({ body, user }) => created(await reservationsService.create(user, body)),
);
