import { expect, test } from "../fixtures";
import { createBook, createMember, createUnpaidFine, issueLoan } from "../helpers/data";
import { backdateLoan } from "../helpers/db";
import { esc, loose } from "../helpers/i18n";
import { confirmDialog, expectToast, pickCombobox, rowAction, rowWith } from "../helpers/ui";

/** Staff circulation (UC-10, UC-11) and renewals (UC-05) beyond the happy paths in flows.spec.ts. */
test.describe("circulation", () => {
  test("UC-10 issue a book from the member details page", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await page.getByRole("button", { name: t("members.profile.actions.issue") }).click();

    const dialog = page.getByRole("dialog");
    // The member is preselected: only the book is chosen.
    await pickCombobox(page, dialog.getByRole("combobox", { name: t("circulation.issueDialog.bookLabel") }), book.title, book.title);
    await dialog.getByRole("button", { name: t("circulation.issueDialog.submit") }).click();
    await expect(dialog.getByText(t("circulation.issueDialog.receipt.title"))).toBeVisible();
    await dialog.getByRole("button", { name: t("common.close"), exact: true }).first().click();

    await expect(page.getByRole("row", { name: new RegExp(esc(book.title)) })).toBeVisible();
    await expect(page.getByRole("button", { name: t("members.profile.actions.return") })).toBeEnabled();
  });

  test("UC-10 the dialog blocks a member at the loan limit", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const policy = await staff.ok(staff.get<{ maxActiveLoans: number }>("/api/policies"));
    for (let i = 0; i < policy.maxActiveLoans; i++) await issueLoan(staff, member.id, await createBook(staff));
    const spare = await createBook(staff);

    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await page.getByRole("button", { name: t("members.profile.actions.issue") }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(loose(t("circulation.issueDialog.blocked.limit", { count: policy.maxActiveLoans, max: policy.maxActiveLoans })))).toBeVisible();
    await expect(dialog.getByRole("button", { name: t("circulation.issueDialog.submit") })).toBeDisabled();

    // The server enforces the same rule (BR-02) if the dialog is bypassed.
    const attempt = await staff.post("/api/loans", { memberId: member.id, bookId: spare.id });
    expect(attempt.status).toBe(409);
  });

  test("UC-10 the dialog blocks a member with unpaid fines (BR-07)", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    await createUnpaidFine(staff, member);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await page.getByRole("button", { name: t("members.profile.actions.issue") }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(loose(t("circulation.issueDialog.blocked.fines", { amount: "§" })))).toBeVisible();
    await expect(dialog.getByRole("button", { name: t("circulation.issueDialog.submit") })).toBeDisabled();
  });

  test("UC-10 only active members can borrow: a pending member cannot be issued to", async ({ pageAs, t, url }) => {
    const page = await pageAs("librarian");
    await page.goto(url("/staff/members?status=PENDING"));
    await page.getByRole("link", { name: "Youssef Adel" }).click();
    await expect(page.getByRole("button", { name: t("members.profile.actions.issue") })).toBeDisabled();
  });

  test("UC-10 the book picker lists only available books", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    const borrower = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    await issueLoan(staff, holder.id, book);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${borrower.id}`));
    await page.getByRole("button", { name: t("members.profile.actions.issue") }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: t("circulation.issueDialog.bookLabel") }).click();
    await page.keyboard.type(book.title);
    await expect(page.getByText(t("circulation.picker.bookEmpty"))).toBeVisible();
  });

  test("UC-11 staff return a loan from the loans table", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    await issueLoan(staff, member.id, book);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/loans?search=${encodeURIComponent(book.title)}`));
    const row = rowWith(page, book.title);
    await expect(row).toBeVisible();
    await rowAction(page, t, row, t("loans.return"));
    await confirmDialog(page, t("loans.returnConfirm"));
    await expect(row.getByText(t("status.loan.RETURNED"))).toBeVisible();
  });

  test("UC-11 an overdue loan is flagged and its return charges a fine", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    const loan = await issueLoan(staff, member.id, book);
    await backdateLoan(loan.id, 2);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/loans?search=${encodeURIComponent(book.title)}`));
    const row = rowWith(page, book.title);
    await expect(row.getByText(t("status.loan.OVERDUE"))).toBeVisible();
    await rowAction(page, t, row, t("loans.return"));
    await confirmDialog(page, t("loans.returnConfirm"));
    await expectToast(page, loose(t("loans.returnedWithFine", { title: book.title, amount: "§" })));
    const fines = await staff.ok(staff.get<{ data: unknown[] }>(`/api/fines?memberId=${member.id}`));
    expect(fines.data).toHaveLength(1);
  });

  test("UC-05 a member renews a loan from My loans", async ({ pageFor, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    const loan = await issueLoan(staff, member.id, book);
    const page = await pageFor(member);
    await page.goto(url("/my/loans"));
    const row = rowWith(page, book.title);
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: t("loans.renew") }).click();
    await confirmDialog(page, t("loans.renewConfirm"));
    await expectToast(page, loose(t("loans.renewed", { date: "§" })));
    const after = await staff.ok(staff.get<{ dueDate: string; renewalCount: number }>(`/api/loans/${loan.id}`));
    expect(after.renewalCount).toBe(1);
    expect(after.dueDate > loan.dueDate).toBe(true);
  });

  test("UC-05 renewal stops at the policy limit and when another member has reserved the book (BR-03, BR-04)", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const policy = await staff.ok(staff.get<{ maxRenewals: number }>("/api/policies"));
    const member = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    const loan = await issueLoan(staff, member.id, book);
    for (let i = 0; i < policy.maxRenewals; i++) await staff.ok(staff.post(`/api/loans/${loan.id}/renew`));
    const over = await staff.post<{ error: string }>(`/api/loans/${loan.id}/renew`);
    expect(over.status).toBe(409);
    expect(over.body.error).toBe("RENEWAL_LIMIT_REACHED");

    const other = await createMember(staff);
    const owner = await createMember(staff);
    const reserved = await createBook(staff, { copies: 1 });
    const second = await issueLoan(staff, owner.id, reserved);
    const reader = await apiAs("librarian");
    await reader.ok(reader.post("/api/reservations", { bookId: reserved.id, memberId: other.id }));
    const blocked = await staff.post<{ error: string }>(`/api/loans/${second.id}/renew`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error).toBe("BOOK_RESERVED_BY_OTHER");
  });

  test("table pattern: in the loans table the book and member links open their details pages", async ({ pageAs, apiAs, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    await issueLoan(staff, member.id, book);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/loans?search=${encodeURIComponent(book.title)}`));
    await rowWith(page, book.title).getByRole("link", { name: book.title }).click();
    await expect(page).toHaveURL(new RegExp(`/books/${book.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: book.title })).toBeVisible();

    await page.goto(url(`/staff/loans?search=${encodeURIComponent(book.title)}`));
    await rowWith(page, book.title).getByRole("link", { name: member.fullName }).click();
    await expect(page).toHaveURL(new RegExp(`/staff/members/${member.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: member.fullName })).toBeVisible();
  });
});
