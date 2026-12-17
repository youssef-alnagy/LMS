# Architecture — Library Management System

> Status: **Approved 2026-12-10** (living document — kept in sync with the implementation). Behaviour comes from `LMS_SRS.pdf`; technical direction from
> `LMS_Project_Brief_for_Claude.md`. Data model: `DATABASE_DESIGN.md`. Endpoints: `API_DESIGN.md`.
> Open items: `DECISIONS_AND_QUESTIONS.md`.

## 1. System shape

One Next.js (App Router) application, TypeScript, running on the Node.js runtime. It contains the UI, the REST API (Route Handlers) and the scheduled maintenance jobs. Its only external dependency is PostgreSQL. It sends no e-mail: every notification is in-app (D-48).

```text
Browser (React, ar/RTL + en/LTR)
   │  HTTPS, HttpOnly session cookie + CSRF header
   ▼
Next.js app ───────────────────────────────────────────────────────────────┐
 │ src/proxy.ts        locale negotiation + coarse page redirects only     │
 │ src/app/[locale]/…  pages (Server + Client Components)                  │
 │ src/app/api/…       Route Handlers  (= SRS "Controller")                │
 │ src/features/*/server  services (= SRS "Service") + TypeORM entities    │
 │ src/lib/database    one shared TypeORM DataSource                       │
 │ src/instrumentation.ts  in-process maintenance scheduler                │
 └──────────────────────────────────┬────────────────────────────────────────┘
                                    ▼
                               PostgreSQL
```

The SRS asks for a layered architecture (§2.5, NFR-13): **presentation** (pages and components) → **business logic** (feature services) → **data access** (TypeORM entities and repositories). The SRS sequence diagrams (Fig. 4/5) map one-to-one: *Web UI* → feature client API helper, *Controller* → Route Handler, *Service* → feature service, *Database* → TypeORM/PostgreSQL.

## 2. Folder structure

Only folders with a real purpose are created. Files use **kebab-case**; React components are named in PascalCase inside their files.

```text
LMS/
  docs/                         design docs (this folder)
  .env.example
  next.config.ts  tsconfig.json
  src/
    proxy.ts                    next-intl locale middleware + redirect unauthenticated users away from protected pages
    instrumentation.ts          registers the maintenance scheduler (Node runtime only)
    app/
      [locale]/
        layout.tsx              <html lang dir>, providers, DirectionProvider
        (public)/               catalogue home, books/[id], login, register, forgot-password, reset-password
        (member)/my/…           member dashboard, loans, reservations, fines, notifications
        (account)/profile/      own profile + change password (all roles, UC-07)
        (staff)/staff/…         librarian dashboard, issue, return, books, authors, members, loans, reservations, fines
        (admin)/admin/…         users, categories, policies, reports, audit-log, jobs
      api/…/route.ts            REST endpoints (no locale segment)
    i18n/                       next-intl routing.ts, request.ts, navigation.ts, messages.ts (pickMessages), intl-scope.tsx
    messages/                   {ar,en}/<feature>.json (common, errors, auth, books, members, loans…) + catalog.ts
    features/
      auth/  users/  members/  books/  authors/  categories/
      loans/  reservations/  fines/  notifications/  policies/
      reports/  audit-log/  dashboard/
    components/                 LMS-owned UI system (adapted from the user's toolkit source, see §9)
      ui/                       primitives: button, badge, card, dialog, confirm-dialog, toast, tabs, dropdown, states, skeleton
      forms/                    custom-form.tsx + fields/ (input, select, combobox, textarea, checkbox, radio, switch, date)
      table/                    data-table, feature-table, pagination, search-input
      layout/                   app shell, role-based nav, language switcher, page header
      shared/                   cross-feature display pieces (status badge, money, date, id text)
    lib/
      database/                 data-source.ts, database.ts (singleton), entities.ts, naming-strategy.ts,
                                transaction.ts, base.service.ts, migrations/, seeds/
      http/                     api-handler.ts, errors.ts, validation.ts, pagination.ts, csrf.ts
      auth/                     jwt.ts, session.ts, password.ts, current-user.ts, roles.ts
      jobs/                     scheduler.ts, run-maintenance.ts (calls feature job functions)
      api-client/               Endpoint type, requester (fetch + CSRF + error parsing), React Query hooks
      money.ts  utils.ts        decimal.js money helpers; `cn()`
      dates/                    library-date.ts (today in LIBRARY_TIMEZONE, date diffs)
    enums/                      client-safe TS enums mirroring PG enums (UserRole, LoanStatus…)
    constants/                  book-languages.ts, routes.ts, limits.ts
```

