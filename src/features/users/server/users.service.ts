import "server-only";
import type { DeepPartial, EntityManager } from "typeorm";
import { type Language, UserRole, UserStatus } from "@/enums";
import { hashPassword } from "@/lib/auth/password";
import { BaseService } from "@/lib/database/base.service";
import { repo } from "@/lib/database/database";
import { isUniqueViolation } from "@/lib/database/search";
import { ConflictError } from "@/lib/http/errors";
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

/** Fields of an account created by staff (members by Librarians, staff by Admins; D-04). */
export interface NewAccount {
  fullName: string;
  email: string;
  phone?: string | null;
  preferredLanguage: Language;
  password: string;
  role: UserRole;
  status: UserStatus;
}

class UsersService extends BaseService<User> {
  constructor() {
    super(User, "USER_NOT_FOUND");
  }

  /** Dashboard (Admin): active staff accounts per role. */
  async activeStaffCounts(): Promise<{ librarians: number; admins: number }> {
    const users = await repo(User);
    const [librarians, admins] = await Promise.all([
      users.countBy({ role: UserRole.LIBRARIAN, status: UserStatus.ACTIVE }),
      users.countBy({ role: UserRole.ADMIN, status: UserStatus.ACTIVE }),
    ]);
    return { librarians, admins };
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

  /** 409 EMAIL_TAKEN when another user (not `exceptId`) already has this (lower-cased) email. */
  async assertEmailFree(email: string, manager: EntityManager, exceptId?: number): Promise<void> {
    const query = manager.getRepository(User).createQueryBuilder("u").where("u.email = :email", { email });
    if (exceptId !== undefined) query.andWhere("u.id <> :exceptId", { exceptId });
    if ((await query.getCount()) > 0) throw new ConflictError("EMAIL_TAKEN");
  }

  /** Creates an account with a bcrypt-hashed password (pre-check plus the unique index for races). */
  async createAccount(input: NewAccount, manager: EntityManager): Promise<User> {
    await this.assertEmailFree(input.email, manager);
    const passwordHash = await hashPassword(input.password);
    const users = manager.getRepository(User);
    try {
      return await users.save(
        users.create({
          fullName: input.fullName,
          email: input.email,
          passwordHash,
          phone: input.phone ?? null,
          role: input.role,
          status: input.status,
          preferredLanguage: input.preferredLanguage,
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError("EMAIL_TAKEN");
      throw error;
    }
  }
}

export const usersService = new UsersService();
