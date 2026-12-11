import { beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/features/users/server/user.entity";
import { repo } from "@/lib/database/database";
import { createMember, seedPolicy } from "../../../../test/circulation";
import { resetDatabase } from "../../../../test/db";
import { myNotificationsQuery } from "../notifications.schemas";
import { Notification } from "./notification.entity";
import { notificationsService } from "./notifications.service";

vi.mock("@/lib/email/mailer", () => ({ sendEmail: vi.fn(async () => true) }));

let alice: User;
let bob: User;

async function add(user: User, message: string, isRead = false) {
  const notifications = await repo(Notification);
  return notifications.save(notifications.create({ userId: user.id, type: "LOAN_ISSUED", message, link: "/my/loans", isRead }));
}
const list = (user: User, q: Record<string, unknown> = {}) => notificationsService.list(user.id, myNotificationsQuery.parse(q));

beforeEach(async () => {
  await resetDatabase();
  await seedPolicy();
  alice = await createMember({ email: "alice@test.local" });
  bob = await createMember({ email: "bob@test.local" });
});

describe("notifications inbox", () => {
  it("lists only the caller's notifications, newest first, with paging and unreadOnly", async () => {
    const a1 = await add(alice, "one");
    const a2 = await add(alice, "two", true);
    const a3 = await add(alice, "three");
    await add(bob, "bob's");

    const all = await list(alice);
    expect(all).toMatchObject({ total: 3, page: 1, limit: 20, totalPages: 1 });
    expect(all.data.map((n) => n.id)).toEqual([a3.id, a2.id, a1.id]);
    expect(all.data[0]).toMatchObject({ type: "LOAN_ISSUED", message: "three", link: "/my/loans", isRead: false });
    expect(typeof all.data[0]?.createdAt).toBe("string");

    expect((await list(alice, { unreadOnly: "true" })).data.map((n) => n.id)).toEqual([a3.id, a1.id]);
    expect((await list(alice, { unreadOnly: "false" })).total).toBe(3);
    expect((await list(alice, { limit: 2, page: 2 })).data.map((n) => n.id)).toEqual([a1.id]);
  });

  it("counts unread per user", async () => {
    await add(alice, "one");
    await add(alice, "two", true);
    await add(bob, "bob's");
    expect(await notificationsService.unreadCount(alice.id)).toBe(1);
    expect(await notificationsService.unreadCount(bob.id)).toBe(1);
  });

  it("marks one read idempotently; another user's or a missing id is 404 and untouched", async () => {
    const mine = await add(alice, "mine");
    const theirs = await add(bob, "theirs");
    await notificationsService.markRead(alice.id, mine.id);
    await notificationsService.markRead(alice.id, mine.id);
    expect((await (await repo(Notification)).findOneByOrFail({ id: mine.id })).isRead).toBe(true);

    await expect(notificationsService.markRead(alice.id, theirs.id)).rejects.toMatchObject({ statusCode: 404, code: "NOTIFICATION_NOT_FOUND" });
    await expect(notificationsService.markRead(alice.id, 99999)).rejects.toMatchObject({ statusCode: 404, code: "NOTIFICATION_NOT_FOUND" });
    expect((await (await repo(Notification)).findOneByOrFail({ id: theirs.id })).isRead).toBe(false);
  });

  it("read-all marks only the caller's notifications", async () => {
    await add(alice, "one");
    await add(alice, "two");
    await add(bob, "bob's");
    await notificationsService.markAllRead(alice.id);
    expect(await notificationsService.unreadCount(alice.id)).toBe(0);
    expect(await notificationsService.unreadCount(bob.id)).toBe(1);
    await notificationsService.markAllRead(alice.id); // idempotent
  });
});