### 2.1 Inside a feature (Approach B)

```text
features/loans/
  components/        issue-book-form.tsx, return-book-panel.tsx, loans-table.tsx …   (client/server components)
  hooks/             use-loan-lookup.ts                                               (only when needed)
  client/
    loan.api.ts      typed `Endpoint`s for this feature (the ONLY place with /api/loans URLs)
  server/
    loan.entity.ts   TypeORM entity
    loan.service.ts  business rules + queries  (import 'server-only')
    loan.rules.ts    pure functions: computeDueDate, checkIssueEligibility, checkRenewal … (unit-tested)
    loan.rules.test.ts
    loan.jobs.ts     markOverdueLoans, sendDueReminders
  loan.schemas.ts    Zod schemas shared by the client form and the Route Handler (client-safe, no server imports)
  loan.types.ts      client-safe DTO/response types
```

The brief says to keep feature schemas "with that feature's server-side validation code (or another clearly documented location that maintains feature ownership)". The schemas must also be importable by client forms, so they live at the **feature root** (`<feature>.schemas.ts`). They stay feature-owned and contain no server-only code.

### 2.2 Import rules (enforced by review + ESLint `no-restricted-imports`)

1. `features/*/server/**` and `lib/{database,auth,http,jobs}/**` start with `import 'server-only'`.
2. Client Components may import only `components/`, `features/*/{components,hooks,client}`, `*.schemas.ts`, `*.types.ts`, `enums/`, `constants/`, `types/`, `lib/api-client`, `lib/utils`, `lib/money`.
6. **No `@kira-joo/*` or other private package anywhere** (C-09); a test/lint check greps for it.
3. **No barrel `index.ts` files that re-export server code.** A feature may have no `index.ts` at all; import by explicit path.
4. Cross-feature server calls go service → service (e.g. `loanService` calls `reservationService.promoteNextOrRelease(…)`, `fineService.createForLateReturn(…)`, `notificationService.notify(…)`). No feature reaches into another feature's entity repository directly, with one exception: `lib/database/entities.ts` imports every entity to register them.
5. Route Handlers never contain business rules; pages never touch the database except through feature services (Server Components may call services directly for initial data).

## 3. Request flow (example: issue a book, UC-10 / Fig. 4)

```text
IssueBookForm (client)                        features/loans/components/issue-book-form.tsx
  → CustomForm submitEndpoint=loanEndpoints.issue    features/loans/client/loan.api.ts
  → POST /api/loans                            app/api/loans/route.ts
      apiHandler({ roles: STAFF, body: issueLoanSchema })   lib/http/api-handler.ts
        – verifies session cookie, loads current user (must be ACTIVE)
        – verifies CSRF header, parses body with Zod (400 + validationErrors on failure)
      → loanService.issue(input, actor)        features/loans/server/loan.service.ts
          withTransaction: lock book row → eligibility rules → create loan → decrement copies
                           → consume READY reservation if any → audit LOAN_ISSUED
                           → notificationService.notify(LOAN_ISSUED)  (in-app row, same transaction)
      ← 201 { loan receipt }
  ← CustomForm onSuccess → show receipt with due date (UC-10 step 7)
```

## 4. HTTP layer (Route Handlers)

`lib/http/api-handler.ts` is the one small wrapper every route uses. It is not a framework: it does authentication, the role check, CSRF, Zod parsing and error serialisation, then calls a service.

```ts
// app/api/loans/route.ts  (illustrative)
export const POST = apiHandler(
  { roles: STAFF_ROLES, body: issueLoanSchema },
  async ({ body, user }) => created(await loanService.issue(body, user)),
);
```

**Wire contract**, the same one the user's toolkits use, so the adapted `CustomForm`, `FeatureTable` and query hooks (`lib/api-client`) work unchanged:

