import { expect, test as setup } from "@playwright/test";
import fs from "node:fs";
import { USERS, type RoleKey } from "../env";
import { AUTH_DIR, authFile } from "../fixtures";
import { message } from "../helpers/i18n";

/**
 * Signs in once per seeded role through the real login form and saves the session
 * (e2e/.auth/<role>.json, gitignored). Specs reuse it through the `pageAs` fixture.
 */
const ROLES: RoleKey[] = ["admin", "librarian", "member1", "member2"];

setup.beforeAll(() => fs.mkdirSync(AUTH_DIR, { recursive: true }));

for (const role of ROLES) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await page.goto("/en/login");
    await page.getByLabel(/^Email/).fill(USERS[role].email);
    await page.getByLabel(/^Password/).fill(USERS[role].password);
    await page.getByRole("button", { name: message("en", "auth.login.submit") }).click();
    await expect(page).toHaveURL(/\/(en|ar)\/(my|staff)/);
    await page.context().storageState({ path: authFile(role) });
  });
}
