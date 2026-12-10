import { z } from "zod";
import { UserRole } from "@/enums";
import { reservationsService } from "@/features/reservations/server/reservations.service";
import { apiHandler } from "@/lib/http/api-handler";
import { idField } from "@/lib/validation/fields";

// FR-31: the owning Member only; staff get 403 (deliberate, API_DESIGN §8).
export const POST = apiHandler(
  { roles: [UserRole.MEMBER], params: z.object({ id: idField() }) },
  async ({ params: { id }, user }) => reservationsService.cancel(id, user),
);
