import "server-only";
import type { DeepPartial, EntityManager } from "typeorm";
import { BaseService } from "@/lib/database/base.service";
import { repo } from "@/lib/database/database";
import type { UpdateProfileBody } from "../users.schemas";
import type { UserProfile } from "../users.types";
import { toUserProfile } from "./user.mapper";
import { User } from "./user.entity";

interface FindByEmailOptions {
  manager?: EntityManager;
  /** Also select the password hash (hidden by default). */
  withPassword?: boolean;
  /** `SELECT … FOR UPDATE`; requires `manager` inside a transaction. */
  lock?: boolean;
}

class UsersService extends BaseService<User> {
  constructor() {
    super(User, "USER_NOT_FOUND");
  }

  async getProfile(id: number): Promise<UserProfile> {
    return toUserProfile(await this.getById(id));
  }

  /**
   * FR-20: members change only phone and preferred language. The schema is strict, and only
   * keys that were actually sent are applied (an omitted phone is left alone).
   */
  async updateProfile(id: number, body: UpdateProfileBody): Promise<UserProfile> {
    const patch: DeepPartial<User> = {};
    if (body.phone !== undefined) patch.phone = body.phone;
    if (body.preferredLanguage !== undefined) patch.preferredLanguage = body.preferredLanguage;
    return toUserProfile(await this.update(id, patch));
  }

  /** Email is stored lower-cased; callers pass the schema-normalised value. */
  async findByEmail(email: string, options: FindByEmailOptions = {}): Promise<User | null> {
    const query = (await repo(User, options.manager)).createQueryBuilder("u").where("u.email = :email", { email });
    if (options.withPassword) query.addSelect("u.passwordHash");
    if (options.lock && options.manager) query.setLock("pessimistic_write");
    return query.getOne();
  }

  async findByIdWithPassword(id: number, manager?: EntityManager): Promise<User | null> {
    return (await repo(User, manager)).createQueryBuilder("u").addSelect("u.passwordHash").where("u.id = :id", { id }).getOne();
  }

  /** Updates credentials/lockout columns directly (no entity merge, so it works with hidden columns). */
  async setAuthState(
    id: number,
    state: Partial<Pick<User, "passwordHash" | "failedLoginAttempts" | "lockedUntil">>,
    manager?: EntityManager,
  ): Promise<void> {
    await (await repo(User, manager)).update({ id }, state);
  }
}

export const usersService = new UsersService();
