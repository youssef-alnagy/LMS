# Database Design — Library Management System

> Status: **Approved 2026-12-10** (kept in sync with migrations). Source of truth for behaviour: `LMS_SRS.pdf`
> (§4 Data Requirements, Figure 1 ERD, Figure 6 Class Diagram, Appendix A Business Rules).
> Items marked **[SRS]** come straight from the SRS. Items marked **[Derived]** are required to
> implement a specific FR/BR but are not drawn on the ERD. Items marked **[Proposal]** are
> implementation choices awaiting approval — see `DECISIONS_AND_QUESTIONS.md`.

## 1. Conventions

| Topic | Decision |
|---|---|
| Engine | PostgreSQL (16+ recommended) |
| ORM | TypeORM, one entity file per table, owned by its feature (`src/features/<feature>/server/*.entity.ts`) |
| Primary keys | `integer` identity (`GENERATED ALWAYS AS IDENTITY`), matching the SRS class diagram (`int`). Keeps member IDs short enough to type or scan at the desk (UC-10, §3.3.2). [Proposal D-07] |
| Naming | Tables `snake_case` plural (`books`, `book_authors`); columns `snake_case` via a small custom TypeORM `NamingStrategy`. Explicit `@Entity('table_name')` so minified class names never leak into SQL. |
| Timestamps | `timestamptz` for instants (`created_at`, `reserved_at`, `paid_at`…); `date` for calendar dates the SRS models as dates (`issue_date`, `due_date`, `return_date`). |
| Money | `numeric(10,2)`, currency EGP (BR-05/06). TypeORM returns it as a string; arithmetic uses the LMS `src/lib/money.ts` helpers (built on public `decimal.js`), never JS floats. API returns amounts as 2-decimal strings. |
| Enums | PostgreSQL enum types created in migrations, mirrored by TypeScript enums in `src/enums/` (shared, client-safe). |
| Deletion | Loans and fines are **never** deleted; books are archived and users deactivated (SRS §4.2). Only categories (when unused, FR-12) and notification rows may be hard-deleted — and no notification delete endpoint is planned. |
| Schema changes | TypeORM migrations only; `synchronize: false` always. See `ARCHITECTURE.md` §7. |
| Extensions | `pg_trgm` (trigram indexes for keyword search, NFR-02). |

## 2. Entity overview

```text
users 1───* loans *───1 books *───1 categories
  │  1        │ 1          │ 1
  │           │            ├───* book_authors *───1 authors
  │           0..1         │
  │         fines          └───* reservations *───1 users (member)
  ├───* notifications
  ├───* password_reset_tokens   [Derived FR-04]
  └───* audit_logs (actor)      [Derived FR-42]
policy_settings (single row)    [Derived FR-41]
maintenance_daily_runs (one row per completed daily run)  [Derived D-49]
loans.issued_by ──* users (librarian/admin)
```

| Entity (SRS name) | Table | Owning feature | Origin |
|---|---|---|---|
| User | `users` | `users` | [SRS] ERD |
| Book | `books` | `books` | [SRS] ERD |
| Author | `authors` | `authors` | [SRS] ERD |
| BookAuthor | `book_authors` | `books` (join table) | [SRS] ERD |
| Category | `categories` | `categories` | [SRS] ERD |
| Loan | `loans` | `loans` | [SRS] ERD |
| Reservation | `reservations` | `reservations` | [SRS] ERD |
| Fine | `fines` | `fines` | [SRS] ERD |
| Notification | `notifications` | `notifications` | [SRS] ERD |
| PolicySettings | `policy_settings` | `policies` | [Derived] FR-41, Appendix A |
| AuditLog | `audit_logs` | `audit-log` | [Derived] FR-42 |
| PasswordResetToken | `password_reset_tokens` | `auth` | [Derived] FR-04 |
| MaintenanceDailyRun | `maintenance_daily_runs` | `maintenance` | [Derived] D-49 |

## 3. Enums

