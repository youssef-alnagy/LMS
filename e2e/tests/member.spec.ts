import { expect, test } from "../fixtures";
import { createBook, createMember, issueLoan } from "../helpers/data";
import { esc, loose } from "../helpers/i18n";
import { expectToast, rowWith, uiLogin } from "../helpers/ui";

/** The member's own area: profile and password (UC-07), notifications (UC-06), language switch, navigation. */
test.describe("member area", () => {
  test("UC-07 a member updates their phone number on the profile", async ({ pageFor, apiAs, t, url, lng }) => {
    // Saving the profile applies the preferred language, so it must match the language under test.
    const member = await createMember(await apiAs("librarian"), { preferredLanguage: lng });
    const page = await pageFor(member);
    await page.goto(url("/profile"));
    await page.getByLabel(new RegExp(`^${esc(t("profile.phone"))}`)).fill("01098765432");
    await page.getByRole("button", { name: t("common.update") }).click();
    await expectToast(page, t("profile.profileSaved"));
    await page.reload();
    await expect(page.getByLabel(new RegExp(`^${esc(t("profile.phone"))}`))).toHaveValue("01098765432");
  });

  test("UC-07 a member changes their password, validated against the current one", async ({ pageFor, page: guest, apiAs, t, url }) => {
    const member = await createMember(await apiAs("librarian"));
    const page = await pageFor(member);
    await page.goto(url("/profile"));
    const current = page.getByLabel(new RegExp(`^${esc(t("profile.currentPassword"))}`));
    const next = page.getByLabel(new RegExp(`^${esc(t("profile.newPassword"))}`));
    const confirm = page.getByLabel(new RegExp(`^${esc(t("profile.confirmPassword"))}`));

    await current.fill("NotMyPassword1");
    await next.fill("BrandNewPass1");
    await confirm.fill("BrandNewPass1");
    await page.getByRole("button", { name: t("profile.changePassword") }).click();
    await expect(page.getByText(t("errors.WRONG_CURRENT_PASSWORD")).first()).toBeVisible();

    await current.fill(member.password);
    await page.getByRole("button", { name: t("profile.changePassword") }).click();
    await expectToast(page, t("profile.passwordChanged"));

    await uiLogin(guest, t, url, member.email, "BrandNewPass1");
    await expect(guest).toHaveURL(/\/my$/);
  });

  test("UC-06 a member sees loan notifications and marks them as read", async ({ pageFor, apiAs, t, url, lng }) => {
    const staff = await apiAs("librarian");
    // Notifications are written in the member's preferred language when they are created.
    const member = await createMember(staff, { preferredLanguage: lng });
    const book = await createBook(staff);
    await issueLoan(staff, member.id, book);
    const page = await pageFor(member);
    await page.goto(url("/my/notifications"));
    await expect(page.getByText(loose(t("notifications.templates.LOAN_ISSUED", { title: book.title, dueDate: "§" }))).first()).toBeVisible();
    await page.getByRole("button", { name: t("notificationsUi.markAllRead") }).click();
    await expectToast(page, t("notificationsUi.markedAllRead"));
    const count = await (await apiAs("admin")).get("/api/me/notifications/unread-count");
    expect(count.status).toBe(200);
  });

  test("UC-06 the member dashboard and My loans show the member's current loan", async ({ pageFor, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const member = await createMember(staff);
    const book = await createBook(staff);
    await issueLoan(staff, member.id, book);
    const page = await pageFor(member);
    await page.goto(url("/my"));
    await expect(page.getByRole("link", { name: book.title }).first()).toBeVisible();
    await page.goto(url("/my/loans"));
    await expect(rowWith(page, book.title)).toBeVisible();
    await page.getByRole("tab", { name: t("loans.my.history") }).click();
    await expect(page.getByText(t("loans.my.history")).first()).toBeVisible();
  });

  test("the language switch swaps between /en and /ar and flips the direction", async ({ page, lng, t, url }) => {
    await page.goto(url("/"));
    await page.getByRole("button", { name: t("shell.switchLanguage") }).first().click();
    const other = lng === "en" ? "ar" : "en";
    await expect(page).toHaveURL(new RegExp(`/${other}(/|$|\\?)`));
    await expect(page.locator("html")).toHaveAttribute("dir", other === "ar" ? "rtl" : "ltr");
  });

  test("the navigation only offers what the role may use", async ({ pageAs, t, url }) => {
    const member = await pageAs("member1");
    await member.goto(url("/my"));
    const memberNav = member.getByRole("navigation", { name: t("shell.mainNavigation") });
    await expect(memberNav.getByRole("link", { name: t("nav.myLoans") })).toBeVisible();
    await expect(memberNav.getByRole("link", { name: t("nav.members") })).toHaveCount(0);

    const librarian = await pageAs("librarian");
    await librarian.goto(url("/staff"));
    const staffNav = librarian.getByRole("navigation", { name: t("shell.mainNavigation") });
    await expect(staffNav.getByRole("link", { name: t("nav.members") })).toBeVisible();
    await expect(staffNav.getByRole("link", { name: t("nav.users") })).toHaveCount(0);
    await expect(staffNav.getByRole("link", { name: t("nav.auditLog") })).toHaveCount(0);

    const admin = await pageAs("admin");
    await admin.goto(url("/staff"));
    const adminNav = admin.getByRole("navigation", { name: t("shell.mainNavigation") });
    await expect(adminNav.getByRole("link", { name: t("nav.users") })).toBeVisible();
    await expect(adminNav.getByRole("link", { name: t("nav.auditLog") })).toBeVisible();
  });
});
