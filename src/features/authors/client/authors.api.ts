import { endpoint } from "@/lib/api-client";
import type { PaginatedResponse } from "@/types/api";
import type { CreateAuthorBody, ListAuthorsQuery, UpdateAuthorBody } from "../authors.schemas";
import type { AuthorDto, AuthorListItem } from "../authors.types";

export const authorsApi = {
  list: endpoint<{ query: ListAuthorsQuery; response: PaginatedResponse<AuthorListItem> }>("GET", "/authors"),
  get: endpoint<{ params: { id: number }; response: AuthorDto }>("GET", "/authors/:id"),
  create: endpoint<{ body: CreateAuthorBody; response: AuthorDto }>("POST", "/authors"),
  update: endpoint<{ params: { id: number }; body: UpdateAuthorBody; response: AuthorDto }>("PATCH", "/authors/:id"),
};