| TS enum / PG type | Values | Source |
|---|---|---|
| `UserRole` / `user_role` | `ADMIN`, `LIBRARIAN`, `MEMBER` | [SRS] §2.3, brief §9 |
| `UserStatus` / `user_status` | `PENDING`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED` | [SRS] FR-02, FR-18, UC-01 3b. "Locked" (FR-06) is **not** a status; it is time-based via `locked_until`. |
| `Language` / `language_code` | `ar`, `en` | [SRS] FR-20, FR-44 (`PreferredLanguage`) |
| `LoanStatus` / `loan_status` | `ACTIVE`, `OVERDUE`, `RETURNED` | [SRS] FR-26 (Overdue), UC-11 ("closes the loan"). Exact value list is a [Proposal D-11]. |
| `ReservationStatus` / `reservation_status` | `PENDING`, `READY`, `FULFILLED`, `CANCELLED`, `EXPIRED` | [SRS] UC-04 (Pending), FR-29 (held), FR-30 (expired), FR-31 (cancel). `READY` = copy on hold; `FULFILLED` = loan issued from the hold. [Proposal D-12] |
| `FineStatus` / `fine_status` | `UNPAID`, `PAID`, `WAIVED` | [SRS] ERD (Unpaid/Paid) + FR-35 (waive) |
| `NotificationType` / `notification_type` | `LOAN_ISSUED`, `LOAN_DUE_SOON`, `LOAN_OVERDUE`, `RESERVATION_READY`, `FINE_CREATED` | [SRS] FR-36 + UC-10 step 7 (see D-15) |
| `AuditAction` / `audit_action` | `LOAN_ISSUED`, `LOAN_RETURNED`, `FINE_WAIVED`, `ROLE_CHANGED`, `POLICY_CHANGED` | [SRS] FR-42 (exact list) |

## 4. Tables

### 4.1 `users` — [SRS] User (single table for Admin/Librarian/Member; the class-diagram specialisation is expressed by `role`)

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | SRS `UserId`; used as the member number at the desk |
| `full_name` | varchar(150) | no | |
| `email` | varchar(254) | no | **Unique** (case-insensitive: stored lower-cased, unique index on `email`) [SRS §4.2] |
| `password_hash` | varchar(255) | no | bcrypt hash only (NFR-03) |
| `phone` | varchar(30) | yes | [SRS]; optional at registration [Proposal D-18] |
| `role` | `user_role` | no | |
| `status` | `user_status` | no | Default `PENDING` for self-registration (FR-02); `ACTIVE` for staff-created accounts |
| `preferred_language` | `language_code` | no | Default `ar` [Proposal D-19] |
| `failed_login_attempts` | smallint | no | Default 0. [Derived FR-06] reset on successful login |
| `locked_until` | timestamptz | yes | [Derived FR-06] set to now+15 min after 5th consecutive failure |
| `created_at` | timestamptz | no | [SRS] ERD |
| `updated_at` | timestamptz | no | |

Indexes: unique(`email`); (`role`, `status`) for member lists / pending approvals; trigram GIN on `full_name` for member search.

### 4.2 `categories` — [SRS] Category

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `name` | varchar(100) | no | Unique [Proposal D-20] |
| `description` | text | yes | |
| `created_at`, `updated_at` | timestamptz | no | |

Delete rule: `RESTRICT` from `books.category_id`; the service also checks usage first and returns `409 CATEGORY_IN_USE` (FR-12). Archived books still count as "in use" (history is preserved).

### 4.3 `authors` — [SRS] Author

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `name` | varchar(150) | no | Not unique (two authors may share a name) |
| `biography` | text | yes | |
| `nationality` | varchar(100) | yes | Author profile (details page); migration `AddAuthorProfile` |
| `birth_year` | smallint | yes | Calendar year 1…current year; shown with `death_year` as the life span |
| `death_year` | smallint | yes | Must not be before `birth_year` (schema and service check) |
| `achievements` | text | yes | One notable achievement per line |
| `created_at`, `updated_at` | timestamptz | no | |

The profile columns are optional extensions of the SRS Author (FR-13); the UI hides any that are empty. No delete operation (FR-13 only lists add and edit). Index: trigram GIN on `name` (search by author, FR-14).

### 4.4 `books` — [SRS] Book

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `title` | varchar(300) | no | |
| `isbn` | varchar(13) | no | **Unique**; stored normalised (digits/`X`, no hyphens); valid ISBN-10 or ISBN-13 checksum (FR-10) |
| `publisher` | varchar(200) | yes | [Proposal D-21] for optionality |
| `publication_year` | smallint | yes | 1000..current year |
| `language` | varchar(10) | no | Book's language as an ISO 639-1 code (`ar`, `en`, `fr`…) from a fixed list in `src/constants/book-languages.ts` [Proposal D-22] |
| `description` | text | yes | [Derived FR-07] — required by FR-07, missing from ERD |
| `cover_url` | varchar(500) | yes | [Proposal] optional cover image: `https://` URL or site-relative `/covers/…` path (validated in the schema); migration `AddBookCoverUrl` |
| `category_id` | int FK → categories | no | `ON DELETE RESTRICT` |
| `total_copies` | int | no | ≥ 1 |
| `available_copies` | int | no | `CHECK (available_copies >= 0 AND available_copies <= total_copies)` [SRS §4.2] |
| `archived_at` | timestamptz | yes | [Derived FR-09]; `NULL` = visible in catalogue |
| `created_at`, `updated_at` | timestamptz | no | |

