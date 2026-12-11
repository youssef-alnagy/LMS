import "server-only";
import { BaseService, toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern } from "@/lib/database/search";
import { ValidationError } from "@/lib/http/errors";
import { makeExcerpt } from "@/features/books/server/books.mapper";
import type { z } from "zod";
import type { PaginatedResponse } from "@/types/api";
import type { CreateAuthorBody, listAuthorsQuery, UpdateAuthorBody } from "../authors.schemas";
import type { AuthorDto, AuthorListItem } from "../authors.types";
import { Author } from "./author.entity";

/** Only the name is required; the profile fields default to null. */
type NewAuthor = Pick<CreateAuthorBody, "name"> & Partial<CreateAuthorBody>;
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

    const counts = await bookCounts(rows.map((a) => a.id));
    return toPage(
      rows.map((a) => ({
        id: a.id,
        name: a.name,
        nationality: a.nationality,
        birthYear: a.birthYear,
        deathYear: a.deathYear,
        bookCount: counts.get(a.id) ?? 0,
        biographyExcerpt: makeExcerpt(a.biography),
      })),
      total,
      query.page,
      query.limit,
    );
  }

  async getAuthor(id: number): Promise<AuthorDto> {
    const author = await this.getById(id);
    return toAuthorDto(author, (await bookCounts([id])).get(id) ?? 0);
  }

  async createAuthor(body: NewAuthor): Promise<AuthorDto> {
    const author = await this.create({
      name: body.name,
      biography: body.biography ?? null,
      nationality: body.nationality ?? null,
      birthYear: body.birthYear ?? null,
      deathYear: body.deathYear ?? null,
      achievements: body.achievements ?? null,
    });
    return toAuthorDto(author, 0);
  }

  async updateAuthor(id: number, body: UpdateAuthorBody): Promise<AuthorDto> {
    const existing = await this.getById(id);
    // Only the sent fields change; the life years are re-checked against the stored ones.
    const patch: Partial<Omit<Author, "id" | "createdAt" | "updatedAt">> = {};
    if (body.name !== undefined) patch.name = body.name;
    if (body.biography !== undefined) patch.biography = body.biography;
    if (body.nationality !== undefined) patch.nationality = body.nationality;
    if (body.birthYear !== undefined) patch.birthYear = body.birthYear;
    if (body.deathYear !== undefined) patch.deathYear = body.deathYear;
    if (body.achievements !== undefined) patch.achievements = body.achievements;

    const birthYear = patch.birthYear !== undefined ? patch.birthYear : existing.birthYear;
    const deathYear = patch.deathYear !== undefined ? patch.deathYear : existing.deathYear;
    if (birthYear && deathYear && deathYear < birthYear) {
      throw new ValidationError([{ field: "deathYear", message: "authors.validation.deathBeforeBirth" }]);
    }
    const saved = await this.update(id, patch);
    return toAuthorDto(saved, (await bookCounts([id])).get(id) ?? 0);
  }
}

/** One grouped query (archived books count: they are still the author's works). */
async function bookCounts(authorIds: number[]): Promise<Map<number, number>> {
  const counts = new Map<number, number>();
  if (authorIds.length === 0) return counts;
  const raw: { author_id: number; count: number }[] = await (await getDataSource()).query(
    `SELECT author_id, COUNT(*)::int AS count FROM book_authors WHERE author_id = ANY($1::int[]) GROUP BY author_id`,
    [authorIds],
  );
  for (const row of raw) counts.set(Number(row.author_id), Number(row.count));
  return counts;
}

function toAuthorDto(author: Author, bookCount: number): AuthorDto {
  return {
    id: author.id,
    name: author.name,
    biography: author.biography,
    nationality: author.nationality,
    birthYear: author.birthYear,
    deathYear: author.deathYear,
    achievements: author.achievements,
    bookCount,
    createdAt: author.createdAt.toISOString(),
    updatedAt: author.updatedAt.toISOString(),
  };
}

export const authorsService = new AuthorsService();
