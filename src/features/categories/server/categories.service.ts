import "server-only";
import type { EntityManager } from "typeorm";
import { BaseService, toPage } from "@/lib/database/base.service";
import { getDataSource, repo } from "@/lib/database/database";
import { containsPattern, isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { z } from "zod";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreateCategoryBody,
  listCategoriesQuery,
  UpdateCategoryBody,
} from "../categories.schemas";
import type { CategoryDto } from "../categories.types";
import { Category } from "./category.entity";

type CategoryListParams = Omit<z.output<typeof listCategoriesQuery>, "search"> & {
  search?: string | undefined;
};

class CategoriesService extends BaseService<Category> {
  constructor() {
    super(Category, "CATEGORY_NOT_FOUND");
  }

  /** FR-12 / FR-15: public list with book counts (archived books included). Sorted by name. */
  async list(query: CategoryListParams): Promise<PaginatedResponse<CategoryDto>> {
    const categories = await this.repo();
    const qb = categories.createQueryBuilder("c");
    if (query.search) qb.where("c.name ILIKE :p", { p: containsPattern(query.search) });
    const total = await qb.getCount();
    const rows = await qb
      .orderBy("c.name", query.sortOrder ?? "ASC")
      .addOrderBy("c.id", "ASC")
      .offset((query.page - 1) * query.limit)
      .limit(query.limit)
      .getMany();
    const counts = await this.bookCounts(rows.map((c) => c.id));
    return toPage(
      rows.map((c) => toCategoryDto(c, counts.get(c.id) ?? 0)),
      total,
      query.page,
      query.limit,
    );
  }

  /** One category with its book count (details and edit pages). */
  async getCategory(id: number): Promise<CategoryDto> {
    const category = await this.getById(id);
    return toCategoryDto(category, (await this.bookCounts([id])).get(id) ?? 0);
  }

  async createCategory(body: CreateCategoryBody): Promise<CategoryDto> {
    return withTransaction(async ({ manager }) => {
      await this.assertNameFree(body.name, undefined, manager);
      const repository = manager.getRepository(Category);
      try {
        const saved = await repository.save(
          repository.create({ name: body.name, description: body.description ?? null }),
        );
        return toCategoryDto(saved, 0);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("CATEGORY_NAME_TAKEN");
        throw error;
      }
    });
  }

  async updateCategory(id: number, body: UpdateCategoryBody): Promise<CategoryDto> {
    return withTransaction(async ({ manager }) => {
      const existing = await this.getById(id, { manager });
      if (body.name !== undefined) await this.assertNameFree(body.name, id, manager);
      if (body.name !== undefined) existing.name = body.name;
      if (body.description !== undefined) existing.description = body.description;
      try {
        const saved = await manager.getRepository(Category).save(existing);
        return toCategoryDto(saved, (await this.bookCounts([id], manager)).get(id) ?? 0);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("CATEGORY_NAME_TAKEN");
        throw error;
      }
    });
  }

  /** FR-12 / D-33: refused while any book (archived included) uses the category. */
  async remove(id: number): Promise<void> {
    await withTransaction(async ({ manager }) => {
      // Lock the row first; the RESTRICT foreign key is the final guard against a racing book insert.
      const locked = await manager
        .getRepository(Category)
        .createQueryBuilder("c")
        .setLock("pessimistic_write")
        .where("c.id = :id", { id })
        .getOne();
      if (!locked) throw new NotFoundError("CATEGORY_NOT_FOUND");
      if (((await this.bookCounts([id], manager)).get(id) ?? 0) > 0)
        throw new ConflictError("CATEGORY_IN_USE");
      try {
        await manager.getRepository(Category).delete({ id });
      } catch (error) {
        if ((error as { driverError?: { code?: string } }).driverError?.code === "23503") {
          throw new ConflictError("CATEGORY_IN_USE");
        }
        throw error;
      }
    });
  }

  private async assertNameFree(
    name: string,
    exceptId: number | undefined,
    manager: EntityManager,
  ): Promise<void> {
    const qb = (await repo(Category, manager))
      .createQueryBuilder("c")
      .where("LOWER(c.name) = LOWER(:name)", { name });
    if (exceptId !== undefined) qb.andWhere("c.id <> :exceptId", { exceptId });
    if (await qb.getExists()) throw new ConflictError("CATEGORY_NAME_TAKEN");
  }

  /** category id -> number of books (archived included) in one grouped query. */
  private async bookCounts(ids: number[], manager?: EntityManager): Promise<Map<number, number>> {
    const result = new Map<number, number>();
    if (ids.length === 0) return result;
    const executor = manager ?? (await getDataSource());
    const rows: { category_id: number; count: number }[] = await executor.query(
      `SELECT category_id, COUNT(*)::int AS count FROM books WHERE category_id = ANY($1::int[]) GROUP BY category_id`,
      [ids],
    );
    for (const row of rows) result.set(Number(row.category_id), Number(row.count));
    return result;
  }
}

function toCategoryDto(category: Category, bookCount: number): CategoryDto {
  return { id: category.id, name: category.name, description: category.description, bookCount };
}

export const categoriesService = new CategoriesService();