Indexes: unique(`isbn`); trigram GIN on `title`; btree (`category_id`), (`language`), (`publication_year`); partial index `WHERE archived_at IS NULL` for catalogue queries.

**Copy-count invariant** (FR-11, §4.2): `available_copies = total_copies − (loans with status ACTIVE/OVERDUE) − (reservations with status READY)`.
The column is maintained transactionally by the loans and reservations services, never edited directly by the user.
Editing `total_copies` changes `available_copies` by the same delta and is rejected if it would make `available_copies` negative. When copies are **added** while `PENDING` reservations exist, each added copy first goes through `reservationService.promoteNextOrRelease` (FIFO, FR-28), so a copy is never left available while members are waiting. [Proposal D-13]
Every operation that reads or changes these counts (issue, return, renew check, reservation create/cancel/expire, copy edit) locks the `books` row (`SELECT … FOR UPDATE`) inside its transaction.

### 4.5 `book_authors` — [SRS] BookAuthor

| Column | Type | Notes |
|---|---|---|
| `book_id` | int FK → books, PK part | `ON DELETE CASCADE` (books are never hard-deleted in practice) |
| `author_id` | int FK → authors, PK part | `ON DELETE RESTRICT` |

A book has **1..\*** authors (class diagram "written by 1..*"; FR-07). Index on `author_id`.

### 4.6 `loans` — [SRS] Loan

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | Also the "loan number" for UC-11 |
| `book_id` | int FK → books | no | `RESTRICT` |
| `member_id` | int FK → users | no | `RESTRICT`; user must have role `MEMBER` (service check) |
| `issued_by_id` | int FK → users | no | Librarian/Admin who issued (ERD `IssuedBy`) |
| `issue_date` | date | no | Library-local date (see §6) |
| `due_date` | date | no | `issue_date + loan_period_days` (FR-22) |
| `return_date` | date | yes | Set on return (FR-24) |
| `renewal_count` | smallint | no | Default 0; ≤ `max_renewals` (FR-25) |
| `status` | `loan_status` | no | |
| `due_reminder_sent_at` | timestamptz | yes | [Derived FR-36] prevents duplicate "due in 2 days" notifications; reset to `NULL` on renewal |
| `overdue_notified_at` | timestamptz | yes | [Derived FR-36] prevents duplicate "overdue" notifications |
| `created_at`, `updated_at` | timestamptz | no | |

Indexes: (`member_id`, `status`); (`book_id`, `status`); (`status`, `due_date`) for overdue/reminder jobs; (`issue_date`) for reports.

### 4.7 `reservations` — [SRS] Reservation

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `book_id` | int FK → books | no | |
| `member_id` | int FK → users | no | |
| `reserved_at` | timestamptz | no | Queue order = `reserved_at, id` (FIFO, FR-28) |
| `expires_at` | timestamptz | yes | Set only when the reservation becomes `READY`: `now + hold_period_days` (FR-29/30) |
| `status` | `reservation_status` | no | Default `PENDING` |
| `loan_id` | int FK → loans | yes | [Derived] set when a `READY` hold is collected → `FULFILLED` |
| `created_at`, `updated_at` | timestamptz | no | |

