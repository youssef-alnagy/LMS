import { expect, test } from "../fixtures";
import { createBook, createMember, issueLoan, PASSWORD, uid } from "../helpers/data";
import { esc } from "../helpers/i18n";
import { chooseSelect, confirmDialog, expectToast, rowAction, rowWith, searchTable, uiLogin } from "../helpers/ui";

const today = () => new Date().toISOString().slice(0, 10);
const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Administration: staff accounts and roles (UC-13), reports (UC-15), policies and the audit log (UC-16). */
test.describe("administration", () => {
  test("UC-13 an admin creates a librarian account that can sign in to the staff area", async ({ pageAs, page: guest, t, url }) => {
    const id = uid();
    const name = `Staff ${id}`;
    const email = `e2e.staff.${id}@library.local`;
    const page = await pageAs("admin");
    await page.goto(url("/admin/users/new"));
    await page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.fullName"))}`)).fill(name);
    await page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.email"))}`)).fill(email);
    await chooseSelect(page, page.getByRole("combobox", { name: new RegExp(`^${esc(t("staffAccounts.form.role"))}`) }), t("roles.LIBRARIAN"));
    await page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.password"))}`)).fill(PASSWORD);
    await page.getByRole("button", { name: t("common.create") }).click();
    await expectToast(page, t("staffAccounts.created"));

    await uiLogin(guest, t, url, email, PASSWORD);
    await expect(guest).toHaveURL(/\/staff$/);
  });

  test("UC-13 an admin edits a staff account with the same form, on pages (no role or password field)", async ({ pageAs, apiAs, t, url }) => {
    const id = uid();
    const email = `e2e.edit.${id}@library.local`;
    const admin = await apiAs("admin");
    const account = await admin.ok(
      admin.post<{ id: number }>("/api/users", {
        fullName: `Staff ${id}`,
        email,
        preferredLanguage: "en",
        password: PASSWORD,
        role: "LIBRARIAN",
      }),
    );
    const page = await pageAs("admin");
    await page.goto(url(`/admin/users/${account.id}`));
    await page.getByRole("link", { name: t("common.edit") }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/users/${account.id}/edit$`));

    const nameField = page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.fullName"))}`));
    await expect(nameField).toHaveValue(`Staff ${id}`);
    await expect(page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.email"))}`))).toHaveValue(email);
    await expect(page.getByRole("combobox", { name: new RegExp(`^${esc(t("staffAccounts.form.role"))}`) })).toHaveCount(0);
    await expect(page.getByLabel(new RegExp(`^${esc(t("staffAccounts.form.password"))}`))).toHaveCount(0);

    const renamed = `Renamed ${id}`;
    await nameField.fill(renamed);
    await page.getByRole("button", { name: t("common.update") }).click();
    await expectToast(page, t("staffAccounts.updated"));
    await expect(page).toHaveURL(new RegExp(`/admin/users/${account.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });

  test("UC-13 changing a role asks for confirmation and applies from the next request", async ({ pageAs, page: guest, apiAs, t, url }) => {
    const member = await createMember(await apiAs("librarian"));
    const page = await pageAs("admin");
    await page.goto(url(`/admin/users?search=${encodeURIComponent(member.email)}`));
    const row = rowWith(page, member.email);
    await rowAction(page, t, row, t("staffAccounts.changeRole"));
    const dialog = page.getByRole("dialog");
    await chooseSelect(page, dialog.getByRole("combobox"), t("roles.LIBRARIAN"));
    await dialog.getByRole("button", { name: t("staffAccounts.changeRoleSubmit") }).click();
    await confirmDialog(page, t("staffAccounts.changeRoleConfirm"));
    await expectToast(page, t("staffAccounts.roleChanged"));
    await expect(rowWith(page, member.email)).toContainText(t("roles.LIBRARIAN"));

    await uiLogin(guest, t, url, member.email, member.password);
    await expect(guest).toHaveURL(/\/staff$/);
  });

  test("UC-13 deactivating an account blocks sign-in, activating restores it", async ({ pageAs, page: guest, apiAs, t, url }) => {
    const member = await createMember(await apiAs("librarian"));
    const page = await pageAs("admin");
    await page.goto(url(`/admin/users?search=${encodeURIComponent(member.email)}`));
    await rowAction(page, t, rowWith(page, member.email), t("staffAccounts.deactivate"));
    await confirmDialog(page, t("staffAccounts.deactivateConfirm"));
    await expectToast(page, t("staffAccounts.deactivated"));
    await uiLogin(guest, t, url, member.email, member.password);
    await expect(guest).toHaveURL(/\/login/);
    await expect(guest.getByText(t("errors.ACCOUNT_DEACTIVATED"))).toBeVisible();

    await rowAction(page, t, rowWith(page, member.email), t("staffAccounts.activate"));
    await confirmDialog(page, t("staffAccounts.activateConfirm"));
    await expectToast(page, t("staffAccounts.activated"));
    await uiLogin(guest, t, url, member.email, member.password);
    await expect(guest).toHaveURL(/\/my$/);
  });

  test("table pattern: the users table searches, links to details and has an Actions column", async ({ pageAs, apiAs, t, url }) => {
    const member = await createMember(await apiAs("librarian"));
    const page = await pageAs("admin");
    await page.goto(url("/admin/users"));
    await expect(page.getByRole("columnheader", { name: t("table.actions") })).toBeVisible();
    await searchTable(page, t, member.email);
    await expect(page.getByRole("row")).toHaveCount(2);
    await page.getByRole("link", { name: member.fullName }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/users/${member.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: member.fullName })).toBeVisible();
  });

  test("UC-16 an admin changes a library policy; it is audited and applies to new loans", async ({ pageAs, apiAs, t, url }) => {
    const admin = await apiAs("admin");
    const before = await admin.ok(admin.get<Record<string, string | number>>("/api/policies"));
    const hold = Number(before.reservationHoldDays);
    const next = hold >= 30 ? hold - 1 : hold + 1;
    try {
      const page = await pageAs("admin");
      await page.goto(url("/admin/policies"));
      const field = page.getByLabel(new RegExp(`^${esc(t("policies.fields.reservationHoldDays.label"))}`));
      await field.fill(String(next));
      await page.getByRole("button", { name: t("policies.save") }).click();
      await confirmDialog(page, t("policies.confirm.confirm"));
      await expectToast(page, t("policies.saved"));
      const after = await admin.ok(admin.get<{ reservationHoldDays: number }>("/api/policies"));
      expect(after.reservationHoldDays).toBe(next);

      await page.goto(url("/admin/audit-log"));
      await expect(page.getByText(t("auditLog.actions.POLICY_CHANGED")).first()).toBeVisible();
    } finally {
      await admin.put("/api/policies", { ...before, reservationHoldDays: hold });
    }
  });

  test("UC-16 policy values are validated (bounds and fine cap ≥ daily rate)", async ({ apiAs }) => {
    const admin = await apiAs("admin");
    const current = await admin.ok(admin.get<Record<string, string | number>>("/api/policies"));
    expect((await admin.put("/api/policies", { ...current, loanPeriodDays: 0 })).status).toBe(400);
    expect((await admin.put("/api/policies", { ...current, maxRenewals: 11 })).status).toBe(400);
    expect((await admin.put("/api/policies", { ...current, dailyFineRate: "10.00", fineCap: "5.00" })).status).toBe(400);
  });

  test("UC-16 the audit log lists issued and returned loans and filters by action", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const loan = await issueLoan(staff, member.id, await createBook(staff));
    await staff.ok(staff.post(`/api/loans/${loan.id}/return`));
    const page = await pageAs("admin");
    await page.goto(url("/admin/audit-log"));
    await expect(page.getByText(t("auditLog.actions.LOAN_RETURNED")).first()).toBeVisible();
    await expect(page.getByText(t("auditLog.actions.LOAN_ISSUED")).first()).toBeVisible();

    const admin = await apiAs("admin");
    const filtered = await admin.ok(admin.get<{ data: { action: string }[] }>("/api/audit-logs?action=LOAN_RETURNED&limit=50"));
    expect(filtered.data.length).toBeGreaterThan(0);
    expect(filtered.data.every((entry) => entry.action === "LOAN_RETURNED")).toBe(true);
  });

  test("UC-15 reports: each tab shows its table and totals", async ({ pageAs, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    await issueLoan(staff, member.id, await createBook(staff));
    const page = await pageAs("admin");
    await page.goto(url("/admin/reports"));
    await expect(page.getByRole("heading", { level: 1, name: t("reports.title") })).toBeVisible();
    for (const tab of ["most-borrowed", "loans", "fines-collected", "new-members"]) {
      await page.getByRole("tab", { name: t(`reports.tabs.${tab}`) }).click();
      await expect(page.getByRole("tab", { name: t(`reports.tabs.${tab}`) })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel", { name: t(`reports.tabs.${tab}`) }).getByRole("table")).toBeVisible();
      await expect(page.getByRole("link", { name: t("reports.actions.exportExcel") })).toHaveAttribute("href", new RegExp(`/api/reports/${tab}/export\\?format=xlsx`));
    }
  });

  test("UC-15 the Excel export downloads a workbook for every report, in both languages", async ({ pageAs, apiAs, t, url }) => {
    const page = await pageAs("admin");
    await page.goto(url("/admin/reports"));
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: t("reports.actions.exportExcel") }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.xlsx$/);

    const admin = await apiAs("admin");
    for (const type of ["most-borrowed", "loans", "fines-collected", "new-members"]) {
      for (const locale of ["en", "ar"]) {
        const res = await admin.ctx.get(`/api/reports/${type}/export?format=xlsx&from=2020-01-01&to=${today()}&locale=${locale}`);
        expect(res.status(), `${type} ${locale}`).toBe(200);
        expect(res.headers()["content-type"]).toContain(XLSX_TYPE);
        expect(res.headers()["content-disposition"]).toContain("attachment");
        expect((await res.body()).subarray(0, 2).toString()).toBe("PK"); // xlsx is a zip file
      }
    }
  });

  test("UC-15 the print view renders a report and rejects an invalid one", async ({ pageAs, t, url }) => {
    const page = await pageAs("admin");
    await page.goto(url(`/admin/reports/print?type=loans&from=2020-01-01&to=${today()}`));
    await expect(page.getByRole("heading", { level: 1, name: t("reports.titles.loans") })).toBeVisible();
    await expect(page.getByRole("button", { name: t("reports.print.button") }).first()).toBeVisible();
    await page.goto(url("/admin/reports/print?type=nonsense&from=2020-01-01&to=2020-01-02"));
    await expect(page.getByText(t("reports.print.invalidTitle"))).toBeVisible();
  });

  test("UC-15 the report API rejects an inverted date range", async ({ apiAs }) => {
    const admin = await apiAs("admin");
    expect((await admin.get(`/api/reports/loans?from=${today()}&to=2020-01-01`)).status).toBe(400);
  });

  test("table pattern: an audit-log target about an account links to that account's details", async ({ pageAs, apiAs, t, url }) => {
    const admin = await apiAs("admin");
    const id = uid();
    const account = await admin.ok(
      admin.post<{ id: number }>("/api/users", {
        fullName: `Staff ${id}`,
        email: `e2e.audit.${id}@library.local`,
        preferredLanguage: "en",
        password: PASSWORD,
        role: "LIBRARIAN",
      }),
    );
    await admin.ok(admin.patch(`/api/users/${account.id}/role`, { role: "ADMIN" }));
    const page = await pageAs("admin");
    await page.goto(url("/admin/audit-log?action=ROLE_CHANGED"));
    await page.getByRole("link", { name: new RegExp(`${esc(t("auditLog.entityTypes.user"))}\\s*#${account.id}$`) }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/users/${account.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: `Staff ${id}` })).toBeVisible();
  });
});
