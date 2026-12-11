import "server-only";
import type { EntityManager, SelectQueryBuilder } from "typeorm";
import { UserRole, UserStatus } from "@/enums";
import { PolicySettings } from "@/features/policies/server/policy-settings.entity";
import { User } from "@/features/users/server/user.entity";
import { toUserProfile } from "@/features/users/server/user.mapper";
import { usersService } from "@/features/users/server/users.service";
import type { UserProfile } from "@/features/users/users.types";
import { toPage } from "@/lib/database/base.service";
import { getDataSource } from "@/lib/database/database";
import { containsPattern, isUniqueViolation } from "@/lib/database/search";
import { withTransaction } from "@/lib/database/transaction";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import type { PaginatedResponse } from "@/types/api";
import type {
  CreateMemberBody,
  ListMembersParams,
  MemberLookupQuery,
  MemberStatusBody,
  UpdateMemberBody,
} from "../members.schemas";
import { canChangeMemberStatus, cancelsReservations } from "../members.rules";
import type { MemberDetails, MemberListItem, MemberLookupResult } from "../members.types";
import {
  cancelOpenReservations,
  loadMemberCounts,
  loadReadyReservations,
  loadReservationCounts,
} from "./member-hooks";

const NOT_FOUND = "MEMBER_NOT_FOUND";
/** Appendix A default; only used if the singleton policy row is missing (never in a seeded DB). */
const DEFAULT_MAX_ACTIVE_LOANS = 5;
/** Digits-only terms are member IDs; capped so the value always fits an int4 column. */
const ID_TERM = /^\d{1,9}$/;

async function executor(manager?: EntityManager): Promise<EntityManager> {
  return manager ?? (await getDataSource()).manager;
}

/** Locks and returns the MEMBER row (staff IDs are 404 here). */
async function lockMember(id: number, manager: EntityManager): Promise<User> {
  const member = await manager
    .getRepository(User)
    .createQueryBuilder("u")
    // NO KEY UPDATE: serialises status changes but, unlike FOR UPDATE, does not block the
    // key-share lock a concurrent loan/fine insert takes on the user row (books → users deadlock).
    .setLock("for_no_key_update")
    .where("u.id = :id AND u.role = :role", { id, role: UserRole.MEMBER })
    .getOne();
  if (!member) throw new NotFoundError(NOT_FOUND);
  return member;
}

