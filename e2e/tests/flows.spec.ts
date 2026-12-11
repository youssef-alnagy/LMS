import { expect, test } from "../fixtures";
import { createBook, createMember, issueLoan } from "../helpers/data";
import { backdateLoan } from "../helpers/db";
import { esc } from "../helpers/i18n";
import { confirmDialog, pickCombobox } from "../helpers/ui";

/**
 * The three desk/member flows the library lives on, run in both languages (the `en` and `ar`
 * projects both include this file): issue (UC-10), return (UC-11) and reserve (UC-04).
 */
test.describe("core flows", () => {
  test("UC-10 issue a book from the staff dashboard", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    const page = await pageAs("librarian");
    await page.goto(url("/staff"));
    await page.getByRole("button", { name: t("dashboard.staff.actions.issue") }).click();

    const dialog = page.getByRole("dialog");
    await pickCombobox(page, dialog.getByRole("combobox", { name: t("circulation.issueDialog.memberLabel") }), member.fullName, member.fullName);
    await expect(dialog.getByRole("region", { name: t("circulation.issueDialog.eligibility.title") })).toBeVisible();
    await pickCombobox(page, dialog.getByRole("combobox", { name: t("circulation.issueDialog.bookLabel") }), book.title, book.title);
    await dialog.getByRole("button", { name: t("circulation.issueDialog.submit") }).click();

    await expect(dialog.getByText(t("circulation.issueDialog.receipt.title"))).toBeVisible();
    await expect(dialog.getByText(t("circulation.issueDialog.receipt.dueDate"))).toBeVisible();
    await expect(dialog.getByText(book.title)).toBeVisible();

    const loans = await staff.ok(staff.get<{ data: { book: { id: number } }[] }>(`/api/loans?memberId=${member.id}`));
    expect(loans.data.map((l) => l.book.id)).toContain(book.id);
  });

  test("UC-11 return a book from the staff dashboard", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    await issueLoan(staff, member.id, book);
    const page = await pageAs("librarian");
    await page.goto(url("/staff"));
    await page.getByRole("button", { name: t("dashboard.staff.actions.return") }).click();

    const dialog = page.getByRole("dialog");
    await pickCombobox(page, dialog.getByRole("combobox", { name: t("circulation.returnDialog.memberLabel") }), member.fullName, member.fullName);
    const row = dialog.getByRole("row", { name: new RegExp(esc(book.title)) });
    await row.getByRole("button", { name: t("circulation.returnDialog.returnAction") }).click();
    await expect(dialog.getByText(t("circulation.returnDialog.confirm.onTime"))).toBeVisible();
    await dialog.getByRole("button", { name: t("circulation.returnDialog.confirm.submit") }).click();

    await expect(dialog.getByText(t("circulation.returnDialog.result.title"))).toBeVisible();
    await expect(dialog.getByText(t("circulation.returnDialog.result.noFine"))).toBeVisible();
  });

  test("UC-11 a late return creates a fine that the dialog reports", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    const loan = await issueLoan(staff, member.id, book);
    await backdateLoan(loan.id, 3);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await page.getByRole("button", { name: t("members.profile.actions.return") }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("row", { name: new RegExp(esc(book.title)) }).getByRole("button", { name: t("circulation.returnDialog.returnAction") }).click();
    await expect(dialog.getByText(t("circulation.returnDialog.confirm.fineNotice"))).toBeVisible();
    await dialog.getByRole("button", { name: t("circulation.returnDialog.confirm.submit") }).click();
    await expect(dialog.getByText(t("circulation.returnDialog.result.title"))).toBeVisible();
    await expect(dialog.getByText(t("circulation.returnDialog.result.fine"))).toBeVisible();

    const fines = await staff.ok(staff.get<{ data: { status: string }[] }>(`/api/fines?memberId=${member.id}`));
    expect(fines.data).toHaveLength(1);
  });

  test("UC-04 a member reserves a book that is on loan, then cancels the reservation", async ({ pageFor, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    const reader = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    await issueLoan(staff, holder.id, book);

    const page = await pageFor(reader);
    await page.goto(url(`/books/${book.id}`));
    await expect(page.getByText(t("books.details.reserve.unavailableHint"))).toBeVisible();
    await page.getByRole("button", { name: t("books.details.reserve.button") }).click();
    await confirmDialog(page, t("books.details.reserve.confirm"));
    await expect(page.getByRole("button", { name: t("books.details.reserve.button") })).toHaveCount(0);
    // The page refreshes its server data after reserving; let that finish before navigating away
    // (Firefox and WebKit otherwise report the next navigation as interrupted).
    await page.waitForLoadState("networkidle");

    await page.goto(url("/my/reservations"));
    const row = page.getByRole("row", { name: new RegExp(esc(book.title)) });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: t("reservations.cancel") }).click();
    await confirmDialog(page, t("reservations.cancelConfirm"));
    await expect(row.getByText(t("status.reservation.CANCELLED"))).toBeVisible();
    await expect(row.getByRole("button", { name: t("reservations.cancel") })).toHaveCount(0);
  });
});