| Case | Shape |
|---|---|
| Success (single) | The resource JSON as-is (no envelope). `201` on create, `204` on empty. |
| Success (list) | `{ data: T[], total, page, limit, totalPages }` |
| List query | `page` (1-based), `limit` (default 20, max 100), `search`, `sortBy`, `sortOrder` (`ASC`/`DESC`), plus feature filters |
| Error | `{ statusCode, message, error, validationErrors?: [{ field, message }], details? }`, where `error` is a stable machine code (`NO_COPY_AVAILABLE`) and `message` is already translated into the request locale |

Errors are thrown from services as typed `AppError` subclasses (`NotFoundError`, `ConflictError`, `BusinessRuleError(code, details)`, `ForbiddenError`, `UnauthorizedError`) and serialised once by `apiHandler`. Unknown errors are logged server-side and returned as a generic 500, with no stack trace or SQL in responses.

## 5. Authentication and authorization

| Concern | Design |
|---|---|
| Roles | Exactly `ADMIN`, `LIBRARIAN`, `MEMBER` (TS enum + PG enum). `STAFF_ROLES = [LIBRARIAN, ADMIN]`: Admin inherits all Librarian capabilities (SRS §2.3, Fig. 2 note). No permission tables, no dynamic RBAC. |
| Passwords | `bcryptjs`, cost 12. Never logged (NFR-03). Policy: min 8 characters with at least one letter and one digit [Proposal D-09]. |
| Session token | JWT signed with HS256 via `jose` (`sub` = user id, `role`, `iat`, `exp`). `JWT_SECRET` comes from the environment. |
| Storage | `lms_session` cookie: **HttpOnly**, `SameSite=Lax`, `Secure` in production, `Path=/`. JavaScript never reads the token. |
| Inactivity timeout (FR-03) | Token lifetime is 20 min, **sliding**: any authenticated request re-issues the cookie once the token is older than 5 min, *except* background polling routes marked `passive` in `apiHandler` (e.g. `GET /api/me/notifications/unread-count`), which must not keep an idle session alive. 20 min without requests means the cookie has expired and the user is logged out. The client handles `401` by redirecting to login with a "session expired" notice. |
| Per-request check | `apiHandler` verifies the JWT and then loads the user row (one PK lookup). It rejects users who are not `ACTIVE`, and it uses the **DB role**, not the token claim. Deactivation and role changes therefore take effect on the next request. |
| Lockout (FR-06) | The 5th consecutive failure sets `locked_until = now + 15 min`, **resets the counter to 0** and returns `423 ACCOUNT_LOCKED`. While locked, every attempt (even with the right password) returns `423` without checking the password. After the lock expires the user gets a fresh 5 attempts. A successful login resets the counter. A completed password reset also clears the lock [Proposal D-31]. |
| Pending/suspended (UC-01 3b) | Login returns `403` with code `ACCOUNT_PENDING`, `ACCOUNT_SUSPENDED` or `ACCOUNT_DEACTIVATED`, so the UI can show the reason. |
| Password reset (FR-04) | No e-mail (D-48). A librarian (for members) or an admin (for any account) issues a one-time link from the user's detail page: `POST /api/users/:id/password-reset-link` returns `/{locale}/reset-password?token=…` in the user's preferred language. Random 32-byte token, only its SHA-256 is stored, 60 min, single use; issuing a new link invalidates earlier unused ones. Only `ACTIVE` accounts. The staff member hands the link to the user at the desk; the forgot-password page explains this. |
| CSRF (NFR-06) | Double-submit token: at login the server sets a non-HttpOnly `lms_csrf` cookie, and `lib/api-client` sends it back as `X-CSRF-Token`. `apiHandler` requires the two to match on POST/PATCH/PUT/DELETE for authenticated requests. Anonymous mutating endpoints (login, register, forgot/reset) require a same-origin `Origin` header. |
| XSS / SQLi (NFR-06) | React output encoding, no `dangerouslySetInnerHTML`, TypeORM parameterised queries only (raw SQL only with parameters), Zod validation on every input. |
| Page protection | `proxy.ts` redirects unauthenticated visitors away from `/my`, `/staff`, `/admin`, `/profile`, verifying the JWT signature only. Each protected layout also calls `requireUser([roles])` on the server. The **API remains the real enforcement point** (NFR-05). |

## 6. Database access (TypeORM)

