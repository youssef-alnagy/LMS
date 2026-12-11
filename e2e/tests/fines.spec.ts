import { expect, test } from "../fixtures";
import { createBook, createMember, createUnpaidFine, issueLoan } from "../helpers/data";
import { esc, loose } from "../helpers/i18n";
import { confirmDialog, expectToast, rowAction, rowWith } from "../helpers/ui";

/** UC-12 (record a payment) and the admin-only waiver (FR-35), plus what fines mean for the member. */
test.describe("fines", () => {
  test("UC-12 a librarian records a cash payment and the fine leaves the unpaid list", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const fine = await createUnpaidFine(staff, member);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/fines?search=${encodeURIComponent(fine.book.title)}`));
    const row = rowWith(page, fine.book.title);
    await expect(row).toBeVisible();
    // A librarian can pay but never waive (FR-35).
    await expect(row.getByRole("button", { name: t("fines.waive.action") })).toHaveCount(0);
    await rowAction(page, t, row, t("fines.pay.action"));
    await confirmDialog(page, t("fines.pay.confirm"));
    await expectToast(page, loose(t("fines.pay.done", { amount: "§" })));
    await expect(row).toHaveCount(0);

    await page.goto(url(`/staff/fines?status=PAID&search=${encodeURIComponent(fine.book.title)}`));
    await expect(rowWith(page, fine.book.title).getByText(t("status.fine.PAID"))).toBeVisible();
  });

  test("UC-12 an admin waives a fine with a reason", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const fine = await createUnpaidFine(staff, member);
    const page = await pageAs("admin");
    await page.goto(url(`/staff/fines?search=${encodeURIComponent(fine.book.title)}`));
    const row = rowWith(page, fine.book.title);
    await expect(row).toBeVisible();
    await rowAction(page, t, row, t("fines.waive.action"));
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(new RegExp(`^${esc(t("fines.waive.reason"))}`)).fill("E2E goodwill waiver");
    await dialog.getByRole("button", { name: t("fines.waive.submit") }).click();
    await confirmDialog(page, t("fines.waive.confirm"));
    await expectToast(page, t("fines.waive.done"));
    await expect(row).toHaveCount(0);

    const fines = await staff.ok(staff.get<{ data: { status: string }[] }>(`/api/fines?memberId=${member.id}&status=WAIVED`));
    expect(fines.data).toHaveLength(1);
  });

  test("UC-12 a waiver needs a reason of at least three characters", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const fine = await createUnpaidFine(staff, await createMember(staff));
    const admin = await apiAs("admin");
    const bad = await admin.post(`/api/fines/${fine.id}/waive`, { reason: "x" });
    expect(bad.status).toBe(400);
    const ok = await admin.post(`/api/fines/${fine.id}/waive`, { reason: "valid reason" });
    expect(ok.status).toBe(200);
    expect((await admin.post(`/api/fines/${fine.id}/waive`, { reason: "again please" })).status).toBe(409);
  });

  test("UC-06 a member sees the unpaid fine and the borrowing block until it is paid (BR-07)", async ({ pageFor, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const fine = await createUnpaidFine(staff, member);
    const spare = await createBook(staff);

    const page = await pageFor(member);
    await page.goto(url("/my/fines"));
    await expect(page.getByText(t("fines.my.unpaidWarning"))).toBeVisible();
    await expect(rowWith(page, fine.book.title)).toBeVisible();

    const blocked = await staff.post<{ error: string }>("/api/loans", { memberId: member.id, bookId: spare.id });
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toBe("MEMBER_HAS_UNPAID_FINES");

    await staff.ok(staff.post(`/api/fines/${fine.id}/pay`));
    await page.reload();
    await expect(page.getByText(t("fines.my.noUnpaid"))).toBeVisible();
    await issueLoan(staff, member.id, spare);
  });

  test("UC-12 a fine is capped by the policy and equals days late × daily rate", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const policy = await staff.ok(staff.get<{ dailyFineRate: string; fineCap: string }>("/api/policies"));
    const fine = await createUnpaidFine(staff, await createMember(staff));
    const expected = Math.min(3 * Number(policy.dailyFineRate), Number(policy.fineCap));
    expect(Number(fine.amount)).toBeCloseTo(expected, 2);
  });

  test("table pattern: in the fines table the member and book links open their details pages", async ({ pageAs, apiAs, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const fine = await createUnpaidFine(staff, member);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/fines?search=${encodeURIComponent(fine.book.title)}`));
    await rowWith(page, fine.book.title).getByRole("link", { name: member.fullName }).click();
    await expect(page).toHaveURL(new RegExp(`/staff/members/${member.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: member.fullName })).toBeVisible();

    await page.goto(url(`/staff/fines?search=${encodeURIComponent(fine.book.title)}`));
    await rowWith(page, fine.book.title).getByRole("link", { name: fine.book.title }).click();
    await expect(page).toHaveURL(new RegExp(`/books/${fine.book.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: fine.book.title })).toBeVisible();
  });
});
