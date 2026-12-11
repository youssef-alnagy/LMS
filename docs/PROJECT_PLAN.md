# Project Plan — Library Management System

> Status: **Approved 2026-12-10**. Phases run back-to-back; each phase is committed and pushed when its gate passes.
> Step-by-step tasks: `IMPLEMENTATION_CHECKLIST.md`. Design: `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `API_DESIGN.md`.

## 1. Goal

Deliver the SRS scope (FR-01…FR-45, NFR-01…NFR-15, BR-01…BR-11) as one clean Next.js application that a university panel can see demonstrated and that a new developer can run, understand and extend.

## 2. Modules → features

| SRS module (§2.2) | Feature folder(s) | FRs | Use cases |
|---|---|---|---|
| Authentication & Accounts | `auth`, `users` | FR-01…06, FR-20 | UC-01, UC-02, UC-07 |
| Catalogue Management | `books`, `authors`, `categories` | FR-07…13 | UC-08, UC-14 |
| Search & Browse | `books` | FR-14…17 | UC-03 |
| Member Management | `members` | FR-18, FR-19 | UC-09, UC-06 |
| Borrowing & Returns | `loans` | FR-21…26 | UC-05, UC-10, UC-11 |
| Reservations | `reservations` | FR-27…31 | UC-04 |
| Fines | `fines` | FR-32…35 | UC-12, UC-06 |
| Notifications | `notifications` (+ `lib/email`, `lib/jobs`) | FR-36, FR-37 | — |
| Reports & Administration | `reports`, `policies`, `audit-log`, `users`, `dashboard` | FR-38…42 | UC-13, UC-15, UC-16 |
| Localization | `i18n/`, `messages/`, `components/layout` | FR-43…45 | all |

## 3. Phases

Each phase ends with: lint ✓, typecheck ✓, tests ✓, `next build` ✓, and the docs updated if anything changed. Dependencies are listed in the Depends column.

| # | Phase | Depends | Deliverables | Done when |
|---|---|---|---|---|
| 0 | **Approval** | — | Docs approved with corrections C-09…C-12 | ✓ Done 2026-12-10 |
| 1 | **Project setup + LMS UI system** | 0 | Next.js app, TS strict, Tailwind v4 with LMS design tokens + fonts, ESLint (import boundaries, no private packages) + Prettier, Vitest, `docker-compose.yml` (Postgres, Mailpit), `.env.example`, next-intl skeleton with `ar`/`en` + RTL; the UI system adapted from toolkit source (`components/ui`, `components/forms` incl. `CustomForm`, `components/table`), `lib/api-client`, `lib/money`; providers (React Query, `DirectionProvider`, confirm host, toaster) | `npm install` works from a clean clone with no private registry; bilingual shell flips RTL/LTR; a demo form and table render in both directions; all checks green |
| 2 | **Database foundation** | 1 | `lib/database` (DataSource singleton, entity registry, naming strategy, `withTransaction`, `BaseService`), migration + seed scripts, all enums, `policy_settings` + `users` entities and first migration, seed admin | Migrations apply on a clean DB; seed creates admin + default policies; hot reload does not create a second pool (verified manually) |
| 3 | **HTTP + auth foundation** | 2 | `lib/http` (`apiHandler`, errors, Zod parsing with translated messages, pagination, CSRF), `lib/auth` (jose JWT, sliding cookie, bcrypt, `requireUser`), `lib/email`, `proxy.ts`; `auth` feature: login + lockout, logout, register (PENDING), me, change password, forgot/reset password; `PATCH /api/me/profile` | Auth tests pass (lockout, pending/suspended, sliding expiry, CSRF, 401/403); login/register/reset pages work in ar + en |
| 4 | **App shell & shared UI** | 3 | App shell + role-based navigation, language switcher (persists preference), status badges, money/date/id formatters, profile page | Navigation correct per role; validation messages translated on client and server in both languages |
| 5 | **Catalogue** | 4 | `categories` (Admin), `authors` (Staff), `books` (Staff CRUD, ISBN validation, archive/unarchive, copy edits); public catalogue search/filter/sort/paging and book details | FR-07…17 covered by tests; catalogue usable by a visitor |
| 6 | **People** | 4 | `members` (list, lookup, create, edit, activate/suspend/deactivate, profile with history tabs); `users` (Admin staff accounts, role change, deactivate) | FR-18…20, FR-38 covered; last-admin and self-change guards tested |
| 7 | **Circulation core** | 5, 6 | `policies` service (read), `audit-log` writer, `notifications` entity + `notify` service + mailer (in-app rows + email), `loans` (issue, return, renew, lookup), fine creation on late return, `reservations` (create, queue position, cancel, hold on return, consume on issue), row locking; Issue/Return desk pages, member loans/reservations pages, Reserve button on book details | Integration tests for all issue/return/renew/reserve rules and the copy-count invariant, including concurrent last-copy and reserve-vs-return tests |
| 8 | **Fines, notifications UI, jobs** | 7 | Fines desk (list, pay), Admin waive with reason, member fines page; notifications UI (list, unread badge, mark read) and bilingual email templates; maintenance jobs (overdue, due reminders, hold expiry) via instrumentation + admin endpoint | FR-26, FR-30, FR-32…37 tested; emails visible in Mailpit in the recipient's language |
| 9 | **Administration & reporting** | 7, 8 | Policies screen (FR-41), audit log viewer (FR-42), four reports with date range (FR-39), Excel export (satisfies FR-40) + print-to-PDF page (C-11), staff and member dashboards | Reports verified against seeded demo data; exports open correctly with Arabic text; NFR-08 verified: issue in ≤ 5 steps from the staff dashboard |
| 10 | **Hardening & localization QA** | 5–9 | Full ar/en pass, RTL audit, responsive (mobile/tablet/desktop), keyboard + labels + contrast (NFR-09), security headers, error pages, search index check on 50k seeded books (NFR-02) | Manual QA checklist complete; catalogue search < 2 s on 50k books locally |
| 11 | **Final verification & handover** | 10 | README (setup, env, scripts, demo accounts, backup/restore), demo seed, docs synced with reality, final lint/typecheck/test/build | Definition of done (brief §16) met, or remaining limitations listed explicitly |

```text
0 → 1 → 2 → 3 → 4 ─┬─► 5 ─┐
                   └─► 6 ─┴─► 7 → 8 → 9 → 10 → 11