- **DataSource cache**: `lib/database/database.ts` exports `getDataSource()`, which caches one initialised DataSource per loaded copy of the entity registry on `globalThis` (D-37). A production server holds two (Route Handlers and page rendering); development hot reload closes stale copies so pools never leak.
- **Entity registry**: `lib/database/entities.ts` lists every feature entity explicitly. Glob patterns do not work once Next bundles the code.
- **Next.js/TypeORM specifics** (validated in Phase 1 before features are built):
  - `tsconfig`: `experimentalDecorators` + `emitDecoratorMetadata`; `reflect-metadata` imported once in `data-source.ts`.
  - Every `@Column` declares its `type` explicitly, and relations use TypeORM's `Relation<T>` wrapper to avoid circular-import metadata problems.
  - `@Entity('table_name')` is always explicit, so minification can never rename tables.
  - `next.config.ts`: `serverExternalPackages: ['typeorm', 'pg']`.
  - Dev hot-reload guard: if the cached DataSource has no metadata for a re-evaluated entity class, it is destroyed and re-initialised (development only).
- **Repositories**: services call `repo(Entity, manager?)` from `database.ts`. The optional `EntityManager` lets the same method run inside a transaction.
- **BaseService** (`lib/database/base.service.ts`): a small typed helper for the genuinely repeated operations, used where it removes boilerplate (authors, categories, books, users), not forced on loans/reservations/fines:

  ```ts
  abstract class BaseService<T extends { id: number }> {
    protected constructor(private readonly entity: EntityTarget<T>) {}
    protected repo(manager?: EntityManager): Repository<T>;
    findById(id: number, manager?: EntityManager): Promise<T | null>;
    getById(id: number, manager?: EntityManager): Promise<T>;               // throws NotFoundError
    findPage(opts: PageOptions<T>): Promise<Paginated<T>>;                   // page/limit/order/where
    create(data: DeepPartial<T>, manager?: EntityManager): Promise<T>;
    update(id: number, patch: DeepPartial<T>, manager?: EntityManager): Promise<T>;
  }
  ```

  There is no generic `delete`: deletion is a business decision (only categories have one, FR-12).
- **Transactions** (NFR-11): `withTransaction(fn)` wraps `dataSource.transaction`. Issue, return, renew, reservation create/cancel/expire, fine payment/waiver, role change and policy change run inside one. Rows that guard capacity are locked with `pessimistic_write` (the `books` row on issue, return, renew, reservation create/cancel/expire and copy edits), so two librarians can never hand out the last copy twice.
- **Notifications**: in-app notification rows are written inside the same transaction as the business change, so they commit or roll back together. There is no post-commit side effect (no e-mail).

## 7. Schema and migration workflow

