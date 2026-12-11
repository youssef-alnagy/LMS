# Implementation Checklist — Library Management System

> Use after approval. Work top to bottom; phases match `PROJECT_PLAN.md`. Tick items only when
> verified (command output or manual check), not when code is merely written.
> **Gate at the end of every phase:** `npm run lint` · `npm run typecheck` · `npm test` · `npm run build` all pass; no `@kira-joo`/`@skil-dev` references; docs updated if reality differs; commit + push.

## Phase 0 — Approval
- [x] Plan approved by the user (2026-12-10) with corrections C-09…C-12; no open questions

## Phase 1 — Project setup + LMS UI system
- [x] Scaffold Next.js (App Router, TS strict, `src/`, ESLint) with npm; pin Next 16.x / React 19.x; **no private registry, no `.npmrc`**
- [x] Public deps only (DECISIONS §4.2); gate check `grep -rE "@kira-joo|@skil-dev" package.json package-lock.json src` → empty
- [x] Tailwind v4 `globals.css`: LMS `@theme` tokens (palette, radii, shadows, focus ring), Arabic + Latin fonts via `next/font`
- [x] Prettier, ESLint `no-restricted-imports` (client/server boundary, `@kira-joo/*`, `@skil-dev/*`), `server-only`
- [x] Vitest config (unit + integration projects, jsdom for components)
- [x] `docker-compose.yml`: Postgres 16 (`lms`, `lms_test`) + Mailpit
- [x] `.env.example` with every variable in ARCHITECTURE §14 (placeholders only); `.gitignore` covers `.env*` except the example (`af0ffd5`, after the owner granted permission)
- [x] next-intl: `i18n/routing.ts` (`ar` default, `en`), `request.ts`, `navigation.ts`, `proxy.ts`; `messages/{ar,en}/<feature>.json` (split per feature 2026-12-11, `IntlScope` per page)
- [x] UI system adapted from toolkit source (DECISIONS §4.1): `components/ui/*`, `components/forms/fields/*`, `components/forms/custom-form.tsx`, `components/table/*`; all strings via props/translations; logical CSS only
- [x] `lib/api-client` (Endpoint, requester, ApiError, query/mutation hooks), `lib/money.ts`, `lib/utils.ts`, `types/api.ts`
- [x] `[locale]/layout.tsx`: `<html lang dir>`, fonts, React Query provider, `DirectionProvider`, confirm-dialog host, toaster
- [x] Component tests: CustomForm (Zod errors, required mark, server validationErrors mapping), DataTable/Pagination basics
- [x] Verify: shell renders, `/ar` ↔ `/en` flips direction; select/combobox/dialog correct in RTL
- [x] Phase gate

## Phase 2 — Database foundation
- [x] `tsconfig`: `experimentalDecorators`, `emitDecoratorMetadata`; `reflect-metadata` import; `serverExternalPackages: ['typeorm','pg']`
- [x] `lib/database/naming-strategy.ts` (snake_case), `data-source.ts` (options, `synchronize:false`), `entities.ts`, `database.ts` (`globalThis` singleton + dev re-init guard), `transaction.ts`, `base.service.ts`
- [x] `src/enums/*` (UserRole, UserStatus, Language, LoanStatus, ReservationStatus, FineStatus, NotificationType, AuditAction)
- [x] Entities: `users`, `policy_settings`; migration #1 (enums, `pg_trgm`, both tables)
- [x] Scripts: `db:migration:generate`, `db:migrate`, `db:revert`, `db:seed` (idempotent: policies with SRS defaults, admin from env)
- [x] Unit tests: BaseService against the test DB (create/find/page/update)
- [x] Verify: dev server smoke-tested every auth route against Postgres (Phase 3)
- [x] Phase gate

