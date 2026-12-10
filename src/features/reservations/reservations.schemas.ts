import { z } from "zod";
import { ReservationStatus, enumValues } from "@/enums";
import { idField, paginationQuery } from "@/lib/validation/fields";

/** Member reserves for themself; staff must pass memberId (S-18, UC-10 4a). */
export const createReservationSchema = z.object({
  bookId: idField(),
  memberId: idField().optional(),
});
export type CreateReservationBody = z.output<typeof createReservationSchema>;

export const listReservationsQuery = paginationQuery.extend({
  status: z.enum(enumValues(ReservationStatus)).optional(),
  bookId: idField().optional(),
  memberId: idField().optional(),
});
export type ListReservationsQuery = z.input<typeof listReservationsQuery>;
export type ListReservationsParams = z.output<typeof listReservationsQuery>;

export const myReservationsQuery = paginationQuery.extend({
  status: z.enum(enumValues(ReservationStatus)).optional(),
});
export type MyReservationsQuery = z.input<typeof myReservationsQuery>;
export type MyReservationsParams = z.output<typeof myReservationsQuery>;
