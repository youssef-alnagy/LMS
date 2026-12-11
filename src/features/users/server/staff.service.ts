import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { AuditAction, UserRole, UserStatus } from "@/enums";
import { auditLogService } from "@/features/audit-log/server/audit-log.service";
import { cancelOpenReservations } from "@/features/members/server/member-hooks";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern, isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import type {
  ChangeRoleBody,
  CreateStaffBody,
  ListUsersParams,
  StaffStatusBody,
  UpdateStaffBody,
} from "../staff.schemas";
import type { UserDetails, UserProfile } from "../users.types";
import { User } from "./user.entity";
import { toUserDetails, toUserProfile } from "./user.mapper";
import { usersService } from "./users.service";

const ID_TERM = /^\d{1,9}$/;

/** Locks and returns any user row (404 USER_NOT_FOUND). */
async function lockUser(id: number, manager: EntityManager): Promise<User> {
  const user = await manager
    .getRepository(User)
    .createQueryBuilder("u")
    // NO KEY UPDATE: serialises status changes but, unlike FOR UPDATE, does not block the
    // key-share lock a concurrent loan/fine insert takes on the user row (books → users deadlock).
    .setLock("for_no_key_update")
    .where("u.id = :id", { id })
    .getOne();
  if (!user) throw new NotFoundError("USER_NOT_FOUND");
  return user;
}

/**
 * Locks every ACTIVE admin row (`FOR UPDATE`) and returns their ids. Two concurrent demotions /
 * deactivations of the last two admins serialise here, so one of them sees the other's result
 * and gets LAST_ADMIN (D-33).
 */
async function lockActiveAdminIds(manager: EntityManager): Promise<number[]> {
  const admins = await manager
    .getRepository(User)
    .createQueryBuilder("u")
    .setLock("pessimistic_write")
    .select(["u.id"])
    .where("u.role = :role AND u.status = :status", { role: UserRole.ADMIN, status: UserStatus.ACTIVE })
    .orderBy("u.id", "ASC")
    .getMany();
  return admins.map((a) => a.id);
}

function applyUserFilters(qb: SelectQueryBuilder<User>, params: Pick<ListUsersParams, "search" | "role" | "status">): void {
  qb.where("1 = 1");
  if (params.role) qb.andWhere("u.role = :role", { role: params.role });
  if (params.status) qb.andWhere("u.status = :status", { status: params.status });
  if (params.search) {
    const clauses = ["u.fullName ILIKE :term", "u.email ILIKE :term"];
    if (ID_TERM.test(params.search)) {
      clauses.push("u.id = :idTerm");
      qb.setParameter("idTerm", Number(params.search));
    }
    qb.andWhere(`(${clauses.join(" OR ")})`, { term: containsPattern(params.search) });
  }
}

function applyUserSort(qb: SelectQueryBuilder<User>, params: Pick<ListUsersParams, "sortBy" | "sortOrder">): void {
  const sortBy = params.sortBy ?? "createdAt";
  const order = params.sortOrder ?? (sortBy === "createdAt" ? "DESC" : "ASC");
  qb.orderBy(sortBy === "fullName" ? "u.fullName" : sortBy === "role" ? "u.role" : "u.createdAt", order);
  qb.addOrderBy("u.id", "ASC");
}

/** Admin account management (FR-38, UC-13). Every route is Admin-only. */
class StaffService {
  /** All users of any role, so an Admin can find a member to promote. */
  async list(params: ListUsersParams): Promise<PaginatedResponse<UserProfile>> {
    const qb = (await getDataSource()).getRepository(User).createQueryBuilder("u");
    applyUserFilters(qb, params);
    const total = await qb.getCount();
    applyUserSort(qb, params);
    const users = await qb
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    return toPage(users.map(toUserProfile), total, params.page, params.limit);
  }

  /** Any account, whatever its role (404 USER_NOT_FOUND). */
  async get(id: number): Promise<UserDetails> {
    return toUserDetails(await usersService.getById(id));
  }