Constraints / indexes:
- Partial unique index on (`book_id`, `member_id`) `WHERE status IN ('PENDING','READY')` — one active reservation per member per book (BR-09).
- (`book_id`, `status`, `reserved_at`) for queue lookups; (`status`, `expires_at`) for the expiry job.

### 4.8 `fines` — [SRS] Fine

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `loan_id` | int FK → loans | no | **Unique** — a loan has at most one fine (§4.2) |
| `member_id` | int FK → users | no | [Derived] denormalised from the loan for fast "unpaid fines" checks (BR-07) and member views |
| `amount` | numeric(10,2) | no | `min(overdue_days × daily_fine_rate, fine_cap)` (FR-32, BR-05/06); `CHECK (amount > 0)`. If the computed amount is 0 (e.g. the Admin set the rate to 0), no fine row is created. |
| `reason` | varchar(255) | no | [SRS] reason for the charge, e.g. "Returned 6 days late" (stored as text in the member's language at creation) |
| `status` | `fine_status` | no | Default `UNPAID` |
| `paid_at` | timestamptz | yes | [SRS]; set on cash payment (FR-33); drives the "fines collected" report |
| `collected_by_id` | int FK → users | yes | [Proposal D-16] librarian who recorded the payment |
| `waived_at` | timestamptz | yes | [Derived FR-35] |
| `waived_by_id` | int FK → users | yes | [Derived FR-35] |
| `waiver_reason` | varchar(500) | yes | [Derived FR-35] required when waived |
| `created_at`, `updated_at` | timestamptz | no | |

Indexes: unique(`loan_id`); (`member_id`, `status`); (`paid_at`) for reports.

### 4.9 `notifications` — [SRS] Notification

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `user_id` | int FK → users | no | |
| `type` | `notification_type` | no | [Derived] drives icon, link and message template |
| `message` | varchar(500) | no | [SRS]; rendered in the recipient's `preferred_language` at creation (D-17) |
| `link` | varchar(300) | yes | [Proposal] in-app path, e.g. `/my/loans` |
| `is_read` | boolean | no | Default false |
| `created_at` | timestamptz | no | [SRS] |

Index: (`user_id`, `is_read`, `created_at DESC`). Notifications are in-app only; the former `email_sent_at` column was dropped with e-mail (D-48).

### 4.10 `policy_settings` — [Derived] FR-41 / Appendix A

A single row (`id = 1`, enforced with `CHECK (id = 1)`). Seeded with the SRS defaults.

| Column | Type | Default | Rule |
|---|---|---|---|
| `loan_period_days` | smallint | 14 | BR-01 |
| `max_active_loans` | smallint | 5 | BR-02 |
| `max_renewals` | smallint | 2 | BR-03 |
| `daily_fine_rate` | numeric(10,2) | 2.00 | BR-05 (EGP) |
| `fine_cap` | numeric(10,2) | 100.00 | BR-06 (EGP) |
| `reservation_hold_days` | smallint | 3 | BR-08 |
| `updated_at` | timestamptz | | |
| `updated_by_id` | int FK → users | null | |

The reminder offset of BR-11 (2 days) is **not** in the FR-41 configurable list, so it is a constant (`DUE_REMINDER_DAYS = 2`) rather than a column. [D-14]

### 4.11 `audit_logs` — [Derived] FR-42

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | bigint identity PK | no | |
| `action` | `audit_action` | no | |
| `actor_id` | int FK → users | no | "with user" |
| `entity_type` | varchar(30) | no | `loan`, `fine`, `user`, `policy` |
| `entity_id` | int | yes | |
| `details` | jsonb | yes | e.g. `{ "from": "MEMBER", "to": "LIBRARIAN" }`, policy diff, waiver reason |
| `created_at` | timestamptz | no | "and time" |

Append-only (no update/delete in code). Index: (`created_at DESC`), (`action`).

### 4.12 `password_reset_tokens` — [Derived] FR-04

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | int identity PK | no | |
| `user_id` | int FK → users | no | `ON DELETE CASCADE` |
| `token_hash` | char(64) | no | SHA-256 of a random 32-byte token; the raw token only exists in the one-time link a staff member issues (D-48) |
| `expires_at` | timestamptz | no | now + 60 min [Proposal D-08] |
| `used_at` | timestamptz | yes | single use |
| `created_at` | timestamptz | no | |

### 4.13 `maintenance_daily_runs` — [Derived] D-49

One row per library calendar day whose automatic maintenance run (overdue → reminders → hold expiry) has completed. The scheduler checks this table under the maintenance advisory lock, so a restart or a second instance never runs the same day twice. Manual runs (`POST /api/admin/jobs/run`) do not write here.

| Column | Type | Null | Notes |
|---|---|---|---|
| `run_date` | date PK | no | Library-timezone date (`LIBRARY_TIMEZONE`) |
| `completed_at` | timestamptz | no | Default `now()` |

## 5. State machines

**User status** (FR-02, FR-18, FR-38)
```text
register ─► PENDING ──activate──► ACTIVE ◄──reactivate── SUSPENDED
                                    │  ──suspend──►
                                    └──deactivate──► DEACTIVATED ──reactivate──► ACTIVE
```
Only `ACTIVE` users may log in (UC-01 3b). Lock (FR-06) is orthogonal and time-based.

**Loan status**
```text
issue ─► ACTIVE ──due date passed (job, FR-26)──► OVERDUE
           │  renew (FR-25: not overdue, no other reservation, < max)   │
           └──────────────── return (FR-24) ─────────────► RETURNED ◄───┘ (+ fine if late, FR-32)
```

**Reservation status** (FR-27..31, BR-08/09)
```text
create ─► PENDING ──copy returned & first in queue (FR-29)──► READY ──librarian issues to member──► FULFILLED
            │                                                 │
            └──member cancels (FR-31)──► CANCELLED ◄──────────┤ (cancel while READY)
                                                              └──hold period ends (FR-30)──► EXPIRED
```
When a `READY` reservation is cancelled or expires, the held copy passes to the next `PENDING` reservation; if the queue is empty, `available_copies` is incremented.
Promotion only considers reservations whose member is `ACTIVE`. When a member is suspended or deactivated, their `PENDING`/`READY` reservations are cancelled, and any held copy is passed on the same way. [Proposal D-32]

**Fine status**: `UNPAID ──record payment (FR-33)──► PAID`; `UNPAID ──Admin waive + reason (FR-35)──► WAIVED`.

## 6. Date and time rules

- The library is single-branch (§2.6), so all calendar dates (`issue_date`, `due_date`, `return_date`, "today") are computed in one configured timezone: `LIBRARY_TIMEZONE` (default `Africa/Cairo`). [Proposal D-10]
- A loan is overdue when `today > due_date` (and it is not returned).
- Overdue days for a fine = `return_date − due_date` in whole days (0 or negative ⇒ no fine).
- Renewal: `due_date := due_date + loan_period_days` (BR-03).

## 7. Mapping to SRS requirements

| SRS item | Where it is enforced |
|---|---|
| §4.2 unique ISBN / email | Unique indexes + Zod/service validation (FR-10) |
| §4.2 0 ≤ available ≤ total | `CHECK` constraint + transactional updates (FR-11, NFR-11) |
| §4.2 loan → existing book & member | FKs `RESTRICT` |
| §4.2 fine ↔ exactly one loan, loan ≤ 1 fine | `fines.loan_id` NOT NULL + UNIQUE |
| §4.2 keep loans/fines; archive books, deactivate users | No delete paths; `books.archived_at`, `users.status` |
| BR-09 one active reservation per book | Partial unique index |
| FR-06 lockout | `failed_login_attempts`, `locked_until` |
| FR-41 policies | `policy_settings` |
| FR-42 audit | `audit_logs` |
| NFR-02/NFR-14 search at 50k books | `pg_trgm` GIN indexes, paginated queries |

## 8. Open data questions

Recorded in `DECISIONS_AND_QUESTIONS.md`: D-07 (int IDs), D-11/D-12 (status value lists), D-13 (copy edits), D-16 (`collected_by_id`), D-18 (phone optional), D-21 (publisher/year optional), D-22 (book language list).
None of these block the ERD; all are small proposals that keep the SRS entities intact.
