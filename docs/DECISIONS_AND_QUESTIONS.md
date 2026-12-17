# Decisions and Questions — Library Management System

> Status: **Approved by the user on 2026-12-10** (with the corrections C-09…C-12). IDs are referenced from the other planning docs.
> - **C-** confirmed (from the brief or the user)
> - **S-** SRS conflict or ambiguity, with a proposed resolution
> - **D-** proposed implementation decision (becomes confirmed when the plan is approved)
> - **P-** package inspection finding
> - **Q-** genuine question for the user

## 1. Confirmed decisions (C)

| ID | Decision | Source |
|---|---|---|
| C-01 | One full-stack Next.js app (App Router, TypeScript); REST Route Handlers inside it. No NestJS, no separate backend, no microservices. | Brief §3 |
| C-02 | PostgreSQL + TypeORM, one central DataSource; entities owned by features. | Brief §3, §8; SRS §2.5 |
| C-03 | Tailwind CSS + existing UI packages; React Hook Form + Zod via `@hookform/resolvers`. | Brief §3, §7 |
| C-04 | JWT auth, bcrypt-family hashing, exactly three fixed roles `ADMIN`, `LIBRARIAN`, `MEMBER`; no dynamic RBAC. | Brief §9; SRS §2.3 |
| C-05 | Feature-based structure, Approach B (`client/` + `server/` inside each feature). | Brief §5 |
| C-06 | Arabic (RTL) + English (LTR) throughout. | Brief §10; SRS FR-43…45 |
| C-07 | `@skil-dev/*` packages and their source are **never** inspected, read, copied or depended on. Other personal projects (including under `~/Desktop/code/`) and `@kira-joo/*` source may be inspected. | User instruction, 2026-12-10 |
| C-08 | Plan approved; implementation proceeds through all phases without further approval gates, committing and pushing each phase. | User, 2026-12-10 |
| C-09 | **LMS is standalone.** No `@kira-joo/*` (or any private) package in `package.json`, no private-registry `.npmrc`, no `NODE_AUTH_TOKEN`, no private imports. Useful toolkit source is **copied/adapted into LMS** with local imports. Existing `@kira-joo/*` packages are never modified or published. | User, 2026-12-10 |
| C-10 | **LMS-owned UI system**: components live in `src/components/`, with LMS's own design tokens (palette, type, spacing, radii, shadows, states). No `--ftk-*` tokens or external theme files. shadcn/ui only where it fills a gap, with no duplicate component systems. | User, 2026-12-10 (resolves former Q-03) |
| C-11 | **PDF export (FR-40)** = print-optimised report page + browser Print / Save as PDF. No Puppeteer or server PDF library. Excel stays a real server-generated export. | User, 2026-12-10 (resolves former Q-01) |
| C-12 | Toolkit strings and physical-direction CSS are fixed **in the LMS copies** (all labels translatable, logical CSS only). | Follows from C-09/C-10 (resolves former Q-02) |

## 2. SRS conflicts, gaps and ambiguities (S)

