import "server-only";
import { BaseService, toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern } from "@/lib/database/search";
import type { z } from "zod";
import type { PaginatedResponse } from "@/types/api";
import type { CreateAuthorBody, listAuthorsQuery, UpdateAuthorBody } from "../authors.schemas";
import type { AuthorDto, AuthorListItem } from "../authors.types";
import { Author } from "./author.entity";

type AuthorListParams = Omit<z.output<typeof listAuthorsQuery>, "search"> & { search?: string | undefined };

/** FR-13: authors are added and edited by staff; there is no delete. */
class AuthorsService extends BaseService<Author> {
  constructor() {
    super(Author, "AUTHOR_NOT_FOUND");
  }

  async list(query: AuthorListParams): Promise<PaginatedResponse<AuthorListItem>> {
    const qb = (await this.repo()).createQueryBuilder("a");
    if (query.search) qb.where("a.name ILIKE :p", { p: containsPattern(query.search) });
    const total = await qb.getCount();
    const rows = await qb
      .orderBy("a.name", query.sortOrder ?? "ASC")
      .addOrderBy("a.id", "ASC")
      .offset((query.page - 1) * query.limit)
      .limit(query.limit)
      .getMany();

    // One grouped query for the page (archived books count: they are still the author's works).
    const counts = new Map<number, number>();
    if (rows.length > 0) {
      const raw: { author_id: number; count: number }[] = await (await getDataSource()).query(
        `SELECT author_id, COUNT(*)::int AS count FROM book_authors WHERE author_id = ANY($1::int[]) GROUP BY author_id`,
        [rows.map((a) => a.id)],
      );
      for (const row of raw) counts.set(Number(row.author_id), Number(row.count));
    }
    return toPage(
      rows.map((a) => ({ ...toAuthorDto(a), bookCount: counts.get(a.id) ?? 0 })),
      total,
      query.page,
      query.limit,
    );
  }

  async getAuthor(id: number): Promise<AuthorDto> {
    return toAuthorDto(await this.getById(id));
  }

  async createAuthor(body: CreateAuthorBody): Promise<AuthorDto> {
    return toAuthorDto(await this.create({ name: body.name, biography: body.biography ?? null }));
  }

  async updateAuthor(id: number, body: UpdateAuthorBody): Promise<AuthorDto> {
    const patch: Partial<Pick<Author, "name" | "biography">> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.biography !== undefined) patch.biography = body.biography;
    return toAuthorDto(await this.update(id, patch));
  }
}

function toAuthorDto(author: Author): AuthorDto {
  return { id: author.id, name: author.name, biography: author.biography };
}

export const authorsService = new AuthorsService();
