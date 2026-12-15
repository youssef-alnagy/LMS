# API Design — Library Management System

> Status: **Approved 2026-12-10**. REST over Next.js Route Handlers under `/api`. Wire conventions are in
> `ARCHITECTURE.md` §4; entities in `DATABASE_DESIGN.md`. Request bodies are validated with the
> feature's Zod schema (`src/features/<feature>/<feature>.schemas.ts`) on the server, even when the
> client form already validated them.

## 1. Conventions

**Access column**

| Code | Meaning |
|---|---|
| `Public` | No session required (visitors may browse the public catalogue, SRS §2.3 note) |
| `Auth` | Any logged-in `ACTIVE` user |
| `Member` | Role `MEMBER`; acts on their own data only |
| `Staff` | `LIBRARIAN` or `ADMIN` (Admin inherits Librarian capabilities) |
| `Admin` | `ADMIN` only |

**Common rules**
- IDs are integers in the path (`/api/books/42`). A non-integer ID returns `400`; a missing row returns `404 NOT_FOUND`.
- Lists return `{ data, total, page, limit, totalPages }` and accept `page` (default 1), `limit` (default 20, max 100), `search`, `sortBy`, `sortOrder` (`ASC`/`DESC`).
- Errors return `{ statusCode, message, error, validationErrors?, details? }`. Status codes:
  - `400` VALIDATION_ERROR
  - `401` UNAUTHENTICATED / SESSION_EXPIRED
  - `403` FORBIDDEN or an account-state code
  - `404` NOT_FOUND
  - `409` conflict / business rule
  - `423` ACCOUNT_LOCKED
  - `500` INTERNAL_ERROR
- Mutating requests from a logged-in user must send `X-CSRF-Token` (the LMS API client in `src/lib/api-client` adds it automatically).
- Dates: calendar dates are `YYYY-MM-DD`; instants are ISO-8601 UTC. Money values are strings with two decimals (`"12.00"`).
- `Member` endpoints never accept a `memberId`; the member is taken from the session.

