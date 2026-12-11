import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { ListFinesQuery, MyFinesQuery, WaiveFineBody } from "../fines.schemas";
import type { FineDto, MyFinesResponse } from "../fines.types";

export const finesApi = {
  list: endpoint<{ query: ListFinesQuery; response: PaginatedResponse<FineDto> }>("GET", "/fines"),
  mine: endpoint<{ query: MyFinesQuery; response: MyFinesResponse }>("GET", "/me/fines"),
  memberFines: endpoint<{ params: { id: number }; query: MyFinesQuery; response: PaginatedResponse<FineDto> }>(
    "GET",
    "/members/:id/fines",
  ),
  pay: endpoint<{ params: { id: number }; response: FineDto }>("POST", "/fines/:id/pay"),
  waive: endpoint<{ params: { id: number }; body: WaiveFineBody; response: FineDto }>("POST", "/fines/:id/waive"),
};