## Phase 3 — HTTP and auth foundation
- [x] `lib/http/errors.ts` (AppError hierarchy + codes), `validation.ts` (Zod parse → translated `validationErrors`), `pagination.ts`, `csrf.ts`, `api-handler.ts`
- [x] `lib/auth/password.ts` (bcryptjs 12), `jwt.ts` (jose HS256), `session.ts` (cookie set/clear/slide), `current-user.ts` (`getCurrentUser`, `requireUser(roles)`), `roles.ts` (`STAFF_ROLES`)
- [x] `lib/email/mailer.ts` (nodemailer; logs and skips when SMTP is unset)
- [x] `password_reset_tokens` entity + migration
- [x] `auth` feature: schemas, service (login + lockout FR-06/D-31, status checks UC-01 3b, register FR-02, change/forgot/reset FR-04), routes (API_DESIGN §2)
- [x] `users` feature: entity already in Phase 2; `PATCH /api/me/profile` (FR-20)
- [x] `proxy.ts` protects `/my`, `/staff`, `/admin`, `/profile`; protected layouts call `requireUser`
- [x] Pages: login, register, forgot-password, reset-password (built with `CustomForm` from Phase 1)
- [x] Tests: wrong password ×5 → 423, correct password during lock → 423, fresh 5 attempts after 15 min (fake clock); `passive` route does not slide the session; PENDING/SUSPENDED/DEACTIVATED → 403 codes; expired token → 401; sliding refresh; CSRF missing → 403; forgot-password does not reveal emails; reset token single-use/expiry
- [x] Phase gate — lint/typecheck/111 tests/build green. Production runtime verified with `next start` after D-36 (24/24 API checks).

## Phase 4 — App shell and shared UI
- [x] `components/layout`: app shell, role-based nav config, language switcher (persists `preferredLanguage` when logged in), user menu, unread-notification badge slot
- [x] `components/shared`: status badges (user/loan/reservation/fine), `MoneyText`, `DateText`, `IdText` (Latin digits)
- [x] Profile page (phone, language, change password)
- [x] Verify: nav per role (unit test + curl as admin; member/staff redirects); validation messages translated client+server (CustomForm + apiHandler tests); FeatureTable URL sync and confirm-in-RTL covered by Phase 1 component tests — visual browser check pending
- [x] Phase gate — lint/typecheck/141 tests/build green; production `next start`: 24/24 API checks + signed-in pages (ar RTL, en LTR); D-37 fix

## Phase 5 — Catalogue
- [x] `categories`: entity, schemas, service (unique name, delete guard), routes (Admin writes, public list), admin page
- [x] `authors`: entity, schemas, service, routes (Staff), staff page
- [x] `books`: entity + `book_authors`, ISBN normaliser/validator (ISBN-10/13 checksum) + tests, service (create, update incl. copy delta rule D-13, archive guard FR-09, unarchive), search query (trigram indexes, filters, sort, paging), routes, migration with indexes
- [x] Staff pages: books list (incl. archived filter), create/edit form (author multi-combobox, category select, language select)
- [x] Public pages: catalogue (search, filters, sort, pagination, availability badge), book details (all data + available copies; the Reserve button is added in Phase 7)
- [x] Tests: ISBN uniqueness/format, archive blocked with active loan/reservation, copy edit below in-use refused, search by title/author/ISBN/category, archived hidden from public (copy increase → queue promotion is tested in Phase 7 once reservations exist)
- [x] Phase gate — lint/typecheck/192 tests/build green; production `next start`: auth 24/24 + catalogue API/pages (public, librarian, admin-only redirect)

## Phase 6 — People
- [x] `members`: service + routes (API_DESIGN §5) incl. lookup by ID/email and status transitions; pages: list, create, edit, profile with tabs (current loans, history, reservations, fines)
- [x] `users`: Admin list/create staff, role change (audit `ROLE_CHANGED`), activate/deactivate; guards (self, last admin)
- [x] Staff dashboard "pending approvals" data available: `GET /api/members?status=PENDING` and `/staff/members?status=PENDING` (counts endpoint in Phase 9)
- [x] Tests: member endpoints reject staff IDs; Librarian cannot reach `/api/users`; role change audited; last admin protected
- [x] Phase gate — lint/typecheck/250 tests/build green; production `next start`: auth 24/24 + people API/pages per role (librarian 403 on /api/users, member 403 on /api/members, page redirects)