function applyMemberFilters(qb: SelectQueryBuilder<User>, params: Pick<ListMembersParams, "search" | "status">): void {
  qb.where("u.role = :role", { role: UserRole.MEMBER });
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

function applyMemberSort(qb: SelectQueryBuilder<User>, params: Pick<ListMembersParams, "sortBy" | "sortOrder">): void {
  const sortBy = params.sortBy ?? "createdAt";
  const order = params.sortOrder ?? (sortBy === "fullName" ? "ASC" : "DESC");
  qb.orderBy(sortBy === "fullName" ? "u.fullName" : sortBy === "id" ? "u.id" : "u.createdAt", order);
  if (sortBy !== "id") qb.addOrderBy("u.id", "ASC");
}

class MembersService {
  /** FR-18. Newest first by default; search matches name, email or (digits) exact member ID. */
  async list(params: ListMembersParams): Promise<PaginatedResponse<MemberListItem>> {
    const qb = (await executor()).getRepository(User).createQueryBuilder("u");
    applyMemberFilters(qb, params);
    const total = await qb.getCount();
    applyMemberSort(qb, params);
    const members = await qb
      .offset((params.page - 1) * params.limit)
      .limit(params.limit)
      .getMany();
    const counts = await loadMemberCounts(members.map((m) => m.id)); // one batched call, no N+1
    return toPage(
      members.map((m) => ({
        ...toUserProfile(m),
        activeLoans: counts.get(m.id)?.activeLoans ?? 0,
        unpaidFinesTotal: counts.get(m.id)?.unpaidFinesTotal ?? "0.00",
      })),
      total,
      params.page,
      params.limit,
    );
  }

  /** UC-09 profile header: the profile plus summary counts. */
  async getById(id: number): Promise<MemberDetails> {
    const member = await this.findMember(id);
    const [counts, reservations] = await Promise.all([loadMemberCounts([id]), loadReservationCounts(id)]);
    return {
      ...toUserProfile(member),
      activeLoans: counts.get(id)?.activeLoans ?? 0,
      unpaidFinesTotal: counts.get(id)?.unpaidFinesTotal ?? "0.00",
      ...reservations,
    };
  }

  /** Cheap existence check for the member sub-resources added in Phases 7–8 (404 for staff IDs). */
  async assertMemberExists(id: number): Promise<void> {
    await this.findMember(id);
  }

  /** UC-10 step 2: digits → member ID, anything else → e-mail (case-insensitive). MEMBER only. */
  async lookup(query: MemberLookupQuery): Promise<MemberLookupResult> {
    const term = query.q.trim();
    const manager = await executor();
    const qb = manager.getRepository(User).createQueryBuilder("u").where("u.role = :role", { role: UserRole.MEMBER });
    if (/^\d+$/.test(term)) {
      if (!ID_TERM.test(term)) throw new NotFoundError(NOT_FOUND);
      qb.andWhere("u.id = :id", { id: Number(term) });
    } else {
      qb.andWhere("u.email = :email", { email: term.toLowerCase() });
    }
    const member = await qb.getOne();
    if (!member) throw new NotFoundError(NOT_FOUND);

    const [counts, readyReservations, policy] = await Promise.all([
      loadMemberCounts([member.id]),
      loadReadyReservations(member.id),
      manager.getRepository(PolicySettings).findOneBy({ id: 1 }),
    ]);
    return {
      member: toUserProfile(member),
      activeLoans: counts.get(member.id)?.activeLoans ?? 0,
      maxActiveLoans: policy?.maxActiveLoans ?? DEFAULT_MAX_ACTIVE_LOANS,
      unpaidFinesTotal: counts.get(member.id)?.unpaidFinesTotal ?? "0.00",
      readyReservations,
    };
  }

  /** FR-19 / D-04: created ACTIVE (verified at the desk) with a staff-typed initial password. */
  async create(body: CreateMemberBody): Promise<UserProfile> {
    return withTransaction(async ({ manager }) =>
      toUserProfile(
        await usersService.createAccount(
          { ...body, role: UserRole.MEMBER, status: UserStatus.ACTIVE },
          manager,
        ),
      ),
    );
  }

  /** Only the keys sent are applied (an omitted phone is unchanged; null clears it). */
  async update(id: number, body: UpdateMemberBody): Promise<UserProfile> {
    return withTransaction(async ({ manager }) => {
      const member = await lockMember(id, manager);
      const patch: Partial<User> = {};
      if (body.fullName !== undefined) patch.fullName = body.fullName;
      if (body.phone !== undefined) patch.phone = body.phone;
      if (body.preferredLanguage !== undefined) patch.preferredLanguage = body.preferredLanguage;
      if (body.email !== undefined && body.email !== member.email) {
        await usersService.assertEmailFree(body.email, manager, id);
        patch.email = body.email;
      }
      try {
        return toUserProfile(await manager.getRepository(User).save(Object.assign(member, patch)));
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError("EMAIL_TAKEN");
        throw error;
      }
    });
  }

  /**
   * Activate / suspend / deactivate (UC-09, D-39). The user row is locked, so concurrent changes
   * serialise. Takes effect on the member's very next request because `resolveSession` re-reads
   * the status. Suspending/deactivating also cancels open reservations in the same transaction.
   */
  async setStatus(id: number, body: MemberStatusBody): Promise<UserProfile> {
    return withTransaction(async ({ manager, afterCommit }) => {
      const member = await lockMember(id, manager);
      if (!canChangeMemberStatus(member.status, body.status)) {
        throw new ConflictError("INVALID_STATUS_TRANSITION", { from: member.status, to: body.status });
      }
      member.status = body.status;
      const saved = await manager.getRepository(User).save(member);
      if (cancelsReservations(body.status)) await cancelOpenReservations(id, manager, afterCommit);
      return toUserProfile(saved);
    });
  }

  /** Dashboard: members waiting for approval, counted in full and the `limit` oldest registrations listed. */
  async pendingSummary(limit: number): Promise<{ count: number; members: UserProfile[] }> {
    const qb = (await executor())
      .getRepository(User)
      .createQueryBuilder("u")
      .where("u.role = :role AND u.status = :status", { role: UserRole.MEMBER, status: UserStatus.PENDING });
    const count = await qb.getCount();
    const members = await qb.orderBy("u.createdAt", "ASC").addOrderBy("u.id", "ASC").limit(limit).getMany();
    return { count, members: members.map(toUserProfile) };
  }

  /** Dashboard: members who can borrow right now (ACTIVE). */
  async activeCount(): Promise<number> {
    return (await executor()).getRepository(User).countBy({ role: UserRole.MEMBER, status: UserStatus.ACTIVE });
  }

  private async findMember(id: number): Promise<User> {
    const member = await (await executor())
      .getRepository(User)
      .findOneBy({ id, role: UserRole.MEMBER });
    if (!member) throw new NotFoundError(NOT_FOUND);
    return member;
  }
}

export const membersService = new MembersService();
