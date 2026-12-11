# Library Management System (LMS)

A bilingual (Arabic / English) web application for running a single-branch public library: the catalogue, members,
borrowing and returns, reservations, fines, notifications, reports and administration. It was built as a university
project from the requirements in [`LMS_SRS.pdf`](LMS_SRS.pdf) and is meant to be easy to demonstrate, run locally and
extend.

> **New to the project?** Read sections 1–6, follow [Getting started](#5-getting-started-step-by-step) once, and log in
> with the [demo accounts](#7-demo-accounts). Sections 10–14 explain how to work on the code.

---

## Contents

1. [What the system does](#1-what-the-system-does)
2. [User roles](#2-user-roles)
3. [Technology stack](#3-technology-stack)
4. [Architecture and folder structure](#4-architecture-and-folder-structure)
5. [Getting started (step by step)](#5-getting-started-step-by-step)
6. [Environment variables](#6-environment-variables)
7. [Demo accounts](#7-demo-accounts)
8. [Everyday commands](#8-everyday-commands)
9. [Testing](#9-testing)
10. [Production build](#10-production-build)
11. [Arabic / English and RTL / LTR](#11-arabic--english-and-rtl--ltr)
12. [API structure and important modules](#12-api-structure-and-important-modules)
13. [How to add a feature](#13-how-to-add-a-feature)
14. [Conventions and contributing](#14-conventions-and-contributing)
15. [Troubleshooting](#15-troubleshooting)
16. [Known limitations](#16-known-limitations)
17. [Further documentation](#17-further-documentation)

---

## 1. What the system does

| Area | What you can do |
|---|---|
| **Catalogue** (public) | Browse and search books by title, author, category or ISBN; filter and sort; open a book's details page with its cover, availability, description and related books. |
| **Members** | Register, wait for approval, sign in, edit the profile, change the password, reset a forgotten password by e-mail. |
| **Borrowing** | Staff issue and return books from the dashboard or a member's page; members and staff renew loans. The rules (loan limits, unpaid fines, suspended members, waiting reservations) are enforced on the server. |
| **Reservations** | Members reserve books that are out; when a copy comes back the first member in the queue gets a "ready for pickup" hold for a limited time. |
| **Fines** | Overdue loans accrue a daily fine; staff record cash payments; admins can waive a fine with a reason. |
| **Notifications** | In-app notifications and e-mails for due-date reminders, overdue loans, ready reservations, account approval and more. |
| **Dashboards** | A staff dashboard (today's numbers, what needs attention, recent activity, quick Issue / Return buttons) and a member dashboard (my loans, reservations and fines). |
| **Administration** | Users and roles, staff accounts, categories, authors, library policies (loan period, limits, fine rate…), reports with Excel export and print view, and an audit log. |
| **Background jobs** | Mark overdue loans, add fines, send reminders and expire uncollected reservations, every few minutes. |

The whole interface is available in **Arabic (right-to-left)** and **English (left-to-right)**: `/ar/...` and `/en/...`.

## 2. User roles

There are exactly three roles. Permissions are checked **on the server** for every request; hiding a button in the UI
is never what protects an action.

| Role | Can do |
|---|---|
| **Guest** (not signed in) | Browse the catalogue and book details, register, sign in. |
| **MEMBER** | Everything a guest can, plus: own dashboard, loans, renewals, reservations, fines, notifications and profile. |
| **LIBRARIAN** | Staff dashboard; issue / return / renew; reservations; members (approve, create, edit, suspend); books and authors; record fine payments. |
| **ADMIN** | Everything a librarian can, plus: users and roles, staff accounts, categories, policies, reports, audit log, waiving fines. |

`ADMIN` inherits everything `LIBRARIAN` can do (`STAFF_ROLES = [LIBRARIAN, ADMIN]` in `src/enums`).

## 3. Technology stack

| Concern | Choice |
|---|---|
| Framework | **Next.js 16** (App Router, Turbopack) with **React 19** and **TypeScript** (strict), one app for UI and API |
| API | REST Route Handlers in `src/app/api/**/route.ts` |
| Database | **PostgreSQL 16** with **TypeORM** (migrations only, never `synchronize`) |
| Styling | **Tailwind CSS v4** with LMS design tokens in `src/app/globals.css` |
| UI components | Project-owned components in `src/components` (built on Radix UI and cmdk, shadcn-style) |
| Forms | React Hook Form + **Zod** schemas (shared by client and server) |
| Data fetching | TanStack Query through a small typed client (`src/lib/api-client`) |
| i18n | **next-intl** (`/ar`, `/en`), per-feature message files |
| Auth | JWT (jose) in an HttpOnly cookie + CSRF double-submit token; passwords hashed with bcryptjs |
| E-mail | nodemailer (Mailpit catches every e-mail locally) |
| Money / dates | decimal.js for money (`numeric(10,2)`), library time zone for calendar dates |
| Reports | exceljs (Excel export) |
| Tests | **Vitest** (unit + integration against a real database) and **Playwright** (end-to-end, in the browser) |
| Package manager | **npm**; only public npm packages |

## 4. Architecture and folder structure

```
LMS/
├── src/
│   ├── app/
│   │   ├── [locale]/          Pages (ar/en). (auth)/ login & register, my/ member pages,
│   │   │                      staff/ librarian pages, admin/ admin pages, books/[id] book details
│   │   └── api/               REST Route Handlers (thin: validate, check role, call a service)
│   ├── features/<feature>/    One folder per business feature (books, loans, members, fines…)
│   │   ├── components/        React components of this feature
│   │   ├── hooks/             React hooks of this feature
│   │   ├── client/<feature>.api.ts   Typed endpoint definitions used by the UI
│   │   ├── server/            Entities, services, pure rules, jobs (server-only)
│   │   ├── <feature>.schemas.ts     Zod schemas (used by forms AND by the API)
│   │   └── <feature>.types.ts       DTO types shared by client and server
│   ├── components/            Shared UI: ui/ (buttons, dialogs…), forms/ (CustomForm + fields),
│   │                          table/ (DataTable, FeatureTable, pagination), layout/ (app shell, nav)
│   ├── lib/                   Infrastructure: database/, http/ (apiHandler, errors, CSRF), auth/,
│   │                          api-client/, email/, jobs/, config/env.ts, money.ts, dates.ts
│   ├── messages/{ar,en}/      Translation files, one per feature (+ common.json)
│   ├── i18n/                  next-intl setup, <IntlScope>, locale-aware navigation
│   ├── enums/                 Roles, statuses, audit actions
│   └── proxy.ts               Locale routing + sign-in redirects (Next 16 "proxy", formerly middleware)
├── e2e/                       Playwright end-to-end tests (see e2e/README.md)
├── test/                      Helpers for integration tests (database reset, factories)
├── docs/                      Design documents and checklists (see section 17)
├── scripts/                   Migration generator, private-package guard, performance seed
├── docker/ + docker-compose.yml   Local PostgreSQL + Mailpit
└── public/covers/             Book cover images used by the demo data
```

**How a request flows** (example: a librarian issues a book):

```
Issue dialog (React)  →  loansApi.issue (lib/api-client)  →  POST /api/loans (Route Handler)
  →  apiHandler: session, role, CSRF, Zod validation
  →  loansService.issue: business rules + database transaction (locks the book row)
  →  TypeORM entities  →  PostgreSQL
```

Rules worth knowing before you change anything:

- Route Handlers stay **thin**. Business rules live in services (`features/*/server/*.service.ts`) and pure, unit-tested
  rule functions (`*.rules.ts`).
- Code under `server/` starts with `import "server-only"` and must never be imported by a Client Component.
- Operations that write several rows (issue, return, renew, reserve, pay, waive…) run inside `withTransaction`.
- Money is never a float: use `src/lib/money.ts`. Calendar dates use `LIBRARY_TIMEZONE`.

## 5. Getting started (step by step)

### 5.1 Prerequisites

| Software | Version | Check with |
|---|---|---|
| **Node.js** | 24 LTS recommended (tested); 22.9 or newer required | `node -v` |
| **npm** | 10 or newer (comes with Node) | `npm -v` |
| **Docker Desktop** (or Docker Engine + Compose v2) | any recent version | `docker compose version` |
| **Git** | any recent version | `git --version` |

Docker runs PostgreSQL 16 and Mailpit for you. If you prefer a PostgreSQL you installed yourself, see
[6.2](#62-using-your-own-postgresql).

Free ports needed: **3000** (app), **5433** (PostgreSQL), **1025** and **8025** (Mailpit).

### 5.2 Install and run

```bash
# 1. Get the code
git clone <repository-url> LMS
cd LMS

# 2. Install dependencies (public npm registry only, no tokens needed)
npm install

# 3. Create your local configuration (the defaults work out of the box)
cp .env.example .env            # Windows PowerShell: Copy-Item .env.example .env

# 4. Start PostgreSQL and Mailpit in Docker
docker compose up -d
docker compose ps                # wait until postgres shows "healthy"

# 5. Create the database tables
npm run db:migrate

# 6. Add the first admin, default policies and the demo data (staff, members, authors, books)
npm run db:seed -- --demo

# 7. Start the app
npm run dev
```

Open **http://localhost:3000/ar** (Arabic) or **http://localhost:3000/en** (English) and sign in with one of the
[demo accounts](#7-demo-accounts). E-mails the app sends (password reset, notifications) appear in Mailpit at
**http://localhost:8025**.

To stop: `Ctrl+C` for the app, `docker compose stop` for the database (your data is kept in a Docker volume).

### 5.3 Starting from scratch again

```bash
docker compose down -v      # deletes the database volume (all local data)
docker compose up -d
npm run db:migrate
npm run db:seed -- --demo
```

## 6. Environment variables

All variables are documented in [`.env.example`](.env.example). Copy it to `.env` and adjust. `.env` is git-ignored;
**never commit it**. Next.js and the `npm run db:*` scripts both read `.env`; a real environment variable always wins.

| Variable | Default (dev) | Purpose |
|---|---|---|
| `APP_URL` | `http://localhost:3000` | Public URL, used in links inside e-mails |
| `JWT_SECRET` | dev placeholder | Signs the session cookie. **Required in production, at least 32 characters** |
| `LIBRARY_TIMEZONE` | `Africa/Cairo` | "Today", due dates and overdue checks use this time zone |
| `DATABASE_URL` | `postgres://lms:lms@localhost:5433/lms` | Main database. **Required in production** |
| `DATABASE_URL_TEST` | `postgres://lms:lms@localhost:5433/lms_test` | Database used by the integration tests (wiped by them) |
| `DB_LOGGING` | `false` | `true` prints every SQL query |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` | Mailpit on `localhost:1025` | Outgoing e-mail |
| `JOBS_ENABLED` | `true` | Run the background jobs inside the server |
| `JOBS_INTERVAL_MINUTES` | `15` | How often the jobs run |
| `CRON_SECRET` | empty | Optional: allows an external scheduler to call `POST /api/admin/jobs/run` |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | `admin@library.local` / `Admin12345` | The first admin created by `npm run db:seed` |

Generate a strong secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 6.1 Databases

`docker compose up -d` creates two databases on port **5433** (user and password `lms`):

- `lms`: the app's database (development and demo);
- `lms_test`: used by `npm run test:int` (created by `docker/postgres-init.sql`; the tests empty it on every run).

The end-to-end tests create and reset their own database, `lms_e2e` (see [9.3](#93-end-to-end-tests-playwright)).

### 6.2 Using your own PostgreSQL

Create a user and the two databases, enable `pg_trgm` permission (the first migration runs
`CREATE EXTENSION IF NOT EXISTS pg_trgm`, so the user needs to own the database), then point `DATABASE_URL` and
`DATABASE_URL_TEST` at them in `.env`:

```sql
CREATE USER lms WITH PASSWORD 'lms';
CREATE DATABASE lms OWNER lms;
CREATE DATABASE lms_test OWNER lms;
```

### 6.3 Migrations and seeding

| Command | What it does |
|---|---|
| `npm run db:migrate` | Applies all pending migrations from `src/lib/database/migrations` |
| `npm run db:revert` | Reverts the most recent migration |
| `npm run db:migration:generate -- <Name>` | Compares the entities with the database and writes a new migration file |
| `npm run db:seed` | Creates the default library policies and the first admin (idempotent) |
| `npm run db:seed -- --demo` | Also adds demo staff and members, categories, authors with biographies, and books with covers and descriptions (no loans: create those in the app) |
| `npm run db:test:migrate` | Applies migrations to `DATABASE_URL_TEST` |

The schema is changed **only through migrations** (`synchronize` is off). After editing an entity: generate a
migration, read it, run it, commit both. Seeds can be run repeatedly; existing rows are left alone.

### 6.4 Backup and restore

With the Docker database (no local PostgreSQL tools needed):

```bash
# Backup to a file in the current folder
docker compose exec -T postgres pg_dump -U lms -Fc lms > lms-backup.dump

# Restore it (replaces the current contents of the lms database)
docker compose exec -T postgres pg_restore -U lms -d lms --clean --if-exists < lms-backup.dump
```

Keep backups out of the repository; they contain personal data and password hashes.

## 7. Demo accounts

Created by `npm run db:seed -- --demo`:

| Role | E-mail | Password | Notes |
|---|---|---|---|
| ADMIN | `admin@library.local` | `Admin12345` | From `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` |
| LIBRARIAN | `librarian@library.local` | `Librarian123` | |
| MEMBER | `member1@library.local` | `Member123` | Active member |
| MEMBER | `member2@library.local` | `Member123` | Active member |
| MEMBER (pending) | `pending@library.local` | `Member123` | Waiting for approval, cannot sign in until a librarian approves |

**Use them safely:** these passwords are public. They exist only for local development and demonstrations. Never seed
demo data into a database that is reachable from the internet, and set your own `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD` before running `npm run db:seed` anywhere real.

A good 5-minute demo: sign in as the librarian → issue a book from the dashboard → open the member's page → return
it; sign in as `member1` → reserve an unavailable book; switch the language with the button in the header.

## 8. Everyday commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 (hot reload) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no output files |
| `npm run format` | Prettier (rewrites files) |
| `npm test` | All Vitest tests (unit + integration; needs Docker running) |
| `npm run build` / `npm run start` | Production build / start it |
| `npm run check:private` | Fails if a private package sneaks into the project |

Before you push, run: `npm run lint && npm run typecheck && npm test && npm run build`.

## 9. Testing

### 9.1 Unit tests

```bash
npm run test:unit
```

Fast tests for pure rules (`*.rules.test.ts`), helpers, schemas and React components (jsdom + Testing Library).
They sit next to the code as `*.test.ts(x)`.

### 9.2 Integration tests

```bash
npm run db:test:migrate     # first time, and after adding a migration
npm run test:int
```

Files named `*.int.test.ts` run services against the real `lms_test` database, which is emptied before each test.
Never point `DATABASE_URL_TEST` at a database you care about.

### 9.3 End-to-end tests (Playwright)

```bash
npx playwright install chromium   # first time only: downloads the browser
npm run test:e2e                  # all tests, against a dev server
npm run test:e2e:prod             # same tests against a production build
npm run test:e2e:ui               # interactive runner, handy while writing tests
npm run test:e2e:browsers         # page walk + key flows in Firefox, WebKit (Safari) and Google Chrome
                                  # (first: npx playwright install firefox webkit; needs Google Chrome installed)
```

The suite starts its own app on port **3200** with its own database **`lms_e2e`**, which it drops, migrates and seeds
with the demo data at the start of every run, so it never touches your `lms` data and every run starts from the same
state. Docker must be running. Tests are grouped by use case (UC-01…UC-16), run as guest, member, librarian and admin,
and in both English and Arabic. The HTML report is written to `playwright-report/` (`npx playwright show-report`).
Details and how to add a test: [`e2e/README.md`](e2e/README.md).

## 10. Production build

```bash
npm run build
JWT_SECRET="<at least 32 random characters>" \
DATABASE_URL="postgres://user:password@host:5432/lms" \
APP_URL="https://your-host" \
npm run start                      # add  -- -p 8080  to choose the port
```

- In production the server refuses to work without `JWT_SECRET` and `DATABASE_URL`: it logs
  `Missing required environment variable …` and serves no pages until you restart it with the variable set.
- Run `npm run db:migrate` against the production database before starting a new version.
- Run `npm run db:seed` (without `--demo`) once to create the first admin and default policies.
- Configure real SMTP settings so e-mails are delivered.
- Security headers (CSP, frame, content-type, referrer and permissions policies; HSTS in production) are set in
  `next.config.ts`.
- If you run more than one server instance, set `JOBS_ENABLED=false` on all but one, or disable them everywhere and call
  `POST /api/admin/jobs/run` with `Authorization: Bearer $CRON_SECRET` from an external scheduler.

## 11. Arabic / English and RTL / LTR

- Every page lives under a locale: `/ar/...` (default, right-to-left) or `/en/...` (left-to-right). The language button
  in the header switches between them and remembers the choice; signed-in users also have a preferred language used
  for their e-mails.
- `<html lang dir>` is set per locale, and the layout uses **logical** Tailwind utilities (`ms-*`, `me-*`, `ps-*`,
  `pe-*`, `start-*`, `end-*`, `text-start`) so it mirrors automatically. Never use `ml-`, `mr-`, `pl-`, `pr-`, `left-`,
  `right-`; a unit test checks this.
- Text typed by users (book titles, names) can be in either language, so it is rendered as its own bidi island
  (`dir="auto"`, `NameList`, `UserText`).
- Dates, numbers and money are formatted with the locale (`DateText`, `useFormatter`, `src/lib/money.ts`). Identifiers
  (ISBN, member number, loan number) always use Latin digits.

### Adding or changing translations

1. Strings live in `src/messages/{ar,en}/<feature>.json`; shared strings (buttons, table labels…) in `common.json`.
   **Both files must have exactly the same keys**; a unit test fails otherwise.
2. In a component: `const t = useTranslations("loans");` then `t("issue.title")`. Server code uses `getTranslations`.
3. Client components only receive the files their page asks for. Wrap the page in
   `<IntlScope files={["loans", "members"]}>` and list every feature file its client components use (scopes do not
   merge with parent scopes). Forgetting a file shows the raw key (`loans.issue.title`) on screen.
4. A brand-new message file must also be added to `src/messages/catalog.ts`.
5. No user-visible text in components: labels, placeholders, `aria-label` and `title` all come from message files.

## 12. API structure and important modules

All endpoints are under `/api` and return JSON. Lists look like
`{ data, total, page, limit, totalPages }` and accept `page`, `limit`, `sortBy`, `sortOrder` (`ASC`/`DESC`) and filters.
Errors look like `{ statusCode, message, error, validationErrors? }` with a translated `message`.

| Group | Endpoints (selection) | Who |
|---|---|---|
| Auth | `POST /api/auth/{register,login,logout,forgot-password,reset-password,change-password}`, `GET /api/auth/me` | public / signed in |
| Catalogue | `GET /api/books`, `/api/books/:id`, `/api/books/:id/related`, `/api/categories`, `/api/authors` | public |
| Books | `POST/PATCH /api/books…`, `/api/books/:id/archive`, `/api/books/by-isbn/:isbn` | staff |
| Members | `/api/members`, `/api/members/:id`, `/api/members/:id/status`, `/api/members/lookup` | staff |
| Circulation | `POST /api/loans` (issue), `/api/loans/:id/return`, `/api/loans/:id/renew`, `/api/loans/active-lookup` | staff (renew: member too) |
| Reservations | `/api/reservations`, `/api/reservations/:id/cancel` | member / staff |
| Fines | `/api/fines`, `/api/fines/:id/pay` (staff), `/api/fines/:id/waive` (admin) | staff |
| My account | `/api/me/{profile,loans,reservations,fines,notifications}` | member |
| Dashboards | `/api/dashboard/staff`, `/api/dashboard/member` | staff / member |
| Admin | `/api/users…`, `/api/policies`, `/api/reports/*` (+ `/export`), `/api/audit-logs`, `/api/admin/jobs/run` | admin |

The full contract (every endpoint, role, error code and business rule) is in [`docs/API_DESIGN.md`](docs/API_DESIGN.md).

Modules you will meet first:

| File | Role |
|---|---|
| `src/lib/http/api-handler.ts` | Wraps every Route Handler: session, role check, CSRF, Zod validation of params/query/body, error mapping |
| `src/lib/auth/*` | JWT session cookie, `requirePageUser` page guard, password hashing |
| `src/lib/api-client/*` | `endpoint<…>()` definitions and `useApiQuery` / `useApiMutation` hooks used by components |
| `src/lib/database/*` | DataSource, `withTransaction`, migrations, seeds, entity registry (`entities.ts`) |
| `src/components/forms/custom-form.tsx` | Schema-driven form used by every create/edit page |
| `src/components/table/*` | `DataTable` / `FeatureTable` with search, filters, sorting, pagination and row actions |
| `src/lib/jobs/*` + `features/*/server/*.jobs.ts` | Scheduled maintenance jobs |

## 13. How to add a feature

Example: a new "events" feature.

1. **Entity and migration**: `src/features/events/server/event.entity.ts`; register it in
   `src/lib/database/entities.ts`; `npm run db:migration:generate -- AddEvents`; review the file; `npm run db:migrate`.
2. **Schemas and types**: `events.schemas.ts` (Zod for create/update/list query) and `events.types.ts` (DTOs).
3. **Service**: `server/events.service.ts` (starts with `import "server-only"`) with the business rules; put pure rules
   in `events.rules.ts` and unit-test them; add `*.int.test.ts` for the service.
4. **API**: `src/app/api/events/route.ts` and `[id]/route.ts` using `apiHandler({ roles, body, query, params }, …)`.
   Keep handlers to a few lines. Document the endpoints in `docs/API_DESIGN.md`.
5. **Client endpoints**: `client/events.api.ts` with `endpoint<{ body; response }>("POST", "/events")`.
6. **UI**: components in `components/`, pages in `src/app/[locale]/…/page.tsx` (guard with `requirePageUser`, wrap in
   `<IntlScope files={["events"]}>`), translations in `src/messages/{ar,en}/events.json` + `catalog.ts`, and a nav entry
   in `src/components/layout/nav-config.ts` if needed.
7. **Tests**: unit, integration, and an e2e test in `e2e/tests/` for the main journey.

### The shared Create / Update form pattern (`endpoint` + `oldData`)

Each entity has **one** form component used for both creating and editing. It receives the API endpoint to call and,
when editing, the existing record:

```tsx
export function CategoryForm({
  endpoint,          // categoriesApi.create  or  categoriesApi.update
  oldData,           // the record when editing; absent when creating
}: {
  endpoint: typeof categoriesApi.create | typeof categoriesApi.update;
  oldData?: CategoryDto;
}) {
  const isEdit = Boolean(oldData);
  return (
    <CustomForm
      schema={createCategorySchema}                       // same Zod schema the API validates with
      defaultValues={toCategoryFormValues(oldData)}       // record values, or empty defaults
      fields={fields}
      submitEndpoint={endpoint}                           // POST when creating, PATCH when editing
      submitParams={oldData ? { id: oldData.id } : undefined}
      submitLabel={isEdit ? tc("update") : tc("create")}
      onSuccess={…invalidate queries, toast, go to the details page…}
    />
  );
}
```

- Create page: `<CategoryForm endpoint={categoriesApi.create} />`
- Edit page: load the record, then `<CategoryForm endpoint={categoriesApi.update} oldData={category} />`

Fields, validation and submit logic therefore exist once. Each feature keeps its own fields and schema; there is no
generic "form for everything". Create, edit and details are normal pages (not dialogs). Live examples:
`features/{books,authors,members,categories,users}/components/*-form.tsx`.

## 14. Conventions and contributing

- **Reuse before you build**: form fields (`components/forms/fields`), `CustomForm`, `DataTable` / `FeatureTable`,
  dialogs and `useConfirm`, toasts. Do not create a second input, select, table or form system.
- **Tables**: the main column links to the details page; row actions go in the last "Actions" column (1–2 actions as
  buttons, more in the ⋯ menu); destructive actions always ask for confirmation.
- **Styling**: use the design tokens from `globals.css` (`bg-surface`, `text-muted-foreground`, `border-border`…),
  not hard-coded colours; logical direction utilities only.
- **Files** are kebab-case. Feature code stays in its feature folder; cross-feature logic goes service → service.
- **No barrel files** that re-export server modules; never import `server/` code from a Client Component.
- **Dependencies**: public npm packages only; keep them few. Ask the team before adding one.
- **Secrets**: never commit `.env`, tokens or passwords.
- **Git**: small commits with a clear message; branch for larger work and open a pull request; never force-push `main`.
  Before pushing: `npm run lint && npm run typecheck && npm test && npm run build` (and `npm run test:e2e` for UI
  changes).
- **Requirements**: behaviour comes from `LMS_SRS.pdf`; if something conflicts, record it in
  `docs/DECISIONS_AND_QUESTIONS.md` instead of silently changing it.

## 15. Troubleshooting

| Problem | Fix |
|---|---|
| `ECONNREFUSED 127.0.0.1:5433` | Docker is not running or Postgres is still starting: `docker compose up -d`, then `docker compose ps` until healthy. |
| `relation "…" does not exist` | Run `npm run db:migrate` (or `npm run db:test:migrate` for tests). |
| Port 3000 / 5433 already in use | Stop the other program, or run `npm run dev -- -p 3001`; for the database change the port in `docker-compose.yml` and `DATABASE_URL`. |
| Raw keys like `books.catalogue.title` on screen | The page's `<IntlScope files>` is missing that message file. |
| Pages reload in a loop in dev | Stop the dev server, delete `.next/dev`, start it again. |
| Sign-in works but actions fail with 403 | The CSRF cookie is missing: sign out and in again; API tools must send the `x-csrf-token` header (see `docs/ARCHITECTURE.md`). |
| `npm run start` logs `Missing required environment variable JWT_SECRET` and serves nothing | `JWT_SECRET` (32+ characters) and `DATABASE_URL` are required in production. |
| `npm install` warns that packages "have install scripts not yet covered by allowScripts", or about an `eslint` peer dependency | Harmless with npm 11: the project installs, builds and passes its tests without running those scripts. |

## 16. Known limitations

- Single library branch, cash fines only, no online payments, no barcode scanner integration (out of scope in the SRS).
- Category names are stored in one language (the SRS entity has a single `name`); the demo data uses English names.
- Background jobs run inside the web server process by default; see section 10 for multi-instance setups.
- Performance was measured locally with 50,000 books (catalogue search ≈ 20–160 ms per request; under 100 concurrent
  connections p97.5 < 2.1 s); see `scripts/perf/seed-50k-books.sql` to repeat it.
- 99 % availability (NFR-10) and daily backups (NFR-12) depend on the hosting: the app provides the backup and restore
  commands (section 6.4), but scheduling them and monitoring uptime is the host's job.
- Cross-browser tests run in Chromium, Google Chrome, Firefox and WebKit (Safari). Microsoft Edge was not tested
  directly; it uses the same Chromium engine.
- The audit log records the actions the SRS lists (loans, fine waivers, role and policy changes); edits to books,
  members and staff profiles are not audited.
- The demo seed creates no loans, reservations or fines, so dashboards and reports start empty until you use the app.

## 17. Further documentation

| Document | Contents |
|---|---|
| [`LMS_SRS.pdf`](LMS_SRS.pdf) | The requirements: FR-01…45, NFR-01…15, business rules, use cases UC-01…16, diagrams |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Structure, boundaries, auth, database, i18n, jobs, testing |
| [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) | Tables, constraints, state machines |
| [`docs/API_DESIGN.md`](docs/API_DESIGN.md) | Every endpoint with access rules and errors |
| [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) | Phases, traceability from requirements to code |
| [`docs/IMPLEMENTATION_CHECKLIST.md`](docs/IMPLEMENTATION_CHECKLIST.md) | Ordered tasks and phase gates |
| [`docs/MASTER_REQUIREMENTS_CHECKLIST.md`](docs/MASTER_REQUIREMENTS_CHECKLIST.md) | Every requirement with its status and verification evidence |
| [`docs/DECISIONS_AND_QUESTIONS.md`](docs/DECISIONS_AND_QUESTIONS.md) | Decisions taken and why |
| [`e2e/README.md`](e2e/README.md) | How the end-to-end suite works |
| [`CLAUDE.md`](CLAUDE.md) | Short rules for AI coding assistants working on this repository |
