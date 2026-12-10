import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { CreateReservationBody, ListReservationsQuery, MyReservationsQuery } from "../reservations.schemas";
import type { ReservationDto } from "../reservations.types";

export const reservationsApi = {
  create: endpoint<{ body: CreateReservationBody; response: ReservationDto }>("POST", "/reservations"),
  cancel: endpoint<{ params: { id: number }; response: ReservationDto }>("POST", "/reservations/:id/cancel"),
  list: endpoint<{ query: ListReservationsQuery; response: PaginatedResponse<ReservationDto> }>(
    "GET",
    "/reservations",
  ),
  mine: endpoint<{ query: MyReservationsQuery; response: PaginatedResponse<ReservationDto> }>(
    "GET",
    "/me/reservations",
  ),
  memberReservations: endpoint<{
    params: { id: number };
    query: MyReservationsQuery;
    response: PaginatedResponse<ReservationDto>;
  }>("GET", "/members/:id/reservations"),
};