| ID | Issue (SRS reference) | Proposed resolution |
|---|---|---|
| S-01 | The SRS names "Node.js backend", "Controller/Service" layers and endpoints like `/Loans/Issue` (§2.1, §2.5, Fig. 4/5). | Next.js Route Handlers run on Node.js, so the constraint is satisfied. Controller = Route Handler, Service = feature service, layered architecture kept. Endpoint names mapped in `API_DESIGN.md` §17. |
| S-02 | The SRS says the technology choices (§2.6) and the authentication approach (§3.3.3) are "provisional … to be confirmed with the supervisor". | Follow the brief (Next.js, TypeORM, PostgreSQL, JWT in HttpOnly cookie). These remain consistent with the SRS's stated stack. *If the supervisor has asked for something different, tell us; otherwise no action is needed.* |
| S-03 | UC-14 lists "Manage Categories **and Authors**" as Admin-only, but FR-13 says "a Librarian **or** Admin" can add/edit authors. | Follow FR-13 (the more specific requirement): authors = Staff; categories = Admin (FR-12). |
| S-04 | UC-10 step 7 and Fig. 3 say the system "sends a notification" when a book is issued, but FR-36's list does not include it. | Add notification type `LOAN_ISSUED` (in-app, D-48), because UC-10 requires it (D-15). |
| S-05 | The ERD lacks fields that specific FRs require: book `description` (FR-07), archive flag (FR-09), lockout data (FR-06), waiver data (FR-35), password-reset tokens (FR-04), policy storage (FR-41), audit log (FR-42). | Added as **[Derived]** columns/tables in `DATABASE_DESIGN.md`. The ERD entities are otherwise unchanged. |
| S-06 | Reservation "hold" semantics (FR-29) are not modelled: the ERD has no copy entity and `Reservation.Status` values are not listed. | Keep copies as counts (no copy table). A held copy is represented by a `READY` reservation and is **not** counted in `available_copies`. Statuses: `PENDING`, `READY`, `FULFILLED`, `CANCELLED`, `EXPIRED` (D-12, D-13). |
| S-07 | UC-04 shows status "Pending"; FR-02 also uses "Pending" for user accounts. | Separate enums (`UserStatus.PENDING`, `ReservationStatus.PENDING`); no shared meaning. |
| S-08 | FR-39 "active and overdue loans … filtered by date range" does not say which date the range applies to. | Apply the range to `issue_date`, and show loans currently `ACTIVE`/`OVERDUE`. "Most borrowed" uses `issue_date`, "fines collected" uses `paid_at`, "new members" uses `created_at`. |
| S-09 | FR-03 asks for an automatic logout after 20 min of inactivity, which a plain JWT cannot express. | Sliding 20-minute JWT re-issued on activity (ARCHITECTURE §5). |
| S-10 | NFR-04 (HTTPS), NFR-10 (99 % availability) and NFR-12 (daily backup, 4-hour restore) are hosting/operations concerns, and the hosting is "to be confirmed" (§2.4). | Production-ready settings (`Secure` cookies when `APP_URL` is https, HSTS header in production), documented `pg_dump`/restore scripts. The local demo runs over HTTP. Full compliance depends on the future host. |
| S-11 | UC-10/11/12 name only the Librarian as actor, but §2.3 and Fig. 2 say the Admin inherits all Librarian capabilities. | `STAFF_ROLES = [LIBRARIAN, ADMIN]` for every Librarian capability. |
| S-12 | FR-32 creates fines only "for each overdue **returned** book", so an unreturned overdue book has no fine yet and does not trigger BR-07. | Implement literally. A member with an overdue but unreturned book is still blocked from new loans only by the loan limit, not by BR-07. Overdue loans count toward `max_active_loans`. |
| S-13 | BR-07 blocks borrowing and reserving with unpaid fines, but FR-25 (renew) is silent on fines. | Do **not** block renewal on unpaid fines (no SRS basis). Renewal still requires the member to be `ACTIVE` (D-25). |
| S-14 | UC-10 says "member ID (or email)", and §3.3.2 mentions scanning "member numbers"; the ERD has only `UserId`. | The integer `users.id` is the member number (D-07). Lookup accepts ID or email. |
| S-15 | UC-11 allows lookup by ISBN, but several copies of the same ISBN may be on loan at once. | ISBN lookup returns all active loans for that book; the librarian picks one. A loan number returns exactly one. |
| S-16 | The SRS is silent on whether one member may borrow two copies of the same title. | Allow it; no extra rule invented. |
| S-17 | FR-36 overdue notification: once or repeatedly? | Once per loan (`overdue_notified_at`) (D-28). |
| S-18 | UC-04/FR-27 name only the Member as the one who reserves, but UC-10 4a says the system "offers to create a reservation for the member" at the desk. | Staff may create a reservation on a member's behalf (`memberId` required). Cancellation stays Member-only (FR-31). |
| S-19 | FR-40 says "PDF **or** Excel". | Excel export fully satisfies FR-40. PDF is added through a print page + browser Save as PDF (C-11). |

## 3. Proposed implementation decisions (D)

