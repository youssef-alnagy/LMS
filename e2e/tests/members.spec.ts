import { expect, test } from "../fixtures";
import { createBook, createMember, createUnpaidFine, issueLoan, PASSWORD, registerPending, uid } from "../helpers/data";
import { esc } from "../helpers/i18n";
import { confirmDialog, expectToast, rowAction, rowWith, searchTable, uiLogin } from "../helpers/ui";

/** UC-09 (manage members), UC-06 (view a member's loans, reservations and fines) and the members table. */
test.describe("members", () => {
  test("UC-09 staff add a member at the desk, who can sign in straight away", async ({ pageAs, page: guest, t, url }) => {
    const id = uid();
    const name = `Desk Member ${id}`;
    const email = `e2e.desk.${id}@library.local`;
    const page = await pageAs("librarian");
    await page.goto(url("/staff/members/new"));
    await page.getByLabel(new RegExp(`^${esc(t("members.form.fullName"))}`)).fill(name);
    await page.getByLabel(new RegExp(`^${esc(t("members.form.email"))}`)).fill(email);
    await page.getByLabel(new RegExp(`^${esc(t("members.form.password"))}`)).fill(PASSWORD);
    await page.getByRole("button", { name: t("common.create") }).click();
    await expectToast(page, t("members.created"));
    await expect(page).toHaveURL(/\/staff\/members\/\d+$/);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await uiLogin(guest, t, url, email, PASSWORD);
    await expect(guest).toHaveURL(/\/my$/);
  });

  test("UC-09 the member form validates required fields and duplicate emails", async ({ pageAs, apiAs, t, url }) => {
    const existing = await createMember(await apiAs("librarian"));
    const page = await pageAs("librarian");
    await page.goto(url("/staff/members/new"));
    await page.getByRole("button", { name: t("common.create") }).click();
    await expect(page.getByText(t("validation.required")).first()).toBeVisible();
    await page.getByLabel(new RegExp(`^${esc(t("members.form.fullName"))}`)).fill("Duplicate Person");
    await page.getByLabel(new RegExp(`^${esc(t("members.form.email"))}`)).fill(existing.email);
    await page.getByLabel(new RegExp(`^${esc(t("members.form.password"))}`)).fill(PASSWORD);
    await page.getByRole("button", { name: t("common.create") }).click();
    await expect(page.getByText(t("errors.EMAIL_TAKEN")).first()).toBeVisible();
  });

  test("UC-09 staff edit a member's contact details", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}/edit`));
    const renamed = `${member.fullName} Renamed`;
    await page.getByLabel(new RegExp(`^${esc(t("members.form.fullName"))}`)).fill(renamed);
    await page.getByLabel(new RegExp(`^${esc(t("members.form.phone"))}`)).fill("01012345678");
    await page.getByRole("button", { name: t("common.update") }).click();
    await expectToast(page, t("members.updated"));
    await page.goto(url(`/staff/members/${member.id}`));
    await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
  });

  test("UC-09 suspend (with confirmation) blocks sign-in and cancels reservations, reactivate restores it", async ({ pageAs, page: guest, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const holder = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    await issueLoan(staff, holder.id, book);
    await staff.ok(staff.post("/api/reservations", { bookId: book.id, memberId: member.id }));

    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await page.getByRole("button", { name: t("members.statusActions.suspend.label") }).click();
    // The confirmation names the consequence, and cancelling it changes nothing.
    await expect(page.getByRole("alertdialog")).toContainText(member.fullName);
    await page.getByRole("alertdialog").getByRole("button", { name: t("dialog.cancel") }).click();
    await expect(page.getByRole("button", { name: t("members.statusActions.suspend.label") })).toBeVisible();

    await page.getByRole("button", { name: t("members.statusActions.suspend.label") }).click();
    await confirmDialog(page, t("members.statusActions.suspend.confirm"));
    await expectToast(page, t("members.statusActions.suspend.success"));
    await expect(page.getByText(t("status.user.SUSPENDED")).first()).toBeVisible();

    await uiLogin(guest, t, url, member.email, member.password);
    await expect(guest.getByText(t("errors.ACCOUNT_SUSPENDED"))).toBeVisible();
    const reservations = await staff.ok(staff.get<{ data: { status: string }[] }>(`/api/reservations?memberId=${member.id}&status=CANCELLED`));
    expect(reservations.data).toHaveLength(1);

    await page.getByRole("button", { name: t("members.statusActions.reactivate.label") }).click();
    await confirmDialog(page, t("members.statusActions.reactivate.confirm"));
    await expectToast(page, t("members.statusActions.reactivate.success"));
    await uiLogin(guest, t, url, member.email, member.password);
    await expect(guest).toHaveURL(/\/my$/);
  });

  test("UC-09 a pending registration is approved from the members list", async ({ pageAs, page: guest, playwright, t, url }) => {
    const pending = await registerPending(playwright);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members?status=PENDING&search=${encodeURIComponent(pending.email)}`));
    const row = rowWith(page, pending.email);
    await expect(row).toBeVisible();
    await rowAction(page, t, row, t("members.statusActions.approve.label"));
    await confirmDialog(page, t("members.statusActions.approve.confirm"));
    await expectToast(page, t("members.statusActions.approve.success"));
    await uiLogin(guest, t, url, pending.email, pending.password);
    await expect(guest).toHaveURL(/\/my$/);
  });

  test("UC-09 a registration can be rejected", async ({ pageAs, playwright, t, url }) => {
    const pending = await registerPending(playwright);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${pending.id}`));
    await page.getByRole("button", { name: t("members.statusActions.reject.label") }).click();
    await confirmDialog(page, t("members.statusActions.reject.confirm"));
    await expectToast(page, t("members.statusActions.reject.success"));
  });

  test("UC-06 a member record shows current loans, history, reservations and fines", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const open = await createBook(staff);
    await issueLoan(staff, member.id, open);
    const fine = await createUnpaidFine(staff, member);
    const page = await pageAs("librarian");
    await page.goto(url(`/staff/members/${member.id}`));
    await expect(rowWith(page, open.title)).toBeVisible();
    await page.getByRole("tab", { name: t("members.profile.tabs.loanHistory") }).click();
    await expect(rowWith(page, fine.book.title)).toBeVisible();
    await page.getByRole("tab", { name: t("members.profile.tabs.reservations") }).click();
    await expect(page.getByText(t("reservations.member.emptyTitle"), { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: t("members.profile.tabs.fines") }).click();
    await expect(rowWith(page, fine.book.title)).toBeVisible();
    await expect(page.getByText(t("members.profile.summary.unpaidFines"))).toBeVisible();
  });

  test("table pattern: members search narrows rows, the name opens the profile, Actions column present", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    await createMember(staff);
    const page = await pageAs("librarian");
    await page.goto(url("/staff/members"));
    await expect(page.getByRole("columnheader", { name: t("table.actions") })).toBeVisible();
    const rowsBefore = await page.getByRole("row").count();
    await searchTable(page, t, member.email);
    await expect(page.getByRole("row")).toHaveCount(2); // header + the one match
    expect(rowsBefore).toBeGreaterThan(2);
    await page.getByRole("link", { name: member.fullName }).click();
    await expect(page).toHaveURL(new RegExp(`/staff/members/${member.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: member.fullName })).toBeVisible();
  });

  test("table pattern: sorting by name reverses the order", async ({ pageAs, apiAs, url }) => {
    // Other tests create members in parallel, so compare each page with the server's order instead of
    // assuming every member fits on one page.
    const staff = await apiAs("librarian");
    const firstBy = async (order: "ASC" | "DESC") =>
      (await staff.ok(staff.get<{ data: { fullName: string }[] }>(`/api/members?sortBy=fullName&sortOrder=${order}&limit=1`)))
        .data[0]!.fullName;
    const page = await pageAs("librarian");
    const names = async () => page.getByRole("row").filter({ has: page.getByRole("link") }).getByRole("link").allInnerTexts();
    await page.goto(url("/staff/members?sortBy=fullName&sortOrder=DESC"));
    await expect.poll(async () => (await names())[0]).toBe(await firstBy("DESC"));
    await page.goto(url("/staff/members?sortBy=fullName&sortOrder=ASC"));
    await expect.poll(async () => (await names()).length).toBeGreaterThan(1);
    expect((await names())[0]).not.toBe(await firstBy("DESC"));
  });
});
