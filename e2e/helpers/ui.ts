import { expect, type Locator, type Page } from "@playwright/test";
import type { Translate } from "./i18n";
import { esc } from "./i18n";

/** Signs in through the login form (UC-01). Leaves the page on whatever the app redirects to. */
export async function uiLogin(page: Page, t: Translate, url: (route: string) => string, email: string, password: string) {
  await page.goto(url("/login"));
  await page.getByLabel(new RegExp(`^${esc(t("auth.fields.email"))}`)).fill(email);
  await page.getByLabel(new RegExp(`^${esc(t("auth.fields.password"))}`)).fill(password);
  await page.getByRole("button", { name: t("auth.login.submit") }).click();
}

/** Types into a searchable combobox and picks the first option whose name matches `option`. */
export async function pickCombobox(page: Page, combobox: Locator, query: string, option: string | RegExp) {
  await combobox.click();
  await page.keyboard.type(query);
  const match = typeof option === "string" ? new RegExp(esc(option)) : option;
  await page.getByRole("option", { name: match }).first().click();
}

/** Opens a Radix select (role=combobox) and chooses an option by its visible name. */
export async function chooseSelect(page: Page, trigger: Locator, option: string | RegExp) {
  await trigger.click();
  const match = typeof option === "string" ? new RegExp(`^${esc(option)}$`) : option;
  await page.getByRole("option", { name: match }).first().click();
}

/** Table search: types in the table's search box and waits for the list to settle. */
export async function searchTable(page: Page, t: Translate, text: string) {
  const box = page.getByRole("searchbox").first();
  await box.fill(text);
  await expect(box).toHaveValue(text);
}

/** Confirms the open confirmation dialog (alert dialog) with its confirm button. */
export async function confirmDialog(page: Page, confirmLabel: string | RegExp) {
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: confirmLabel }).click();
}

/** A visible line that is only `books.details.reserve` is an untranslated message key. */
export const RAW_KEY = /^[a-z]+(\.[a-zA-Z][a-zA-Z0-9-]*){1,}$/;

/** Visible text lines of the page that look like raw message keys (should be empty). */
export async function rawKeysOnPage(page: Page): Promise<string[]> {
  const text = await page.locator("body").innerText();
  return text.split("\n").map((l) => l.trim()).filter((l) => RAW_KEY.test(l));
}

/** Collects console errors and uncaught page errors; call `.errors` at the end of a test. */
export function watchErrors(page: Page): { errors: string[] } {
  const state = { errors: [] as string[] };
  page.on("console", (msg) => {
    if (msg.type() === "error") state.errors.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => state.errors.push(`pageerror: ${err.message}`));
  return state;
}

/**
 * Clicks a table row action by its label: the button when it is shown inline, otherwise through
 * the "Row actions" menu. Waits for the row first.
 */
export async function rowAction(page: Page, t: Translate, row: Locator, label: string) {
  await expect(row).toBeVisible();
  const inline = row.getByRole("button", { name: label, exact: true });
  if ((await inline.count()) > 0) {
    await inline.click();
    return;
  }
  await row.getByRole("button", { name: t("table.rowActions") }).click();
  await page.getByRole("menuitem", { name: label, exact: true }).click();
}

/** A table row whose accessible name contains `text` (name, title, e-mail ...). */
export const rowWith = (page: Page, text: string): Locator => page.getByRole("row", { name: new RegExp(esc(text)) });

/** Waits for a toast with this text (toasts live in the "Notifications" region). */
export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.getByText(text).first()).toBeVisible();
}