**Shared response types** (client-safe, defined in each feature's `*.types.ts`)

```ts
type UserSummary   = { id: number; fullName: string; email: string; role: UserRole; status: UserStatus };
type UserProfile   = UserSummary & { phone: string | null; preferredLanguage: 'ar' | 'en'; createdAt: string };
type BookListItem  = { id: number; title: string; isbn: string; authors: { id: number; name: string }[];
                       category: { id: number; name: string }; language: string; publicationYear: number | null;
                       availableCopies: number; totalCopies: number; isAvailable: boolean; archived: boolean };
type BookDetails   = BookListItem & { publisher: string | null; description: string | null; queueLength: number };
type LoanDto       = { id: number; book: { id: number; title: string; isbn: string }; member: { id: number; fullName: string };
                       issuedBy: { id: number; fullName: string }; issueDate: string; dueDate: string;
                       returnDate: string | null; renewalCount: number; status: LoanStatus; isOverdue: boolean };
type ReservationDto= { id: number; book: { id: number; title: string; isbn: string }; member: { id: number; fullName: string };
                       reservedAt: string; expiresAt: string | null; status: ReservationStatus; queuePosition: number | null };
type FineDto       = { id: number; loanId: number; member: { id: number; fullName: string }; book: { id: number; title: string };
                       amount: string; reason: string; status: FineStatus; createdAt: string; paidAt: string | null;
                       waivedAt: string | null; waiverReason: string | null };
type NotificationDto = { id: number; type: NotificationType; message: string; link: string | null; isRead: boolean; createdAt: string };
```

## 2. Auth — `features/auth` (FR-01…06, UC-01, UC-02)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `POST /api/auth/login` | Public | `{ email, password }` | `200 UserProfile`; sets `lms_session` + `lms_csrf` cookies | `400`; `401 INVALID_CREDENTIALS` (increments counter); `403 ACCOUNT_PENDING` / `ACCOUNT_SUSPENDED` / `ACCOUNT_DEACTIVATED`; `423 ACCOUNT_LOCKED { details.lockedUntil }` |
| `POST /api/auth/logout` | Auth | — | `204`; clears cookies | — |
| `POST /api/auth/register` | Public | `{ fullName, email, password, phone?, preferredLanguage }` | `201 { status: 'PENDING' }` (no auto-login) | `400`; `409 EMAIL_TAKEN` |
| `GET /api/auth/me` | Auth | — | `200 UserProfile` (also slides the session) | `401` |
| `POST /api/auth/change-password` | Auth | `{ currentPassword, newPassword }` | `204` | `400` (incl. `validationErrors` on `currentPassword` when it is wrong) |
| `POST /api/auth/reset-password` | Public | `{ token, newPassword }` | `204`; also clears the lock and the failure counter (D-31) | `400`; `409 RESET_TOKEN_INVALID` (unknown/expired/used) |
| `POST /api/users/:id/password-reset-link` | Staff (Librarian: `MEMBER` targets only; Admin: any account) | — | `200 { path: '/{lang}/reset-password?token=…', expiresAt }` — one-time link, 60 min, earlier unused links invalidated (D-48) | `403`; `404 USER_NOT_FOUND`; `409 ACCOUNT_NOT_ACTIVE` |

There is no e-mail and no self-service "forgot password" request (D-48): the `/forgot-password` page tells the user to ask the library staff, who issue the reset link above from the user's detail page.

Validation [Proposal D-33 for exact limits]: email format, lower-cased; password policy per D-09; `fullName` 2–150 chars; `phone` optional, digits/`+`/spaces 7–30.

## 3. Own account — `features/users` (FR-20, FR-44, UC-07)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `PATCH /api/me/profile` | Auth | `{ phone?, preferredLanguage? }` (only these fields, FR-20) | `200 UserProfile` | `400` |

## 4. Catalogue — `features/books`, `features/authors`, `features/categories`

### 4.1 Books (FR-07…11, FR-14…17, UC-03, UC-08)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/books` | Public | Query: `search` (title, author name, ISBN, category name — FR-14), `categoryId`, `authorId` (books written by that author), `language`, `availability=available\|unavailable`, `sortBy=title\|publicationYear`, `sortOrder`, `page`, `limit`, `includeArchived` (Staff only) | `200 Paginated<BookListItem>` | `400` |
| `GET /api/books/:id` | Public (archived → Staff only) | — | `200 BookDetails` | `404` |
| `GET /api/books/:id/related` | Public (archived or unknown → `404`, as for details) | — | `200 { byAuthors: BookListItem[], sameCategory: BookListItem[] }`: up to 8 each; excludes the book itself and archived books; `sameCategory` omits books already in `byAuthors`; ordered available first, then title | `404` |
| `GET /api/books/by-isbn/:isbn` | Staff | — | `200 BookDetails` (issue/return lookup, barcode scanner input) | `404` |
| `POST /api/books` | Staff | `{ title, isbn, authorIds: number[≥1], categoryId, publisher?, publicationYear?, language, description?, coverUrl?, totalCopies ≥1 }` | `201 BookDetails` (`availableCopies = totalCopies`) | `400` (ISBN format/checksum, FR-10); `409 ISBN_TAKEN`; `404 CATEGORY_NOT_FOUND` / `AUTHOR_NOT_FOUND` |
| `PATCH /api/books/:id` | Staff | Any subset of the create body. Added copies are offered to the reservation queue first (D-13). | `200 BookDetails` | `400`; `409 ISBN_TAKEN`; `409 COPIES_BELOW_IN_USE` (new total < copies on loan + held, D-13) |
| `POST /api/books/:id/archive` | Staff | — | `200 BookDetails` | `409 BOOK_HAS_ACTIVE_LOANS_OR_RESERVATIONS` (FR-09) |
| `POST /api/books/:id/unarchive` | Staff | — | `200 BookDetails` | — [Proposal D-24] |

ISBN input is normalised (hyphens and spaces stripped, `x` → `X`) before validation and uniqueness checks.

`coverUrl` is optional: an `https://` URL or a site-relative path under `/covers/` (max 500 chars); an empty string or `null` clears it. `BookListItem` and `BookDetails` both carry `coverUrl: string | null`. `BookListItem` also carries `excerpt: string | null`, a ~180-character teaser of the description cut at a word boundary with "…" (computed on the server; list responses never include the full description, which `BookDetails.description` does).

### 4.2 Authors (FR-13)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/authors` | Staff | `search`, paging | `200 Paginated<AuthorListItem>` (name order; `bookCount` includes archived books) | — |
| `GET /api/authors/:id` | Staff | — | `200 AuthorDto` | `404` |
| `POST /api/authors` | Staff | `{ name, biography?, nationality?, birthYear?, deathYear?, achievements? }` | `201 AuthorDto` | `400` |
| `PATCH /api/authors/:id` | Staff | any subset of the create body; absent fields are unchanged, `""`/`null` clears | `200 AuthorDto` | `400`, `404` |

```ts
type AuthorDto      = { id: number; name: string; biography: string | null; nationality: string | null;
                        birthYear: number | null; deathYear: number | null; achievements: string | null /* one per line */;
                        bookCount: number; createdAt: string; updatedAt: string };
type AuthorListItem = { id: number; name: string; nationality: string | null; birthYear: number | null;
                        deathYear: number | null; bookCount: number; biographyExcerpt: string | null /* ~180 chars */ };
```

Validation: `name` required (max 150); `nationality` max 100; `biography`/`achievements` max 5000; years are integers 1…current year; `deathYear` must not be before `birthYear` (`400` with a `deathYear` validation error; on PATCH the stored year is used for the field that was not sent). The author's books are listed with `GET /api/books?authorId=:id` (§4.1, public rules unchanged).

No delete endpoint (FR-13 lists add and edit only).

### 4.3 Categories (FR-12)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/categories` | Public | `search`, paging (`limit` up to 100 for filter dropdowns) | `200 Paginated<{ id, name, description, bookCount }>` | — |
| `GET /api/categories/:id` | Public | — | `200 { id, name, description, bookCount }` | 404 `CATEGORY_NOT_FOUND` |
| `POST /api/categories` | Admin | `{ name, description? }` | `201` | `409 CATEGORY_NAME_TAKEN` |
| `PATCH /api/categories/:id` | Admin | `{ name?, description? }` | `200` | `404`, `409` |
| `DELETE /api/categories/:id` | Admin | — | `204` | `409 CATEGORY_IN_USE` |

## 5. Members — `features/members` (FR-18, FR-19, UC-09)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/members` | Staff | `search` (name, email, ID), `status`, paging | `200 Paginated<UserProfile & { activeLoans: number; unpaidFinesTotal: string }>` | — |
| `GET /api/members/lookup?q=` | Staff | `q` = member ID or email (UC-10 step 2) | `200 { member: UserProfile, activeLoans, maxActiveLoans, unpaidFinesTotal, readyReservations: ReservationDto[] }` | `404 MEMBER_NOT_FOUND` |
| `GET /api/members/:id` | Staff | — | `200 UserProfile & summary counts` | `404` |
| `GET /api/members/:id/loans` | Staff | `scope=current\|history`, paging | `200 Paginated<LoanDto>` | `404` |
| `GET /api/members/:id/reservations` | Staff | paging | `200 Paginated<ReservationDto>` | `404` |
| `GET /api/members/:id/fines` | Staff | `status`, paging | `200 Paginated<FineDto>` | `404` |
| `POST /api/members` | Staff | `{ fullName, email, phone?, preferredLanguage, password }` → status `ACTIVE` (verified at the desk, SRS §2.6) | `201 UserProfile` | `409 EMAIL_TAKEN` |
| `PATCH /api/members/:id` | Staff | `{ fullName?, email?, phone?, preferredLanguage? }` | `200 UserProfile` | `404`, `409 EMAIL_TAKEN` |
| `POST /api/members/:id/status` | Staff | `{ status: 'ACTIVE' \| 'SUSPENDED' \| 'DEACTIVATED' }` (activate / suspend / deactivate). Suspending/deactivating cancels the member's open reservations (D-32). | `200 UserProfile` | `404`; `409 INVALID_STATUS_TRANSITION` |

These endpoints only operate on users with role `MEMBER`. A staff ID returns `404`.

## 6. Staff accounts — `features/users` (FR-38, UC-13)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/users` | Admin | `role`, `status`, `search`, paging | `200 Paginated<UserProfile>` | — |
| `POST /api/users` | Admin | `{ fullName, email, phone?, preferredLanguage, password, role: 'LIBRARIAN' \| 'ADMIN' }` → `ACTIVE` | `201 UserProfile` | `409 EMAIL_TAKEN` |
| `GET /api/users/:id` | Admin | — | `200 UserDetails` (any role) | `404 USER_NOT_FOUND` |
| `PATCH /api/users/:id` | Admin | strict, all optional: `{ fullName?, email?, phone? (''/null clears), preferredLanguage? }`; role, status and password are rejected (400) | `200 UserProfile`; transaction + row lock; no audit row | `404 USER_NOT_FOUND` (unknown id or a MEMBER — members use `PATCH /api/members/:id`); `409 EMAIL_TAKEN` |
| `PATCH /api/users/:id/role` | Admin | `{ role }` | `200 UserProfile`; audit `ROLE_CHANGED` | `409 CANNOT_CHANGE_OWN_ROLE`; `409 LAST_ADMIN` (guards: D-33) |
| `PATCH /api/users/:id/status` | Admin | `{ status: 'ACTIVE' \| 'DEACTIVATED' }` | `200 UserProfile` | `409 CANNOT_DEACTIVATE_SELF`; `409 LAST_ADMIN` |

## 7. Loans — `features/loans` (FR-21…26, UC-05, UC-10, UC-11)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `POST /api/loans` (issue) | Staff | `{ memberId, isbn }` or `{ memberId, bookId }` | `201 LoanDto` (receipt with due date) | `404 MEMBER_NOT_FOUND` / `BOOK_NOT_FOUND`; `409` with one of `MEMBER_NOT_ACTIVE`, `LOAN_LIMIT_REACHED`, `MEMBER_HAS_UNPAID_FINES { details.unpaidTotal }`, `BOOK_ARCHIVED`, `NO_COPY_AVAILABLE { details.canReserve: true }` (UC-10 4a) |
| `GET /api/loans` | Staff | `status`, `memberId`, `bookId`, `search` (title/ISBN/member/loan ID), `dueBefore`, paging | `200 Paginated<LoanDto>` | — |
| `GET /api/loans/active-lookup?q=` | Staff | `q` = ISBN or loan number (UC-11 step 1) | `200 LoanDto[]` (all ACTIVE/OVERDUE loans for that ISBN, or the single loan) | `404 NO_ACTIVE_LOAN` (UC-11 2a) |
| `GET /api/loans/:id` | Staff, or the owning Member | — | `200 LoanDto` | `404` (also for another member's loan) |
| `POST /api/loans/:id/return` | Staff | — | `200 { loan: LoanDto, fine: FineDto \| null, heldForReservation: ReservationDto \| null }` | `409 LOAN_NOT_ACTIVE` |
| `POST /api/loans/:id/renew` | Staff, or the owning Member | — | `200 LoanDto` (new due date) | `409` with one of `LOAN_NOT_ACTIVE`, `LOAN_OVERDUE`, `RENEWAL_LIMIT_REACHED`, `BOOK_RESERVED_BY_OTHER`, `MEMBER_NOT_ACTIVE` (D-25) |
| `GET /api/me/loans` | Member | `scope=current\|history`, paging | `200 Paginated<LoanDto>` | — |

**Issue rules** (in order, within one transaction, book row locked):
1. The member exists with role `MEMBER` and status `ACTIVE` (FR-21, FR-23).
2. Active + overdue loans < `max_active_loans` (BR-02).
3. No `UNPAID` fines (BR-07).
4. The book is not archived.
5. A copy is available. **If the member holds a `READY` reservation for this book, that branch always takes precedence**: the reservation is consumed (`FULFILLED`, linked to the loan) and `available_copies` is not decremented again. Otherwise `available_copies > 0` is required, and it is decremented.
6. `due_date = today + loan_period_days` (FR-22).
7. Write audit `LOAN_ISSUED`; notify `LOAN_ISSUED` (D-15).

**Return rules** (UC-11):
1. Set `return_date = today` and status `RETURNED`.
2. If late, create a fine: `min(days late × daily_fine_rate, fine_cap)` (FR-32) and notify `FINE_CREATED`. No fine is created when the amount is 0.
3. If a `PENDING` reservation of an `ACTIVE` member exists (D-32), the first in FIFO order becomes `READY` with `expires_at = now + hold days` and is notified `RESERVATION_READY` (FR-29). Otherwise `available_copies + 1` (FR-24).
4. Write audit `LOAN_RETURNED`.

**Renew rules**: the loan is `ACTIVE` and not past its due date; `renewal_count < max_renewals`; no `PENDING`/`READY` reservation by another member for the book (BR-04). Then `due_date += loan_period_days`, `renewal_count + 1` (BR-03), and `due_reminder_sent_at` is reset.

## 8. Reservations — `features/reservations` (FR-27…31, UC-04)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `POST /api/reservations` | Member (self) or Staff (`memberId` required, UC-10 4a) | `{ bookId, memberId? }` | `201 ReservationDto` with `queuePosition` (UC-04 step 6) | `404`; `409` with one of `BOOK_AVAILABLE` (FR-27), `ALREADY_RESERVED`, `ALREADY_ON_LOAN` (BR-09), `MEMBER_HAS_UNPAID_FINES` (BR-07), `MEMBER_NOT_ACTIVE`, `BOOK_ARCHIVED` |
| `GET /api/me/reservations` | Member | `status`, paging | `200 Paginated<ReservationDto>` | — |
| `POST /api/reservations/:id/cancel` | Owning Member (FR-31) | — | `200 ReservationDto` | `404`; `409 RESERVATION_NOT_CANCELLABLE` (not PENDING/READY) |
| `GET /api/reservations` | Staff | `status`, `bookId`, `memberId`, paging (desk view of ready holds) | `200 Paginated<ReservationDto>` | — |

Creating a reservation locks the `books` row, so the FR-27 availability check cannot race a concurrent return. Cancelling or expiring a `READY` reservation passes the held copy to the next `PENDING` reservation of an `ACTIVE` member (notify) or increments `available_copies`.
Reserving on behalf of a member is staff-only and derives from UC-10 4a (S-18). Cancelling stays Member-only as FR-31 states; staff cannot cancel (deliberate, not an omission).

## 9. Fines — `features/fines` (FR-32…35, UC-12)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/fines` | Staff | `status`, `memberId`, `search`, paging | `200 Paginated<FineDto>` | — |
| `GET /api/me/fines` | Member | `status`, paging | `200 Paginated<FineDto> & { unpaidTotal: string }` | — |
| `POST /api/fines/:id/pay` | Staff | — (full cash amount, FR-33) | `200 FineDto` (`PAID`, `paidAt`) | `409 FINE_NOT_UNPAID` |
| `POST /api/fines/:id/waive` | Admin | `{ reason }` (3–500 chars, FR-35) | `200 FineDto` (`WAIVED`); audit `FINE_WAIVED` | `409 FINE_NOT_UNPAID` |

Fines are created only by the return flow; there is no `POST /api/fines`.

## 10. Notifications — `features/notifications` (FR-36, FR-37)

| Method & path | Access | Request | Success |
|---|---|---|---|
| `GET /api/me/notifications` | Auth | `unreadOnly`, paging | `200 Paginated<NotificationDto>` |
| `GET /api/me/notifications/unread-count` | Auth (`passive`: does not slide the session) | — | `200 { count }` |
| `POST /api/me/notifications/:id/read` | Auth (owner) | — | `204` |
| `POST /api/me/notifications/read-all` | Auth | — | `204` |

## 11. Policies — `features/policies` (FR-41, Appendix A)

| Method & path | Access | Request | Success | Errors |
|---|---|---|---|---|
| `GET /api/policies` | Staff | — | `200 { loanPeriodDays, maxActiveLoans, maxRenewals, dailyFineRate, fineCap, reservationHoldDays, updatedAt }` | — |
| `PUT /api/policies` | Admin | All six values. Bounds [Proposal D-33]: loan period 1–365 days, max loans 1–50, max renewals 0–10, hold 1–30 days, money 0.00–10000.00 with fineCap ≥ dailyFineRate | `200` same shape (plus `updatedBy`); audit `POLICY_CHANGED { before, after }`, skipped when nothing changed | `400` |

Policy changes apply to future operations only. Existing due dates and fines are not recalculated [Proposal D-26].

## 12. Reports — `features/reports` (FR-39, FR-40, UC-15)

Every report accepts `from`, `to` (`YYYY-MM-DD`, inclusive, library timezone; `from ≤ to`).

| Method & path | Access | Response |
|---|---|---|
| `GET /api/reports/most-borrowed` | Admin | `{ rows: [{ bookId, title, isbn, loanCount }], from, to }`: loans **issued** in range, top `limit` (default 10, max 100) |
| `GET /api/reports/loans` | Admin | `{ active: LoanDto[], overdue: LoanDto[], totals }`: loans currently ACTIVE/OVERDUE whose issue date is in range (S-08) |
| `GET /api/reports/fines-collected` | Admin | `{ rows: FineDto[], total: string }`: fines with `paid_at` in range |
| `GET /api/reports/new-members` | Admin | `{ rows: UserProfile[], count }`: members with `created_at` in range |
| `GET /api/reports/:type/export?format=xlsx&from&to[&locale=ar|en]` | Admin | `200` Excel file download; headings in `locale` (default: the caller's preferred language), right-to-left sheet for `ar` (`Content-Disposition: attachment`). PDF is produced by the browser from the print page `/{locale}/admin/reports/print?type&from&to` (C-11) |

## 13. Audit log — `features/audit-log` (FR-42)

| Method & path | Access | Request | Response |
|---|---|---|---|
| `GET /api/audit-logs` | Admin | `action`, `actorId`, `from`, `to`, paging (newest first) | `200 Paginated<{ id, action, actor: UserSummary, entityType, entityId, details, createdAt }>` |

There are no write endpoints: services write entries internally inside their transactions.

## 14. Dashboards — `features/dashboard` (SRS §3.3.1)

| Method & path | Access | Response |
|---|---|---|
| `GET /api/dashboard/staff` | Staff | `{ today: { issued, returned }, activeLoansCount, overdueCount, overdueLoans: LoanDto[≤10], pendingMembers: UserProfile[≤10], pendingMembersCount, readyReservationsCount, readyReservations: ReservationDto[≤10], unpaidFines: { total, count }, recentActivity: ActivityItem[≤8], library? }` |
| `GET /api/dashboard/member` | Member | `{ currentLoans: LoanDto[], reservations: ReservationDto[], unpaidFinesTotal: string, unreadNotifications: number }` |

Notes for the staff response (one query, role-aware on the server; the UI never decides what a role may see):

- `activeLoansCount` = loans currently out (`ACTIVE` + `OVERDUE`); `overdueCount` counts both `OVERDUE` loans and `ACTIVE` loans past their due date (library timezone); `GET /api/loans?status=OVERDUE` uses the same criterion, and `status=ACTIVE` excludes loans past due, so the tile, its list and the loans page agree.
- `readyReservations` are `READY` holds, soonest `expiresAt` first; `readyReservationsCount` is the full count.
- `unpaidFines.total` is a money string (decimal sum of every member's `UNPAID` fines), `count` the number of fines.
- `recentActivity` = newest audit entries, newest first, resolved to `{ id, action, createdAt, actor: { id, fullName }, book: { id, title } | null, member: { id, fullName } | null }` (`member` is the borrower, the fined member of a waived fine, or the user whose role changed). **LIBRARIAN** receives `LOAN_ISSUED` / `LOAN_RETURNED` only; **ADMIN** receives every audited action.
- `library` (`{ titles, copiesTotal, copiesAvailable, activeMembers, activeLibrarians, activeAdmins }`, archived titles excluded; staff counts are `ACTIVE` accounts) is present for **ADMIN only**. `/{locale}/admin` redirects to this dashboard.
- The member dashboard's "Recently added" list is not part of this response: the client reads `GET /api/books?sortBy=createdAt&sortOrder=DESC&limit=5`.

## 15. Operations

| Method & path | Access | Purpose |
|---|---|---|
| `POST /api/admin/jobs/run` | Admin, or `Authorization: Bearer $CRON_SECRET` | Run overdue marking, due reminders and hold expiry now, in that order, under the maintenance lock (ARCHITECTURE §8). Returns `{ ran, overdueMarked, overdueNotified, dueRemindersSent, holdsExpired, startedAt, finishedAt }`; `ran: false` when another run holds the lock. Does not record or replace the automatic daily run at 00:00 library time (D-49). Reminders are in-app notifications only. |

## 16. Role matrix (summary)

| Capability | Visitor | Member | Librarian | Admin |
|---|:-:|:-:|:-:|:-:|
| Browse/search catalogue, book details, category list | ✓ | ✓ | ✓ | ✓ |
| Register / login / reset password | ✓ | ✓ | ✓ | ✓ |
| Own profile, password, language, notifications | | ✓ | ✓ | ✓ |
| Reserve, cancel own reservation, view own loans/fines | | ✓ | | |
| Renew loan | | own | ✓ | ✓ |
| Manage books, authors; issue/return; manage members; collect fines | | | ✓ | ✓ |
| Reserve on behalf of a member (S-18) | | | ✓ | ✓ |
| Read policy values | | | ✓ | ✓ |
| Manage categories, staff users & roles, change policies, reports, audit log, waive fines, run jobs | | | | ✓ |

## 17. SRS endpoint mapping

The SRS sequence diagrams name `POST /Loans/Issue`, `GET /Books/{id}`, `POST /Reservations`. This plan keeps their meaning with REST-style lowercase paths: `POST /api/loans`, `GET /api/books/:id`, `POST /api/reservations`.