| ID | Proposal | Why |
|---|---|---|
| D-01 | Planning docs live in `docs/`; `CLAUDE.md` at the root. | Brief §13 allows root or `docs/`. |
| D-02 | next-intl with `[locale]` URL segment (`/ar/...`, `/en/...`). | Same convention as the user's `nutrition-client`. Server- and client-side translation and formatting (FR-45) in one small library. |
| D-03 | Maintenance jobs run in-process via `instrumentation.ts` (simple interval), with `POST /api/admin/jobs/run` for demos and an optional external cron (`CRON_SECRET`). A PostgreSQL advisory lock (one SQL call) prevents overlapping runs. | No extra service (brief §11); the endpoint keeps a future serverless deployment possible (brief §3: don't block deployment). |
| D-04 | Staff-created accounts (members by Librarian, staff by Admin) get an initial password typed by the staff member; the user can change it (FR-04). | Simple and works at the demo. Forgotten passwords are reset with a staff-issued one-time link (D-48). |
| D-05 | `bcryptjs` (cost 12) for hashing. | Pure JS, no native build step; the brief allows any established library. |
| D-06 | Zod schemas at the feature root (`<feature>.schemas.ts`), shared by client forms and Route Handlers. | They must be client-safe and still feature-owned (brief §7). |
| D-07 | Integer identity primary keys. | Matches the SRS class diagram; member ID and loan number are typeable/scannable. |
| D-08 | Password reset link valid 60 min, single use, hashed at rest. | FR-04; common practice. |
| D-09 | Password policy: 8–72 characters with at least one letter and one digit. | NFR-03 does not specify; 72 is the bcrypt input limit. |
| D-10 | `LIBRARY_TIMEZONE` env (default `Africa/Cairo`) for all calendar-date logic. | Single-branch library (§2.6); due dates and fines must not drift with server timezone. |
| D-11 | `LoanStatus`: `ACTIVE`, `OVERDUE`, `RETURNED`. | FR-24/26, UC-11. |
| D-12 | `ReservationStatus`: `PENDING`, `READY`, `FULFILLED`, `CANCELLED`, `EXPIRED`. | FR-27…31. |
| D-13 | Copy invariant: `available = total − on loan − held`. Editing `total_copies` shifts `available` by the delta and is refused below the in-use count. If copies are added while a queue exists, they are offered to the queue first (FIFO, FR-28). | Keeps FR-11 and §4.2 constraints true in every path. |
| D-14 | BR-11 reminder offset (2 days) is a constant, not a policy setting. | FR-41's configurable list does not include it. |
| D-15 | Notification types: `LOAN_ISSUED`, `LOAN_DUE_SOON`, `LOAN_OVERDUE`, `RESERVATION_READY`, `FINE_CREATED`, each in-app only (D-48). | FR-36/37 + UC-10 (S-04). |
| D-16 | `fines.collected_by_id` records which staff member took the cash. | Useful accountability; small. *Remove if you prefer strict ERD fields.* |
| D-17 | Notification text is rendered once, in the recipient's `preferred_language`, and stored in `message`. | Matches the ERD `Message` column; no runtime re-translation. |
| D-18 | `phone` is optional at registration and staff creation. | The SRS lists the attribute but not whether it is mandatory. |
| D-19 | Default UI language `ar`; `preferred_language` default `ar`. | Arabic is the SRS's primary language (§1.2 lists it first). Easy to flip. |
| D-20 | Category names are unique. | Avoids duplicate filter options; not stated in the SRS. |
| D-21 | `publisher`, `publication_year` and `description` are optional; `title`, `isbn`, authors (≥1), category, language and copies are required. | FR-07 lists fields without mandatory flags. |
| D-22 | Book language is an ISO 639-1 code chosen from a fixed list (ar, en, fr, de, es, it, …) shown translated. | Enables FR-15 filtering with clean values. |
| D-23 | Identifiers (ISBN, member ID, loan number) are always displayed with Latin digits, including in Arabic mode; other numbers/dates follow the locale. | Matches scanner/typed input (§3.3.2) while satisfying FR-45. |
| D-24 | Staff can un-archive a book. | Archiving is a reversible "hide" (FR-09); otherwise an archived book would be lost forever. |
| D-25 | Renewal requires the member to be `ACTIVE`. | Renewal extends borrowing; suspended members should not extend. |
| D-26 | Policy changes are not retroactive: existing loans keep their due dates, and fines are computed with the policy in force at return time. | Predictable; FR-41 is silent. |
| D-27 | Package manager **npm**; Node.js active LTS; versions pinned at setup (Next 16.x, React 19.x, as in the user's current apps). | The user's personal projects use npm + Next 16 + React 19. The toolkit requires React 19. |
| D-28 | Overdue notification sent once per loan. | S-17. |
| D-29 | Tests: Vitest for unit, service integration against a real `lms_test` Postgres database, and Route Handler tests. Playwright e2e was added in the final round (D-47). | NFR-13: unit tests for the main business rules. |
| D-30 | CSRF: double-submit cookie + `X-CSRF-Token` header for authenticated mutations; `Origin` check for anonymous ones. | NFR-06 explicitly asks for anti-forgery tokens. |
| D-31 | Lockout details: the counter resets when the lock is applied (fresh 5 attempts afterwards); all attempts during the lock return 423 without checking the password; completing a password reset clears the lock. | FR-06 states only "5 failures → 15 min". These keep the rule exact without re-locking forever. The reset link is handed over by staff who have identified the user (D-48). |
| D-32 | Reservations of members who are not `ACTIVE` are skipped during hold promotion; suspending/deactivating a member cancels their `PENDING`/`READY` reservations (held copy passed on). Unpaid fines do **not** skip a member at promotion (they can pay at the desk within the hold period). | Prevents copies being held for people who cannot borrow, without inventing new fine rules. |
| D-33 | Small guards and limits not stated in the SRS: last-active-Admin protection, no self role change/deactivation, policy value bounds (API §11), field length limits and phone format, archived books count as "in use" for category deletion, and `queueLength` shown on book details. Staff role changes are allowed even if the user has loans. | Safety and data hygiene; each is a one-line validation. *Object to any you don't want.* |
| D-34 | Implementation details fixed in Phases 1–2: `cacheComponents: false` in `next.config.ts` (all data pages are dynamic and auth-dependent); entity files do **not** import `server-only` because the TypeORM CLI loads them (services and `lib/*` server modules do); Vitest aliases `server-only` to a stub and the seed runs with `tsx --conditions=react-server`; Docker Postgres is published on host port **5433** to avoid clashing with a local Postgres; Vitest uses native `resolve.tsconfigPaths`. | Keeps the CLI, tests and Next build working with one set of entity files. |
| D-35 | Phase 3 auth details: the 5th wrong password itself returns `423 ACCOUNT_LOCKED` (counter reset to 0, D-31); login runs in a transaction with `SELECT … FOR UPDATE` on the user row; `POST /api/auth/logout` is public so it always clears cookies (CSRF still checked when a session exists); `PATCH /api/me/profile` treats an omitted `phone` as unchanged and `""`/`null` as clear; issuing a reset link invalidates earlier unused tokens (originally forgot-password + e-mail; replaced by D-48); the trigram index on `users.full_name` is migration-only, so remove its `DROP INDEX` from future generated migrations. | Exact, race-free FR-06 behaviour; logout must work with an expired session. |
| D-36 | `experimental.serverMinification: false` in `next.config.ts` (supported in Next 16.5.1). TypeORM keys entity metadata by class name (`target.name`); server minification renamed every entity class to the same short name, so every DB route failed in production with `CircularRelationsError`. The client bundle is still minified. Verified with `next build` + `next start`: 24 production API checks (register, login, lockout, CSRF, profile, change/forgot/reset password, logout, proxy redirect) all pass, and class names survive in `.next/server`. **Long-term option (not done now):** make entity identity independent of minification by pinning each class name (e.g. a small `@NamedEntity("User", "users")` decorator that calls `Object.defineProperty(target, "name", { value })` before `@Entity`), then minification could be re-enabled; Turbopack does not expose a `keep_classnames` setting. Not worth the change for this app: only server code is affected and it runs on Node. | Production must work; smallest verified fix. |
| D-37 | One DataSource per loaded copy of the entity registry, cached on `globalThis` in a map keyed by the `entities` array (`lib/database/database.ts`). A production Next server loads the entity modules twice (Route Handlers vs page rendering), and TypeORM matches metadata by class identity, so a single shared DataSource made every signed-in page fail with `No metadata for "User"`. In development, stale copies from hot reload are closed beyond 4 entries (least recently used). Verified: production pages + API (2 connections), dev before/after an entity edit. | Correct metadata per bundle copy without leaking pools; replaces the earlier dev-only re-init guard, which would have destroyed the shared pool back and forth. |
| D-38 | Phase 5 catalogue details: the `availability=available` filter also excludes archived books (matches `isAvailable`); search escapes `%`/`_`; author-name search uses `EXISTS` so books are never duplicated; category names are unique case-insensitively (service check + `uq_categories_name_ci` on `lower(name)`); the public catalogue is a responsive card grid (tables scroll sideways on phones); the book form sends the full body on edit (the ISBN check excludes the book itself). Demo seed: Arabic-edition ISBNs were later replaced by verified edition ISBNs where one could be found (`cf98606`; two titles keep checksum-valid placeholders, see `seeds/data/04-books.json`). Phase 7 hooks: `booksService.countWaiting` (returns 0) and the copy-increase queue hook in `updateBook`. | Consistent results and safe demo data; reservations arrive in Phase 7. |
| D-39 | Phase 6 people details: member status transitions follow DATABASE_DESIGN §5 plus two closing moves not drawn there — `PENDING → DEACTIVATED` (reject a registration) and `SUSPENDED → DEACTIVATED`; everything else returns `409 INVALID_STATUS_TRANSITION` (`members.rules.ts`). `PATCH /api/users/:id/role` accepts any role (an Admin may promote a member, FR-38); an unchanged role is a no-op without an audit row. The `audit_logs` table and `auditLogService.record` moved from Phase 7 to Phase 6 because role changes must be audited. Migrations are trimmed by hand: the generator always re-emits known drift (see `scripts/generate-migration.mjs`). The Admin "Users & roles" page (`/admin/users`) lists every account, members included, with role/status filters. Phase 7/8 seams for member counts and reservation cancellation live in `features/members/server/member-hooks.ts`. | Lets staff reject sign-ups and close accounts without inventing new statuses; keeps the audit trail complete from the first audited action. |
| D-40 | Phase 7 circulation concurrency: the `books` row (`FOR UPDATE`) is the mutex for every copy-count change; lock order is books → loans/reservations/fines. Issue also takes `pg_advisory_xact_lock(7001, memberId)` so parallel issues to one member cannot exceed the loan limit. Member/staff status changes lock the user row with `FOR NO KEY UPDATE` (not `FOR UPDATE`), which still serialises status changes but no longer deadlocks against loan/fine inserts that take a key-share lock on the user (reproduced in a race test). All freed copies go through one function, `reservationsService.releaseCopies` (return, READY cancel/expiry, suspension, copy increase). A Member passing another member's `memberId` when reserving gets 403. Notifications are in-app only (D-48). | Race-free FR-11/FR-28 behaviour, verified by concurrent integration tests. |
| D-41 | Phase 8 jobs and notifications: `markOverdueLoans` / `sendDueReminders` claim loans in batches of 50 with `FOR UPDATE OF l SKIP LOCKED` (locking only `loans`, never `books`, so no lock-order inversion with return) and are idempotent through `overdue_notified_at` / `due_reminder_sent_at`; reminders cover `today ≤ due ≤ today+2` so a missed run catches up, and renew clears the stamp. `expireReservationHolds` handles each hold in its own transaction (books lock → EXPIRED → `releaseCopies`). `runMaintenance` holds a session-level `pg_try_advisory_lock(7002, 1)`; a concurrent run returns `ran:false`. One failing job does not stop the others, but its error is rethrown afterwards (500 / logged). The in-process scheduler (`instrumentation.ts`) runs only on the Node runtime when `JOBS_ENABLED` is true (once a day since D-49); `POST /api/admin/jobs/run` accepts an Admin session (with CSRF) or `Authorization: Bearer $CRON_SECRET` (constant-time compare, disabled when the secret is empty). The notification bell is shown to Members only: every notification type targets a member, so staff would get an always-empty bell. Fine waivers are Admin-only with a 3–500 character reason and write one `FINE_WAIVED` audit row. | Overdue, reminder, hold-expiry and fine behaviour that is safe to rerun and to run from several processes. |
| D-42 | UI redesign (2026-12-11, owner messages): Issue/Return are one reusable dialog each, opened from the staff dashboard (member picker) or a member's page (member preset), not navigation items; `/staff/issue` and `/staff/return` only open the dialog. Create/edit/details are pages; each entity has one form taking `endpoint` + `oldData` (ARCHITECTURE §9.5). Tables put row actions in a last "Actions" column (1–2 buttons, more in ⋯). `/admin` opens the dashboard, where admins get a library and staff-account summary. | Owner instructions; simplest structure that serves every role. |
| D-43 | One definition of "overdue" for the dashboard and `GET /api/loans?status=OVERDUE`: stored `OVERDUE`, or `ACTIVE` with a due date before today in `LIBRARY_TIMEZONE`; `status=ACTIVE` excludes past-due loans. | The tile, its list and the loans page agreed only after the nightly job ran. |
| D-44 | Categories keep one `name` column (the SRS entity has one); demo categories use plain English names and the demo seed renames the old mixed "English (Arabic)" names once. Bilingual category names would need a schema change and were not requested by the SRS. | Clean demo data without inventing a requirement. |
| D-45 | Security headers in `next.config.ts`: CSP keeps `'unsafe-inline'` for scripts and styles because Next emits inline bootstrap scripts and font styles (a nonce CSP would make every page dynamic); dev adds `'unsafe-eval'` and websockets for hot reload; HSTS only in production. | Strong defaults that work with Next without per-request nonces. |
| D-46 | Catalogue search matches with `b.id IN (… UNION …)` (title trigram, category, author trigram, ISBN branch) instead of one `OR` across joins, and Postgres JIT is off per connection (`options: -c jit=off`). | Measured on 50k books: count 52 → 12.5 ms; search under 100 concurrent connections p97.5 6.0 → 1.9 s. |
| D-47 | Playwright e2e suite in `e2e/` with its own `lms_e2e` database (created if missing, dropped/migrated/seeded every run) and its own server on port 3200; `npm run test:e2e:browsers` repeats the page walk and key flows in Firefox, WebKit and Google Chrome (NFR-15). Date-times are formatted as date + time joined by a translated pattern, with no-break spaces and list bidi isolates normalised, because Safari's Intl output differs from Node's and broke hydration. | Repeatable browser verification for every use case and role; identical server/browser text in every engine. |
| D-48 | No e-mail anywhere (owner request, 2026-12-15). `nodemailer`, the SMTP settings, the mailer, the e-mail templates and `notifications.email_sent_at` are removed; every notification (`LOAN_ISSUED`, `LOAN_DUE_SOON`, `LOAN_OVERDUE`, `FINE_CREATED`, `RESERVATION_READY`) is an in-app row written in the business transaction, in the recipient's language. Password reset without e-mail: the self-service forgot-password request is removed, and staff issue a one-time reset link from the user's detail page (`POST /api/users/:id/password-reset-link`; Librarian → members only, Admin → any account; `ACTIVE` accounts only; 60 min; single use; only the SHA-256 is stored; a new link invalidates earlier ones). The forgot-password page tells the user to ask the library staff. | A secure reset needs an out-of-band channel; for a library demo without e-mail the desk, where staff already verify members (SRS §2.6), is the simplest safe one. Limitation: a user cannot reset a forgotten password without contacting staff. |
| D-49 | Maintenance runs once a day at 00:00 `LIBRARY_TIMEZONE` instead of every 15 minutes, and not at startup (owner request, 2026-12-15). The scheduler checks once a minute; `runDailyMaintenance(date)` takes the advisory lock, skips a date already in `maintenance_daily_runs`, runs overdue → reminders → hold expiry, then records the date. A restart or a second instance therefore never repeats a day, a missed midnight is caught up once at the next check, and a failed run is not recorded and retried. Manual `POST /api/admin/jobs/run` uses the same lock but never records the day. `JOBS_INTERVAL_MINUTES` is removed. | Predictable once-a-day behaviour with no new dependency; safe across restarts and instances. |

## 4. Package inspection findings (P)

Inspected read-only (source):
- `~/Desktop/code/personal/nutrition-workspace/`: `frontend-toolkit-tailwind`, `frontend-toolkit-core` and `toolkit-common`, plus the manifests of `backend-toolkit-next`/`-core`.
- Consumer wiring in `store-platform-staff` and `nutrition-client`.
- Conventions in `out-story`.

No `@skil-dev/*` source was used.

### 4.1 Source copied/adapted into LMS (no runtime dependency on the originals)

| ID | Original (`@kira-joo/…` source) | LMS destination | Adaptation |
|---|---|---|---|
| P-01 | `frontend-toolkit-tailwind/src/components/{input,textarea,checkbox,radio,switch,select,date-picker}` + `form/components/form-*.tsx` + `form/interfaces/base-form-field-props` | `src/components/forms/fields/` | LMS tokens; logical CSS; all labels/placeholders translatable; RHF `Controller` integration kept |
| P-02 | `form/components/custom-form.tsx`, `custom-form-field-renderer.tsx`, `form/interfaces/*` | `src/components/forms/custom-form.tsx` (+ renderer, types) | Takes a Zod `schema` directly (zodResolver + translated messages, required asterisk derived from the schema). Endpoint submit via the LMS API client with server `validationErrors` mapped to fields. Dropped: localized/asset/upload field types, whitelist/FormData building |
| P-03 | `feature/combobox/combo-box-base.tsx`, `form-combo-box.tsx` (cmdk) | `src/components/forms/fields/form-combo-box.tsx` | Static options + async search via the LMS API client; multi-select for book authors |
| P-04 | `components/table/{custom-table,row-actions-cell,…}`, `components/pagination/pagination.tsx`, `components/search-input`, `feature/table/feature-table.tsx` | `src/components/table/` | `DataTable` (presentational) + `FeatureTable` (server paging/search/sort/filters, URL sync through `next/navigation` directly, no router-adapter provider). All aria-labels translatable. Dropped: bulk actions, permission-gated filters |
| P-05 | `components/{button,badge,card,states,spinner,skeleton,toast,page-shell,tabs,dropdown-menu}` | `src/components/ui/` | LMS visual identity; toast placement uses logical `end` |
| P-06 | `components/dialog-system/*` (≈1.5k lines) | **Not copied.** Replaced by a small `ConfirmDialog` + `useConfirm()` on `@radix-ui/react-alert-dialog`, plus a simple `Dialog` on `@radix-ui/react-dialog` (shadcn-style) | Proportionate to LMS needs (confirm destructive actions, SRS §3.3.1) |
| P-07 | `frontend-toolkit-core`: `Endpoint` type, `requester`, query-string builder, `ApiError` parsing, `useRequesterQuery`/`useRequesterMutation` | `src/lib/api-client/` | ~200 lines; same-origin `fetch`, CSRF header, 401 → login redirect. Dropped: storage managers, refresh-auth, permission helpers, upload requester |
| P-08 | `toolkit-common` money helpers (`toMoney`, `roundMoney`), `PaginatedResponse`, `SortOrder` | `src/lib/money.ts`, `src/types/api.ts` | Built on public `decimal.js` |
| P-09 | `components/direction/direction-provider` | **Not copied**; use public `@radix-ui/react-direction` directly | — |

### 4.2 Public npm dependencies LMS installs (planned)

Runtime:
- **Framework:** `next`, `react`, `react-dom`
- **Database:** `typeorm`, `pg`, `reflect-metadata`
- **Validation and forms:** `zod`, `react-hook-form`, `@hookform/resolvers`
- **Data fetching:** `@tanstack/react-query`
- **Localization:** `next-intl`
- **Auth:** `jose`, `bcryptjs`
- **Export and money:** `exceljs`, `decimal.js`
- **UI and styling:** `@radix-ui/react-{select,dropdown-menu,tabs,direction,dialog,alert-dialog,slot}`, `cmdk`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`
- **Server boundary:** `server-only`

Dev:
- **Language and styling:** `typescript`, `tailwindcss` v4 + `@tailwindcss/postcss`
- **Lint and format:** `eslint` + `eslint-config-next`, `prettier`
- **Testing:** `vitest`, `@testing-library/react`, `jsdom`, `@playwright/test` (e2e)
- **Scripts:** `tsx` (TypeORM CLI and seed scripts)
- **Types:** `@types/*`

### 4.3 Intentionally not reused

| ID | Item | Reason |
|---|---|---|
| P-10 | `@kira-joo/backend-toolkit-next` / `-core` | class-validator DTOs, permission-code auth and `puppeteer` conflict with Zod (C-03), fixed roles (C-04) and C-11. Only the error/list **wire shape** is mirrored. |
| P-11 | Localized `{ar,en}` inputs, Cloudinary asset/upload components, charts, asset viewer, side-nav system, permission guard | Not needed by the SRS (no bilingual data, uploads or charts) |
| P-12 | `--ftk-*` tokens / `theme.css` / tailwind preset | Replaced by LMS tokens (C-10) |

## 5. Questions for the user (Q)

None open. Former Q-01 → C-11, Q-02 → C-12, Q-03 → C-10. New genuine blockers will be added here if they arise during implementation.