```

## 4. Work allocation (brief §12)

- **Opus** owns the foundations and all cross-feature logic: phases 1–4, 7 (circulation rules, transactions), integration and every review.
- **Max two Sonnet agents at a time**, each with explicit, non-overlapping file ownership. Good candidates:
  - Phase 5: agent A takes `categories` + `authors`, agent B takes the public catalogue UI. Opus does the `books` service.
  - Phase 6: agent A takes `members`, agent B takes `users` (admin).
  - Phase 9: agent A takes `reports` + export, agent B takes `audit-log` + `policies` UI.
  - Phase 10: translation completeness pass (`messages/*.json`).
- **Haiku** only for narrow lookups (library docs/version checks).
- Opus reviews every delegated diff against these docs before merging it into the working tree, then runs the full checks.

## 5. Requirements traceability (FR → feature → API)

| FR | Feature | Endpoint(s) / mechanism | Phase |
|---|---|---|---|
| FR-01 | auth | `POST /api/auth/login` | 3 |
| FR-02 | auth | `POST /api/auth/register`; activation via `POST /api/members/:id/status` | 3, 6 |
| FR-03 | auth | `POST /api/auth/logout`; sliding 20-min JWT | 3 |
| FR-04 | auth | `change-password`, `forgot-password`, `reset-password` | 3 |
| FR-05 | lib/http, lib/auth | `apiHandler({ roles })` on every route; role matrix tests | 3+ |
| FR-06 | auth | `failed_login_attempts`, `locked_until`, `423` | 3 |
| FR-07, FR-08, FR-10 | books | `POST/PATCH /api/books` | 5 |
| FR-09 | books | `POST /api/books/:id/archive` | 5 |
| FR-11 | books, loans, reservations | transactional copy counts + CHECK constraint | 5, 7 |
| FR-12 | categories | `/api/categories` (Admin), delete guarded | 5 |
| FR-13 | authors | `/api/authors` (Staff) | 5 |
| FR-14…16 | books | `GET /api/books` (search, filters, sort, paging, availability) | 5 |
| FR-17 | books | `GET /api/books/:id` + details page | 5 |
| FR-18, FR-19 | members | `/api/members/*` | 6 |
| FR-20 | users | `PATCH /api/me/profile`, `change-password` | 3 |
| FR-21…23 | loans | `POST /api/loans` | 7 |
| FR-24 | loans | `POST /api/loans/:id/return` | 7 |
| FR-25 | loans | `POST /api/loans/:id/renew` | 7 |
| FR-26 | loans | `markOverdueLoans` job + due-date checks | 8 |
| FR-27, FR-28, FR-31 | reservations | `POST /api/reservations`, `/cancel`, FIFO queue | 7 |
| FR-29 | loans, reservations | hold on return | 7 |
| FR-30 | reservations | `expireReservationHolds` job | 8 |
| FR-32 | fines, loans | fine created in the return transaction | 7 |
| FR-33 | fines | `POST /api/fines/:id/pay` | 8 |
| FR-34 | fines | `GET /api/me/fines` | 8 |
| FR-35 | fines | `POST /api/fines/:id/waive` | 8 |
| FR-36, FR-37 | notifications | `notificationService.notify` + mailer (7), UI + scheduled reminders (8) | 7, 8 |
| FR-38 | users | `/api/users/*` | 6 |
| FR-39, FR-40 | reports | `/api/reports/*`, export | 9 |
| FR-41 | policies | `GET/PUT /api/policies` | 7 (read), 9 (UI) |
| FR-42 | audit-log | written in services; `GET /api/audit-logs` | 7, 9 |
| FR-43…45 | i18n | next-intl, RTL layout, formatters, preference persistence | 1, 4, 10 |

NFRs: NFR-01/02/14 → indexes + paging + 50k seed check (phase 10); NFR-03/05/06 → phase 3; NFR-04/10/12 → S-10; NFR-07/09/15 and an NFR-01 load check → phase 10 QA; NFR-08 → issue desk (phase 7), verified from the dashboard (phase 9); NFR-11 → transactions (phase 7); NFR-13 → tests in every phase.

## 6. Screens (SRS §3.3.1)

| Screen | Route | Role | Phase |
|---|---|---|---|
| Login / Register / Forgot / Reset | `/[locale]/login`, `/register`, `/forgot-password`, `/reset-password` | All | 3 |
| Catalogue & Book details | `/[locale]`, `/[locale]/books/[id]` | All | 5 |
| Member dashboard | `/[locale]/my` | Member | 9 |
| My loans, reservations / my fines, notifications | `/my/loans`, `/my/reservations` / `/my/fines`, `/my/notifications` | Member | 7 / 8 |
| Profile | `/[locale]/profile` | All logged in | 4 |
| Librarian dashboard | `/[locale]/staff` | Staff | 9 |
| Issue / Return | Dialogs opened from the staff dashboard (member picker) and from a member's details page (member preset); `/staff/issue` and `/staff/return` open the dialog on the dashboard | Staff | 7, redesigned 2026-12-11 |
| Book, author & member management | `/[locale]/staff/books…` (new, edit), `/staff/authors…` (details, new, edit), `/staff/members…` (details, new, edit), `/staff/loans`, `/staff/reservations` | Staff | 5–7 |
| Fines | `/[locale]/staff/fines` | Staff | 8 |
| Admin panel & reports | `/[locale]/admin` (opens the dashboard with the admin summary), `/admin/users…` (details, new, edit), `/admin/categories…` (details, new, edit), `/admin/policies`, `/admin/reports`, `/admin/audit-log` | Admin | 5, 6, 9 |

Every screen has the language switch, translated validation messages, and a confirmation dialog before destructive actions: archive, deactivate, suspend, delete category, waive, cancel reservation, role change (SRS §3.3.1).

## 7. Risks

| Risk | Mitigation |
|---|---|
| TypeORM decorators/metadata under Next bundling and hot reload | Proven in Phase 2 before any feature work (explicit column types, `Relation<>`, `serverExternalPackages`, dev re-init guard) |
| Accidental private dependency | Gate check: `grep -r "@kira-joo\|@skil-dev" package.json src` must be empty before every commit |
| Adapted components drifting from the original toolkit | Intentional: LMS owns its copies (C-09); no sync expected |
| In-process scheduler does not run on serverless hosts | Admin/cron endpoint (D-03) |
| Arabic PDF export | Browser print of an RTL print page (C-11) |
