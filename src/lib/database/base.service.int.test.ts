import { beforeEach, describe, expect, it } from "vitest";
import { Language, UserRole, UserStatus } from "@/enums";
import { User } from "@/features/users/server/user.entity";
import { NotFoundError } from "@/lib/http/errors";
import { resetDatabase } from "../../../test/db";
import { BaseService } from "./base.service";
import { getDataSource } from "./database";
import { withTransaction } from "./transaction";

class TestUserService extends BaseService<User> {
  constructor() {
    super(User, "USER_NOT_FOUND");
  }
}
const service = new TestUserService();

function member(n: number) {
  return {
    fullName: `Member ${n}`,
    email: `m${n}@test.local`,
    passwordHash: "x",
    role: UserRole.MEMBER,
    status: UserStatus.ACTIVE,
    preferredLanguage: Language.EN,
  };
}

describe("BaseService + database", () => {
  beforeEach(resetDatabase);

  it("creates, finds, pages and updates", async () => {
    const created = await service.create(member(1));
    expect(created.id).toBe(1);
    for (let i = 2; i <= 5; i++) await service.create(member(i));

    const page = await service.findPage({ page: 2, limit: 2, order: { id: "ASC" } });
    expect(page).toMatchObject({ total: 5, page: 2, limit: 2, totalPages: 3 });
    expect(page.data.map((u) => u.id)).toEqual([3, 4]);

    const updated = await service.update(1, { phone: "0100" });
    expect(updated.phone).toBe("0100");
    await expect(service.getById(999)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rolls back a failed transaction and keeps one shared DataSource", async () => {
    await expect(
      withTransaction(async ({ manager }) => {
        await service.create(member(1), manager);
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect((await service.findPage({ page: 1, limit: 10 })).total).toBe(0);
    expect(await getDataSource()).toBe(await getDataSource());
  });

  it("runs afterCommit tasks only after a successful commit", async () => {
    const events: string[] = [];
    await withTransaction(async ({ manager, afterCommit }) => {
      afterCommit(() => {
        events.push("after");
      });
      await service.create(member(1), manager);
      events.push("work");
    });
    expect(events).toEqual(["work", "after"]);
  });
});
