import { z } from "zod";
import { STAFF_ROLES } from "@/enums";
import { myReservationsQuery } from "@/features/reservations/reservations.schemas";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { membersService } from "@/features/members/server/members.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

export const GET = apiHandler(
  { roles: STAFF_ROLES, params: z.object({ id: idField() }), query: myReservationsQuery },
  async ({ params: { id }, query }) => {
    await membersService.assertMemberExists(id);
    return reservationsService.listForMember(id, query);
  },
);