- `synchronize: false` everywhere. Schema changes go through **TypeORM migrations** in `src/lib/database/migrations/`, run with the TypeORM CLI via `tsx` against `src/lib/database/data-source.ts`.
- npm scripts: `db:migration:generate`, `db:migrate`, `db:revert`, `db:seed`.
- `db:seed` is idempotent. It creates the singleton `policy_settings` row with SRS defaults, one Admin from `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, and (with `--demo`) sample categories, authors, books, librarians and members for the university demo, then sample loans, fines, reservations, notifications and audit entries (only when the database has no loans yet). The demo rows are JSON files in `seeds/data/`, one per table and numbered in seeding order (users, categories, authors, books, loans, fines, reservations). `seeds/demo/` holds one small seeder per table, `validate.ts` (checks every reference once, before anything is written), `helpers.ts`, `derived.ts` (available copies, notifications and audit entries, derived from the rows rather than stored) and `index.ts`, which runs them in order.
- Local Postgres: any PostgreSQL 16 server (the `staging` branch adds a `docker-compose.yml` on port 5433). The tests on `staging` use a separate `lms_test` database (`DATABASE_URL_TEST`).
- Backups (NFR-12) are operational: the README documents a `pg_dump` / `pg_restore` script. Scheduling a daily backup belongs to the future hosting environment.

## 8. Scheduled maintenance (FR-26, FR-30, FR-36)

Three idempotent job functions, owned by their features:

| Job | Owner | Effect |
|---|---|---|
| `markOverdueLoans` | loans | `ACTIVE` loans with `due_date < today` → `OVERDUE`; notify once (`overdue_notified_at`) |
| `sendDueReminders` | loans | `ACTIVE` loans with `today ≤ due_date ≤ today + DUE_REMINDER_DAYS` (2, BR-11) and `due_reminder_sent_at IS NULL` → `LOAN_DUE_SOON` once. The range catches up after a missed run, and renewal resets the flag. |
| `expireReservationHolds` | reservations | `READY` reservations with `expires_at < now` → `EXPIRED`; promote the next in queue or release the copy |

`lib/jobs/run-maintenance.ts` runs all three, in that order, under a PostgreSQL advisory lock, so that two processes never run them concurrently. Reminders and overdue notices are in-app notifications only. The jobs are triggered:

1. **Once a day, at 00:00 library time** (`LIBRARY_TIMEZONE`, `Africa/Cairo`) [D-49]. When `JOBS_ENABLED=true` and the runtime is Node, `instrumentation.ts` starts `lib/jobs/scheduler.ts`. It does **not** run at startup; it checks once a minute whether the current library date has had its run. `runDailyMaintenance(date)` takes the advisory lock, looks for the date in `maintenance_daily_runs`, runs the jobs and then inserts the date. So:
   - a restart during the day finds the date already recorded and does nothing;
   - several app instances cannot run the same day twice (lock + primary key on `run_date`);
   - if the server was down at midnight, the first check after it comes back runs that day's jobs once;
   - a failed run is not recorded and is retried on the next check.
2. **On demand**: `POST /api/admin/jobs/run`, callable by an Admin (the "Run maintenance" card on `/admin/policies`) or by an external cron with `Authorization: Bearer $CRON_SECRET`. A manual run uses the same lock but does **not** record the daily run, so it never skips or replaces the midnight run. The jobs are idempotent, so a manual run followed by the nightly run creates no duplicates.

Correctness never depends on the job having run: the issue/renew/return rules compare against `due_date` directly, so a loan past its due date is treated as overdue even if the job has not marked it yet.

## 9. Frontend

### 9.1 LMS-owned UI system (C-09, C-10)

All components live in `src/components/`. They are adapted from the source of the user's personal toolkits (inventory in `DECISIONS_AND_QUESTIONS.md` §4), with local imports and only public npm dependencies.

| Need | LMS component | Built on |
|---|---|---|
| Design tokens | `src/app/globals.css` `@theme` block: LMS palette (deep teal primary, warm amber accent, slate neutrals, semantic success/warning/danger/info), radii, shadows, focus ring; Arabic + Latin font pairing (IBM Plex Sans Arabic / Inter via `next/font`) | Tailwind v4 |
| Form fields | `components/forms/fields/form-{input,textarea,select,combo-box,checkbox,radio-group,switch,date-picker}.tsx` (RHF `Controller`, label, description, required mark, error) | Radix Select, cmdk |
| Complete form | `components/forms/custom-form.tsx` (`schema`, `defaultValues`, `fields`/`sections`, `columns`, `submitEndpoint` or `onSubmit`, server error mapping, loading/disabled, translated labels, `custom` render slot) | RHF + Zod |
| Tables | `components/table/data-table.tsx` (presentational, sortable headers, row actions with confirm), `feature-table.tsx` (server paging/search/sort/filters, URL sync via `next/navigation`), `pagination.tsx`, `search-input.tsx` | React Query |
| Primitives | `ui/button`, `badge`, `card`, `spinner`, `skeleton`, `empty-state`, `error-state`, `toast` (+ `toaster`), `tabs`, `dropdown-menu`, `dialog`, `confirm-dialog` (`useConfirm()`) | Radix, cva |
| RTL | `DirectionProvider` from `@radix-ui/react-direction` in `[locale]/layout.tsx`; logical utilities only | — |

shadcn/ui conventions (Radix + cva + `cn`) are followed, so a shadcn component can be added for a future gap without creating a second system.

### 9.2 CustomForm with Zod

`CustomForm` takes the feature's Zod `schema` and builds `zodResolver(schema)`. Zod messages are translation keys (`validation.required`, `validation.isbn`…), translated through next-intl when displayed. The required mark is derived from the schema (a non-optional field is required).

With `submitEndpoint`, the form calls the LMS requester. On error, the server's `validationErrors` are set on the matching fields and `message` is shown as a form-level alert. Otherwise `onSubmit(values, form)` is awaited. Small one-off forms may use the field components with `useForm` directly.

### 9.3 Client API helpers

`lib/api-client` provides:
- `Endpoint<{ params, query, body, response }>`
- `requester()`: same-origin `fetch`, JSON/204 handling, `X-CSRF-Token` from the `lms_csrf` cookie, parsing into `ApiError`, and a redirect to login on 401 for protected pages
- `useApiQuery` / `useApiMutation` on React Query

Each feature's `client/<feature>.api.ts` declares its endpoints. No raw `fetch` in components.

### 9.4 Rendering strategy

Pages are Server Components that check the role (`requirePageUser`) and render feature client components. Lists and forms are client components using React Query. Server Components may call feature services directly for read-only first paint (e.g. book details); this is the same service the API uses.

### 9.5 One form per entity (`endpoint` + `oldData`)

Each entity has a single form component for create and edit (`BookForm`, `AuthorForm`, `MemberForm`, `CategoryForm`, `StaffForm`). It receives the endpoint to call (`xApi.create` or `xApi.update`) and, when editing, `oldData` (the record). `oldData` decides the mode: default values, submit params (`{ id }`), the Create/Update label and the success message. The create page renders `<XForm endpoint={xApi.create} />`; the edit page loads the record and renders `<XForm key={record.updatedAt} endpoint={xApi.update} oldData={record} />`. Endpoints are plain `{ url, method }` objects, so server pages can pass them to client forms. Create, edit and details are pages, not dialogs. Issue and Return are the exception: one reusable dialog each, opened from the staff dashboard (member picker) or from a member's page (member preset).

### 9.6 Tables and row actions

`DataTable` renders `rowActions` as the last column with a translated "Actions" header. One or two actions show as compact outlined buttons (icon + label); more go into a "⋯" menu. Destructive actions are flagged and always confirmed with `useConfirm`. The primary column links to the record's details page. Plain-text cells are rendered with `dir="auto"` so mixed Arabic/English data keeps its order; lists of names use `NameList` (`components/shared/name-list.tsx`).

## 10. Localization (FR-43…45)

- **next-intl** with `[locale]` routing (`ar`, `en`; default `ar` [Proposal D-19]). This matches the user's existing `nutrition-client` convention. Messages live in feature files `src/messages/{ar,en}/<feature>.json`; each file's root holds whole namespaces (`books.json` → `books`, `bookLanguages`, `catalogue`), so code keeps `useTranslations("books")`. Shared UI strings (form, table, pagination, status, nav…) are in `common.json`; API errors in the server-only `errors.json`. Server code (request config, API translator, exports) sees every file. Client Components receive only what their route declares: the root layout provides `common`, and each layout/page wraps its tree in `<IntlScope files={[…]}>` (nested next-intl providers replace rather than merge messages, so a page lists every file its client tree needs). `src/messages/messages.test.ts` enforces identical files and keys per locale and one owner per namespace.
- Unknown pages render the translated `[locale]/not-found.tsx` (a `[...rest]` catch-all routes them there); runtime errors render `[locale]/error.tsx` or `app/global-error.tsx`; unknown `/api/*` URLs return the standard JSON 404. Security headers (CSP, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, HSTS in production) are set in `next.config.ts`.
- `[locale]/layout.tsx` sets `<html lang dir>` (`ar` → `rtl`), mounts `DirectionProvider`, the React Query provider, the confirm-dialog host and the toaster.
- Styling uses Tailwind logical utilities only (`ms-/me-/ps-/pe-/start-/end-/text-start`). Physical `left/right` utilities are banned in LMS code, except for icons that must mirror (`rtl:rotate-180`).
- **Language switch (FR-44)**: the switcher changes the URL locale. For a logged-in user it also calls `PATCH /api/me/profile { preferredLanguage }`. At login the user is redirected to their `preferredLanguage`.
- **Formats (FR-45)**: dates and numbers use next-intl `useFormatter` with the `ar` / `en` locale (Arabic month and day names with Latin digits in `ar`) and timezone `LIBRARY_TIMEZONE`, through the shared `DateText` / `DateTimeText` / `MoneyText` / `IdText` components. Identifiers (ISBN, member ID, loan number) are always shown with Latin digits so they match scanners and typed input [Proposal D-23].
- **Server-generated text**: API error messages use the request locale (the `NEXT_LOCALE` cookie, falling back to `Accept-Language`). Notifications use the **recipient's** `preferred_language` (D-17).
- Every string in the LMS components (including aria-labels) comes from the message files (C-12).

## 11. Notifications (FR-36, FR-37)

Notifications are **in-app only**; the app has no e-mail code, SMTP settings or mail dependency (D-48). `notificationsService.notify(manager, { userId, type, params, link })` renders the message in the recipient's language and inserts the `notifications` row inside the caller's transaction. Types: `LOAN_ISSUED`, `LOAN_DUE_SOON`, `LOAN_OVERDUE`, `FINE_CREATED`, `RESERVATION_READY`. Users see them on their notifications page with an unread badge in the header.

## 12. Reports and export (FR-39, FR-40)

`reports` feature: four read-only aggregate queries (most borrowed books, active & overdue loans, fines collected, new members), each filtered by `from`/`to`. **Excel**: server-generated with `exceljs` (`GET /api/reports/{type}/export?format=xlsx`), which satisfies FR-40. **PDF**: a print-optimised report page (`/admin/reports/print?...`, print CSS, correct RTL) and a button that calls `window.print()` so the browser saves it as PDF (C-11). No Puppeteer or server PDF library.

## 13. Testing strategy (NFR-13)

The test suites below live on the `staging` branch; `master` carries the application code only.

| Level | Tool | Scope |
|---|---|---|
| Unit | Vitest | Pure rules: due date, renewal eligibility, issue eligibility, fine amount and cap (Decimal), ISBN validation, lockout window, queue position, policy validation |
| Service integration | Vitest + real PostgreSQL (`lms_test`, migrations applied) | Issue/return/renew/reserve/hold/expire flows, copy-count invariant, last-copy concurrency, fine creation, waiver, audit entries |
| API | Vitest calling exported Route Handler functions with `Request` objects | Auth required, role matrix (403s), CSRF, validation error shape, representative happy paths |
| End-to-end | Playwright (`e2e/`, `npm run test:e2e`) against its own `lms_e2e` database, reset and seeded on every run, app on port 3200 (dev or `E2E_PROD=1` production build) | Use cases UC-01…UC-16 per role (guest, member, librarian, admin), authorization redirects/403s, Issue/Return/reserve flows, an Arabic RTL pass over every main page |
| Manual QA | Per-screen review | ar/RTL + en/LTR on every screen, mobile widths, keyboard navigation, NFR-08 five-step issue flow |

Every phase finishes with lint, typecheck, tests and `next build`.

## 14. Configuration (`.env.example`, placeholders only)

Every variable is documented in `.env.example` (copy it to `.env`; `.env` is git-ignored). Next.js reads `.env`, and the `db:*` scripts load it with `tsx --env-file-if-exists=.env`; real environment variables win. In development `src/lib/config/env.ts` falls back to local defaults; in production `JWT_SECRET` (32+ characters) and `DATABASE_URL` are required. Variables: `DATABASE_URL`, `DATABASE_URL_TEST` (tests on `staging` only; commented out in `.env.example`), `JWT_SECRET`, `APP_URL` (CSRF origin check; Secure cookies in production when `https://`), `LIBRARY_TIMEZONE=Africa/Cairo`, `JOBS_ENABLED`, `CRON_SECRET`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`. Optional and not in `.env.example`: `DB_LOGGING` (default `false`; `true` logs every SQL query).
Installation needs only the public npm registry: `git clone` → `npm install` → create the PostgreSQL database → `cp .env.example .env` (set `DATABASE_URL`) → `npm run db:migrate && npm run db:seed -- --demo` → `npm run dev` (C-09). The README is the step-by-step guide.

## 15. Explicitly out of scope (SRS §1.2 + brief §11)

Online fine payment, e-books, multi-branch, native mobile app, external catalogue integration, barcode/QR generation (Appendix C future), dynamic roles/permissions, microservices, a separate backend, and the user's monorepo/shared business packages. Any `@skil-dev/*` package is excluded per the user's instruction.
