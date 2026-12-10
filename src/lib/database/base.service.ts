import "server-only";
import type {
  DeepPartial,
  EntityManager,
  EntityTarget,
  FindOptionsOrder,
  FindOptionsRelations,
  FindOptionsWhere,
  Repository,
} from "typeorm";
import { NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import { repo } from "./database";

export interface PageOptions<T> {
  page: number;
  limit: number;
  where?: FindOptionsWhere<T> | FindOptionsWhere<T>[];
  order?: FindOptionsOrder<T>;
  relations?: FindOptionsRelations<T>;
}

/**
 * Small typed helper for genuinely repeated CRUD (ARCHITECTURE §6). Services extend it only
 * when it removes boilerplate; feature-specific rules stay in the feature service.
 * There is deliberately no generic delete: deleting is a business decision.
 */
export abstract class BaseService<T extends { id: number }> {
  protected constructor(
    protected readonly entity: EntityTarget<T>,
    private readonly notFoundCode: string = "NOT_FOUND",
  ) {}

  protected repo(manager?: EntityManager): Promise<Repository<T>> {
    return repo(this.entity, manager);
  }

  async findById(
    id: number,
    options: { manager?: EntityManager; relations?: FindOptionsRelations<T> } = {},
  ): Promise<T | null> {
    const repository = await this.repo(options.manager);
    return repository.findOne({ where: { id } as FindOptionsWhere<T>, relations: options.relations });
  }

  async getById(
    id: number,
    options: { manager?: EntityManager; relations?: FindOptionsRelations<T> } = {},
  ): Promise<T> {
    const found = await this.findById(id, options);
    if (!found) throw new NotFoundError(this.notFoundCode);
    return found;
  }

  async findPage(options: PageOptions<T>, manager?: EntityManager): Promise<PaginatedResponse<T>> {
    const repository = await this.repo(manager);
    const [data, total] = await repository.findAndCount({
      where: options.where,
      order: options.order,
      relations: options.relations,
      skip: (options.page - 1) * options.limit,
      take: options.limit,
    });
    return toPage(data, total, options.page, options.limit);
  }

  async create(data: DeepPartial<T>, manager?: EntityManager): Promise<T> {
    const repository = await this.repo(manager);
    return repository.save(repository.create(data));
  }

  async update(id: number, patch: DeepPartial<T>, manager?: EntityManager): Promise<T> {
    const repository = await this.repo(manager);
    const existing = await this.getById(id, { manager });
    return repository.save(repository.merge(existing, patch));
  }
}

export function toPage<T>(data: T[], total: number, page: number, limit: number): PaginatedResponse<T> {
  return { data, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
