import { expect, test } from "../fixtures";
import { createBook, createMember, createUnpaidFine, issueLoan } from "../helpers/data";
import { confirmDialog, expectToast, pickCombobox, rowWith } from "../helpers/ui";
import { esc, loose } from "../helpers/i18n";

/** UC-04: the reservation queue from reserving to pickup, as the member and the desk see it. */
test.describe("reservations", () => {
  test("UC-04 reserve → return → ready for pickup → issue from the hold", async ({ pageAs, pageFor, apiAs, t, url, lng }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    // The "ready for pickup" notification is written in the reader's preferred language.
    const reader = await createMember(staff, { preferredLanguage: lng });
    const book = await createBook(staff, { copies: 1 });
    const loan = await issueLoan(staff, holder.id, book);

    const readerPage = await pageFor(reader);
    await readerPage.goto(url(`/books/${book.id}`));
    await readerPage.getByRole("button", { name: t("books.details.reserve.button") }).click();
    await confirmDialog(readerPage, t("books.details.reserve.confirm"));
    await expectToast(readerPage, loose(t("books.details.reserve.success", { position: "§" })));

    // The desk returns the copy: the hold becomes READY for the first member in the queue (FR-29).
    await staff.ok(staff.post(`/api/loans/${loan.id}/return`));
    await readerPage.goto(url("/my/reservations"));
    await expect(rowWith(readerPage, book.title).getByText(t("status.reservation.READY"))).toBeVisible();
    await readerPage.goto(url("/my/notifications"));
    await expect(readerPage.getByText(loose(t("notifications.templates.RESERVATION_READY", { title: book.title, expiresAt: "§" }))).first()).toBeVisible();

    const desk = await pageAs("librarian");
    await desk.goto(url(`/staff/reservations?search=${encodeURIComponent(book.title)}`));
    await expect(rowWith(desk, book.title)).toBeVisible();
    await expect(rowWith(desk, book.title)).toContainText(reader.fullName);

    // The hold is issued to the member it is held for, and is fulfilled.
    await desk.goto(url("/staff"));
    await desk.getByRole("button", { name: t("dashboard.staff.actions.issue") }).click();
    const dialog = desk.getByRole("dialog");
    await pickCombobox(desk, dialog.getByRole("combobox", { name: t("circulation.issueDialog.memberLabel") }), reader.fullName, reader.fullName);
    await dialog.getByRole("combobox", { name: t("circulation.issueDialog.bookLabel") }).click();
    await desk.keyboard.type(book.title);
    await expect(desk.getByRole("option", { name: new RegExp(esc(book.title)) }).getByText(t("circulation.picker.readyHold"))).toBeVisible();
    await desk.getByRole("option", { name: new RegExp(esc(book.title)) }).click();
    await dialog.getByRole("button", { name: t("circulation.issueDialog.submit") }).click();
    await expect(dialog.getByText(t("circulation.issueDialog.receipt.title"))).toBeVisible();

    await desk.goto(url(`/staff/reservations?status=FULFILLED&search=${encodeURIComponent(book.title)}`));
    await expect(rowWith(desk, book.title)).toBeVisible();
  });

  test("UC-04 reserving an available book, twice, or while owing a fine is refused (FR-27, BR-07)", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    const reader = await createMember(staff);
    const available = await createBook(staff);
    const readerApi = await apiAs("member1");
    const availableAttempt = await readerApi.post<{ error: string }>("/api/reservations", { bookId: available.id });
    expect(availableAttempt.status).toBe(409);
    expect(availableAttempt.body.error).toBe("BOOK_AVAILABLE");

    const book = await createBook(staff, { copies: 1 });
    await issueLoan(staff, holder.id, book);
    const created = await staff.post("/api/reservations", { bookId: book.id, memberId: reader.id });
    expect(created.status).toBe(201);
    const twice = await staff.post<{ error: string }>("/api/reservations", { bookId: book.id, memberId: reader.id });
    expect(twice.body.error).toBe("ALREADY_RESERVED");

    const owing = await createMember(staff);
    await createUnpaidFine(staff, owing);
    const refused = await staff.post<{ error: string }>("/api/reservations", { bookId: book.id, memberId: owing.id });
    expect(refused.body.error).toBe("MEMBER_HAS_UNPAID_FINES");
  });

  test("UC-04 a member cannot cancel someone else's reservation, and staff cannot cancel at all (FR-31)", async ({ apiAs }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    const reader = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    await issueLoan(staff, holder.id, book);
    const reservation = await staff.ok(staff.post<{ id: number }>("/api/reservations", { bookId: book.id, memberId: reader.id }));
    expect((await staff.post(`/api/reservations/${reservation.id}/cancel`)).status).toBe(403);
    expect((await (await apiAs("member2")).post(`/api/reservations/${reservation.id}/cancel`)).status).toBe(404);
  });

  test("UC-04 an available book offers no reserve button", async ({ pageFor, apiAs, t, url }) => {
    const staff = await apiAs("librarian");
    const reader = await createMember(staff);
    const book = await createBook(staff);
    const page = await pageFor(reader);
    await page.goto(url(`/books/${book.id}`));
    await expect(page.getByText(t("books.details.reserve.availableHint"))).toBeVisible();
    await expect(page.getByRole("button", { name: t("books.details.reserve.button") })).toHaveCount(0);
  });

  test("table pattern: in the reservations table the book and member links open their details pages", async ({ pageAs, apiAs, apiFor, url }) => {
    const staff = await apiAs("librarian");
    const holder = await createMember(staff);
    const reader = await createMember(staff);
    const book = await createBook(staff, { copies: 1 });
    const loan = await issueLoan(staff, holder.id, book);
    const member = await apiFor(reader);
    await member.ok(member.post("/api/reservations", { bookId: book.id }));
    // The desk list opens on READY holds, so the returned copy is held for the reader.
    await staff.ok(staff.post(`/api/loans/${loan.id}/return`));

    const page = await pageAs("librarian");
    await page.goto(url(`/staff/reservations?search=${encodeURIComponent(book.title)}`));
    await rowWith(page, book.title).getByRole("link", { name: book.title }).click();
    await expect(page).toHaveURL(new RegExp(`/books/${book.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: book.title })).toBeVisible();

    await page.goto(url(`/staff/reservations?search=${encodeURIComponent(book.title)}`));
    await rowWith(page, book.title).getByRole("link", { name: reader.fullName }).click();
    await expect(page).toHaveURL(new RegExp(`/staff/members/${reader.id}$`));
    await expect(page.getByRole("heading", { level: 1, name: reader.fullName })).toBeVisible();
  });
});