  /** D-04: ACTIVE immediately, password typed by the Admin. */
  async create(body: CreateStaffBody): Promise<UserProfile> {
    return withTransaction(async ({ manager }) =>
      toUserProfile(await usersService.createAccount({ ...body, status: UserStatus.ACTIVE }, manager)),
    );
  }

  /**
   * Edits the profile fields of a Librarian/Admin account (FR-38). Role, status and password are not
   * touched. Members are edited through the members feature, so a member id is 404 here. Only the
   * keys sent are applied (an omitted phone is unchanged; null clears it).
   */
  async update(id: number, body: UpdateStaffBody): Promise<UserProfile> {
    return withTransaction(async ({ manager }) => {
      const target = await lockUser(id, manager);
      if (target.role === UserRole.MEMBER) throw new NotFoundError("USER_NOT_FOUND");
      const patch: Partial<User> = {};
      if (body.fullName !== undefined) patch.fullName = body.fullName;
      if (body.phone !== undefined) patch.phone = body.phone;
      if (body.preferredLanguage !== undefined) patch.preferredLanguage = body.preferredLanguage;
      if (body.email !== undefined && body.email !== target.email) {
        await usersService.assertEmailFree(body.email, manager, id);
        patch.email = body.email;
      }
      try {
        return toUserProfile(await manager.getRepository(User).save(Object.assign(target, patch)));
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("EMAIL_TAKEN");
        throw error;
      }
    });
  }

  /**
   * D-33 / D-39. No self-change; demoting the last ACTIVE Admin is refused; an unchanged role is
   * a no-op (no audit row). Otherwise the change and its `ROLE_CHANGED` audit entry commit together.
   */
  async changeRole(actorId: number, targetId: number, body: ChangeRoleBody): Promise<UserProfile> {
    if (targetId === actorId) throw new ConflictError("CANNOT_CHANGE_OWN_ROLE");
    return withTransaction(async ({ manager }) => {
      const activeAdmins = await lockActiveAdminIds(manager);
      const target = await lockUser(targetId, manager);
      if (target.role === body.role) return toUserProfile(target);

      if (target.role === UserRole.ADMIN && activeAdmins.length === 1 && activeAdmins[0] === target.id) {
        throw new ConflictError("LAST_ADMIN");
      }
      const from = target.role;
      target.role = body.role;
      const saved = await manager.getRepository(User).save(target);
      await auditLogService.record(manager, {
        action: AuditAction.ROLE_CHANGED,
        actorId,
        entityType: "user",
        entityId: targetId,
        details: { from, to: body.role },
      });
      return toUserProfile(saved);
    });
  }

  /**
   * Activate / deactivate any account. Reactivating works from SUSPENDED, DEACTIVATED and PENDING;
   * an unchanged status is a no-op. Deactivating a member cancels their open reservations (D-32).
   */
  async setStatus(actorId: number, targetId: number, body: StaffStatusBody): Promise<UserProfile> {
    if (targetId === actorId && body.status === UserStatus.DEACTIVATED) {
      throw new ConflictError("CANNOT_DEACTIVATE_SELF");
    }
    return withTransaction(async ({ manager, afterCommit }) => {
      const activeAdmins = await lockActiveAdminIds(manager);
      const target = await lockUser(targetId, manager);
      if (target.status === body.status) return toUserProfile(target);

      if (
        body.status === UserStatus.DEACTIVATED &&
        target.role === UserRole.ADMIN &&
        activeAdmins.length === 1 &&
        activeAdmins[0] === target.id
      ) {
        throw new ConflictError("LAST_ADMIN");
      }
      target.status = body.status;
      const saved = await manager.getRepository(User).save(target);
      if (target.role === UserRole.MEMBER && body.status === UserStatus.DEACTIVATED) {
        await cancelOpenReservations(targetId, manager, afterCommit);
      }
      return toUserProfile(saved);
    });
  }
}

export const staffService = new StaffService();