## Phase 7 — Circulation core
- [x] `policies`: entity read service (cached per request); `audit-log`: entity + `auditLogService.record(manager, …)` *(done early in Phase 6, D-39)*
- [x] `notifications`: entity + migration; `notificationService.notify` (render in recipient language, insert row in the caller's transaction, queue email for after commit, stamp `email_sent_at`); `lib/email` wired
- [x] `loans`: entity + migration; `loan.rules.ts` (due date, issue eligibility, renewal eligibility, overdue days) with unit tests; service: issue (lock book row, consume READY hold), return (fine + hold/release), renew; lookups; routes (API_DESIGN §7)
- [x] `fines`: entity + migration; `fine.rules.ts` amount = min(days × rate, cap) with Decimal; creation inside the return transaction
- [x] `reservations`: entity + migration (partial unique index); service: create (FR-27, BR-07, BR-09), queue position, cancel (release/promote), `promoteNextOrRelease`; routes (API_DESIGN §8)
- [x] Desk pages: Issue (member ID/email → eligibility summary → ISBN → confirm → receipt; offer reservation on `NO_COPY_AVAILABLE`), Return (ISBN or loan number → pick loan → confirm → shows fine / hold result)
- [x] Member pages: my loans (renew), my reservations (cancel, queue position), Reserve action on book details
- [x] Books: copy increase while a queue exists → promote (D-13); member suspend/deactivate cancels open reservations (D-32)
- [x] Integration tests: every 409 code in API_DESIGN §7–8; copy invariant after issue/return/cancel/expire; two concurrent issues of the last copy → exactly one succeeds; concurrent reserve vs return → no PENDING reservation left beside an available copy; READY hold takes precedence on issue; renew blocked when another member reserved; renew resets reminder flag; fine cap applied; zero-amount fine not created; promotion skips non-ACTIVE members
- [x] Phase gate — lint/typecheck/372 tests/build green; production `next start`: auth 24/24, full circulation cycle 11/11 (issue, no-copy → reserve, renew blocked by reservation, late return → fine + hold, collect hold, renew, on-time return), emails delivered to Mailpit with SMTP set

## Phase 8 — Fines, notifications, jobs
- [x] Fines: staff list + pay (`collected_by_id`, `paid_at`), Admin waive with reason (audit), member "my fines" with unpaid total
- [x] Notifications UI: routes (API_DESIGN §10), bell with unread count (`passive` polling), list, mark read; bilingual email templates finalised
- [x] Jobs: `markOverdueLoans`, `sendDueReminders`, `expireReservationHolds`; `lib/jobs/run-maintenance.ts` (advisory lock); `instrumentation.ts` registration; `POST /api/admin/jobs/run` (Admin or `CRON_SECRET`)
- [x] Tests: jobs idempotent (run twice → one notification); missed run catches up on due reminders; hold expiry promotes next or releases copy; email failure does not roll back; waive requires Admin + reason
- [x] Verify in Mailpit: issue, due-soon, overdue, reservation-ready, fine emails in ar and en
- [x] Phase gate — lint, typecheck, 456 tests, build green; `next start` smoke 24 auth + 11 circulation + 47 Phase 8 checks; emails verified in Mailpit (ar + en)

## Phase 9 — Administration and reporting
- [x] Policies page (Admin) with validation and audit diff
- [x] Audit log page (filters: action, actor, date range)
- [x] Reports: four queries + page with date range and tables; Excel export (`exceljs`, RTL sheet for ar); print page + "Save as PDF" button (C-11)
- [x] Dashboards: `GET /api/dashboard/staff` + page (today's activity, overdue, pending approvals); `GET /api/dashboard/member` + page
- [x] Tests: report date boundaries (inclusive, library timezone), export content-type and Arabic headers, Admin-only access
- [x] Verify NFR-08: issue a book in ≤ 5 steps starting from the staff dashboard
- [x] Phase gate — lint, typecheck, 552 tests, build green; `next start` smoke: Phase 9 47/47 (policy change applies to new loans only, audit diff, dashboards per role, four reports, ar/en xlsx with RTL sheet, print pages) + auth 24/24 + circulation 11/11

## Phase 10 — Hardening and localization QA
- [x] No hard-coded UI strings in LMS code (grep for JSX text literals, aria-label, placeholder, title, alt, toasts: none left); ar/en identical key sets per file (`messages.test.ts`); unused keys removed (`ae0a251`)
- [x] RTL audit of every screen (192 screenshots, 4 roles × ar/en × 375/768/1280; e2e Arabic walk of every page); no physical utilities, enforced by `logical-utilities.test.ts` (`ae0a251`); mixed-script text isolated with `dir="auto"`/`NameList` (`96df33e`)
- [x] FR-45: dates/numbers per locale through `DateText`/`DateTimeText`/`MoneyText`/`IdText`; identifiers in Latin digits (e2e `walk.spec.ts`); date-time formatting identical across engines (`cbde03c`)
- [x] Responsive check at 375 / 768 / 1280 px (NFR-07): no horizontal page scroll; page-header overlap at 768 fixed; keyboard tab pass, visible focus rings, every visible control labelled (NFR-09) (`ae0a251`)
- [x] Security headers in `next.config.ts` (CSP, `X-Frame-Options: DENY`, nosniff, Referrer-Policy, Permissions-Policy, HSTS in production), checked with curl on `next start`; API 500s return a generic body, no stack traces; unknown `/api/*` → JSON 404 (`ae0a251`)
- [x] 404 / error pages in both languages (`not-found`, `[...rest]`, `error`, `global-error`); a signed-in user on another role's route is redirected to their own home (translated page) (`ae0a251`)
- [x] Seed 50,000 books locally (`scripts/perf/seed-50k-books.sql`) → catalogue search 4–160 ms per request (NFR-02); `EXPLAIN` shows the title trigram GIN index; count 52 → 12.5 ms after the UNION rewrite (`af0ffd5`)
- [x] NFR-01 smoke load test against `next start`, 100 concurrent connections, 50k books: catalogue page p97.5 663 ms, book details p97.5 2.09 s, search API p97.5 1.89 s, 0 errors → p95 < 3 s (`af0ffd5`)
- [x] NFR-15: automated pass (`npm run test:e2e:browsers`): page walk + key flows in Firefox, WebKit (Safari engine) and Google Chrome, en and ar, 58/58; Safari hydration differences fixed (`cbde03c`). Edge is not installed on the build machine; it uses the same Chromium engine as Chrome
- [x] Phase gate — lint, typecheck, 426 unit + 240 integration tests, build, e2e 106/106 dev and prod

## Phase 11 — Final verification and handover
- [x] README: prerequisites (Node LTS, Docker), **no private packages or tokens needed**, `npm install`, `docker compose up`, env setup, migrate, seed (`--demo`), run, test, build, demo accounts, backup/restore commands (restore checked into a scratch database), project structure, how to add a feature (`8664135`, `9dab1a5`)
- [x] Docs synced with the implementation (ARCHITECTURE, API_DESIGN, PROJECT_PLAN, DATABASE_DESIGN, DECISIONS) (`40e1ca1`, `ae0a251`)
- [x] Full run from a clean clone following only the README, with an empty npm cache and an empty user npmrc: install, new Docker project with an empty database, migrate, seed `--demo`, dev server + sign-in, lint, typecheck, 426 unit + 240 integration, build, `next start`, e2e 106/106. Not run by the agent: `cp .env.example .env` (the agent may not create `.env` files; the defaults are identical)
- [x] Final (2026-12-11, at `6f12bdb`): lint 0 errors 0 warnings; typecheck clean; unit 78 files / 429 tests; integration 22 files / 245 tests; build OK (inside `test:e2e:prod`); e2e dev 200/200, prod 200/200, browsers (Firefox, WebKit, Chrome × en/ar) 58/58
- [x] Every use case UC-01…UC-16 walked in ar and en on the demo data by the Playwright suite (the `en` and `ar` projects each run every spec, as guest, member, librarian and admin; `6f12bdb`)
- [x] Remaining limitations listed in README §16 (NFR-10/12 depend on hosting, Edge not tested directly, audit scope, single-language categories, empty demo activity)

## Standing rules while implementing
- Never `any`, `@ts-ignore`, or disabled lint rules to get green. Fix the cause.
- Server-only code never imported into client components; no server re-exports through barrels.
- Every mutating route: `apiHandler` with roles + Zod schema; every multi-write operation inside `withTransaction`.
- New user-facing text goes into the feature's `messages/ar/<feature>.json` and `messages/en/<feature>.json` (same keys).
- Never read or use `@skil-dev/*`. `@kira-joo/*` source may be read and adapted into LMS, but never installed, imported, modified or published.
