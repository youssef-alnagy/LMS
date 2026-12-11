import { expect, test } from "../fixtures";
import { USERS } from "../env";
import { createMember, PASSWORD, uid } from "../helpers/data";
import { esc } from "../helpers/i18n";
import { mailpitAvailable, waitForEmailText } from "../helpers/mailpit";
import { uiLogin } from "../helpers/ui";

test.describe("authentication", () => {
  test("UC-01 sign in lands each role on its own dashboard", async ({ page, t, url }) => {
    for (const [role, home] of [
      ["member1", "/my"],
      ["librarian", "/staff"],
      ["admin", "/staff"],
    ] as const) {
      await page.context().clearCookies();
      await uiLogin(page, t, url, USERS[role].email, USERS[role].password);
      await expect(page).toHaveURL(new RegExp(`/(ar|en)${home}$`));
    }
  });

  test("UC-01 invalid credentials show an error and no session is created", async ({ page, t, url, apiAs }) => {
    // A throw-away member: the seeded accounts must never be locked out by a test.
    const member = await createMember(await apiAs("librarian"));
    await uiLogin(page, t, url, member.email, "WrongPass123");
    await expect(page.getByText(t("errors.INVALID_CREDENTIALS"))).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("UC-01 pending account is denied with the reason", async ({ page, t, url }) => {
    await uiLogin(page, t, url, USERS.pending.email, USERS.pending.password);
    await expect(page.getByText(t("errors.ACCOUNT_PENDING"))).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("UC-01 suspended account is denied with the reason", async ({ page, t, url, apiAs }) => {
    const librarian = await apiAs("librarian");
    const member = await createMember(librarian);
    await librarian.ok(librarian.post(`/api/members/${member.id}/status`, { status: "SUSPENDED" }));
    await uiLogin(page, t, url, member.email, member.password);
    await expect(page.getByText(t("errors.ACCOUNT_SUSPENDED"))).toBeVisible();
  });

  test("UC-01 five wrong passwords lock the account (FR-06)", async ({ page, t, url, apiAs }) => {
    const member = await createMember(await apiAs("librarian"));
    for (let i = 0; i < 5; i++) {
      await uiLogin(page, t, url, member.email, "WrongPass123");
      await expect(page.getByText(/./).first()).toBeVisible();
    }
    await uiLogin(page, t, url, member.email, member.password);
    await expect(page.getByText(new RegExp(esc(t("errors.ACCOUNT_LOCKED", { lockedUntil: "" }).split(".")[0]!)))).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("UC-01 sign out ends the session", async ({ pageAs, t, url }) => {
    const page = await pageAs("member1");
    await page.goto(url("/my"));
    await page.getByRole("button", { name: t("shell.userMenu") }).click();
    await page.getByRole("menuitem", { name: t("shell.signOut") }).click();
    await expect(page).toHaveURL(/\/(login)?$|\/(ar|en)$/);
    await page.goto(url("/my"));
    await expect(page).toHaveURL(/\/login/);
  });

  test("UC-02 register creates a pending account that cannot sign in until approved", async ({ page, t, url, apiAs }) => {
    const id = uid();
    const email = `e2e.reg.${id}@library.local`;
    await page.goto(url("/register"));
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.fullName"))}`)).fill(`Registered ${id}`);
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.email"))}`)).fill(email);
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.password"))}`)).first().fill(PASSWORD);
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.confirmPassword"))}`)).fill(PASSWORD);
    await page.getByRole("button", { name: t("auth.register.submit") }).click();
    await expect(page.getByText(t("auth.register.successTitle"))).toBeVisible();

    await uiLogin(page, t, url, email, PASSWORD);
    await expect(page.getByText(t("errors.ACCOUNT_PENDING"))).toBeVisible();

    // UC-09: the librarian approves the registration, then the member can sign in.
    const librarian = await apiAs("librarian");
    const list = await librarian.ok(librarian.get<{ data: { id: number }[] }>(`/api/members?search=${encodeURIComponent(email)}`));
    await librarian.ok(librarian.post(`/api/members/${list.data[0]!.id}/status`, { status: "ACTIVE" }));
    await uiLogin(page, t, url, email, PASSWORD);
    await expect(page).toHaveURL(/\/my$/);
  });

  test("UC-02 register validates required fields and the password policy", async ({ page, t, url }) => {
    await page.goto(url("/register"));
    await page.getByRole("button", { name: t("auth.register.submit") }).click();
    await expect(page.getByText(t("validation.required")).first()).toBeVisible();
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.password"))}`)).first().fill("short");
    await page.getByRole("button", { name: t("auth.register.submit") }).click();
    await expect(page.getByText(t("validation.passwordPolicy")).first()).toBeVisible();
  });

  test("UC-07 forgot and reset password through the emailed link", async ({ page, t, url, apiAs, lng }) => {
    test.skip(!(await mailpitAvailable()), "Mailpit is not running (docker compose up -d)");
    // The e-mail (and its link) is written in the member's preferred language.
    const member = await createMember(await apiAs("librarian"), { preferredLanguage: lng });
    await page.goto(url("/forgot-password"));
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.email"))}`)).fill(member.email);
    await page.getByRole("button", { name: t("auth.forgot.submit") }).click();
    await expect(page.getByText(t("auth.forgot.sentTitle"))).toBeVisible();

    const mail = await waitForEmailText(member.email);
    const link = /\/(?:ar|en)\/reset-password\?token=[\w-]+/.exec(mail)?.[0];
    expect(link, "reset link in the email").toBeTruthy();
    await page.goto(link!);
    const newPassword = "NewPassw0rd9";
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.newPassword"))}`)).fill(newPassword);
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.confirmPassword"))}`)).fill(newPassword);
    await page.getByRole("button", { name: t("auth.reset.submit") }).click();
    await expect(page.getByText(t("auth.reset.successTitle"))).toBeVisible();

    await uiLogin(page, t, url, member.email, newPassword);
    await expect(page).toHaveURL(/\/my$/);
  });

  test("UC-07 forgot password never reveals whether the email exists", async ({ page, t, url }) => {
    await page.goto(url("/forgot-password"));
    await page.getByLabel(new RegExp(`^${esc(t("auth.fields.email"))}`)).fill(`nobody.${uid()}@library.local`);
    await page.getByRole("button", { name: t("auth.forgot.submit") }).click();
    await expect(page.getByText(t("auth.forgot.sentTitle"))).toBeVisible();
  });

  test("UC-07 reset page without a token explains the problem", async ({ page, t, url }) => {
    await page.goto(url("/reset-password"));
    await expect(page.getByText(t("auth.reset.missingTokenTitle"))).toBeVisible();
  });
});
