# End-to-end tests (Playwright)

Browser tests of the real app: every role (guest, member, librarian, admin), English and Arabic, against a real
PostgreSQL database and a real Next.js server. They never touch the demo database.

## Prerequisites

```bash
docker compose up -d                 # PostgreSQL (port 5433) and Mailpit (http://localhost:8025)
npx playwright install chromium      # once; the main suite uses Chromium
npx playwright install firefox webkit   # once, only for npm run test:e2e:browsers
```

The suite creates the database `lms_e2e` on the same PostgreSQL server the first time it runs (the `lms` user from
docker-compose may create databases) and resets it on every run.

Mailpit is needed by one test (the password-reset e-mail); that test is skipped when Mailpit is not running.

## Run

```bash
npm run test:e2e                 # everything in English and Arabic, dev server (about 4 minutes)
npm run test:e2e:prod            # the same against `next build && next start`
npm run test:e2e:ui              # Playwright UI mode
npm run test:e2e:browsers        # NFR-15: page walk + key flows in Firefox, WebKit (Safari) and Google Chrome, en and ar
npx playwright test e2e/tests/fines.spec.ts --project=en     # one file, one language (--project=ar for Arabic)
npx playwright show-report       # open the HTML report of the last run
```

Nothing else is needed: Playwright starts the app itself on **port 3200** (so it does not collide with `npm run dev`
on 3000) and stops it afterwards.

## How isolation works

- **Own database.** The tests use `postgres://lms:lms@localhost:5433/lms_e2e` (override with `E2E_DATABASE_URL`).
  [`reset-db.ts`](reset-db.ts) refuses to run on a database whose name does not end in `_e2e`.
- **Reset on every run.** Before the server starts (see `webServer` in [`playwright.config.ts`](../playwright.config.ts))
  `reset-db.ts` drops the `public` schema, runs the migrations and seeds the demo data
  (`npm run db:seed -- --demo`): the accounts below, the demo catalogue, one pending registration.
- **Own server.** The app runs on port 3200 with `JOBS_ENABLED=false`, `APP_URL=http://localhost:3200` and a test-only
  `JWT_SECRET` (see [`env.ts`](env.ts)). With `E2E_PROD=1` it is built and started in production mode instead.
- **Tests create their own data.** A test that changes something makes a fresh member, book (unique ISBN) or fine through
  the API ([`helpers/data.ts`](helpers/data.ts)), so tests do not depend on each other or on their order. Two workers
  run files in parallel. The only shared state a test edits is a library policy value, which it restores.
- **Time travel.** The app has no clock to move, so overdue loans are made by back-dating a loan row directly in
  `lms_e2e` ([`helpers/db.ts`](helpers/db.ts)); the app then behaves exactly as if the days had passed.

Seeded accounts (see [`env.ts`](env.ts)): `admin@library.local`, `librarian@library.local`, `member1@library.local`,
`member2@library.local`, `pending@library.local` (awaiting approval).

## Layout

| Path | What |
|---|---|
| `playwright.config.ts` | projects, web server, timeouts |
| `reset-db.ts` | drops, migrates and seeds `lms_e2e` |
| `setup/auth.setup.ts` | signs in once per role through the login form and saves `e2e/.auth/<role>.json` (git-ignored) |
| `fixtures.ts` | `pageAs(role)`, `pageFor(creds)`, `apiAs(role)`, `apiFor(creds)`, `t(key)`, `url(route)` |
| `helpers/i18n.ts` | reads `src/messages/{ar,en}/*.json`, so tests use the app's own strings (`t("auth.login.submit")`) |
| `helpers/ui.ts` | combobox/select pickers, confirm dialog, table row actions, raw-key and console-error watchers |
| `helpers/data.ts`, `helpers/api.ts` | REST client (session + CSRF) and factories: member, book, loan, fine, pending registration |
| `helpers/mailpit.ts` | reads e-mails from Mailpit |
| `tests/*.spec.ts` | the tests |

### Projects

| Project | What it runs | Language |
|---|---|---|
| `setup` | role logins | en |
| `en` | all specs in `tests/` | English (`/en`) |
| `ar` | all specs in `tests/`, the same files as `en` | Arabic (`/ar`) |

Every spec therefore runs twice, once per language. Tests read their text through `t()`, so they follow the project's
language; the page walk additionally checks `dir="rtl" lang="ar"` on the Arabic pass. One thing differs by language and
is handled in the tests: the text the app writes *for a member* (notifications, e-mails and their links) is in the
member's preferred language, not the language of the browser. A test that reads such text creates the member with
`createMember(staff, { preferredLanguage: lng })`.

## Use cases → tests

Use-case numbers and names follow the SRS use-case table (`LMS_SRS.pdf`, UC-01…UC-16); every test title starts with
its id.

| UC | Use case | Spec |
|---|---|---|
| UC-01 | Sign in / out | `auth` |
| UC-02 | Register | `auth` |
| UC-03 | Search and browse the catalogue | `catalogue` |
| UC-04 | Reserve a book (queue, ready hold, cancel) | `flows`, `reservations` |
| UC-05 | Renew a loan | `circulation` |
| UC-06 | View own / a member's loans, fines, notifications | `member`, `members`, `fines` |
| UC-07 | Password reset, profile and password change | `auth`, `member` |
| UC-08 | Manage books | `catalogue-admin` |
| UC-09 | Manage members (create, edit, approve, suspend) | `members` |
| UC-10 | Issue a book | `flows`, `circulation` |
| UC-11 | Return a book (late return fine) | `flows`, `circulation` |
| UC-12 | Pay / waive fines | `fines` |
| UC-13 | Staff accounts and roles | `admin` |
| UC-14 | Manage authors and categories | `catalogue-admin` |
| UC-15 | Reports and export | `admin` |
| UC-16 | Policies and audit log | `admin` |
| — | Authorization (guest / member / librarian / admin, CSRF) | `authorization` |
| — | Every page per role, in both languages | `walk` |

## Adding a test

1. Put it in the spec of its feature (or a new `tests/<feature>.spec.ts`); `en` and `ar` both pick it up automatically,
   so it has to pass in both languages (no hard-coded English).
2. Start the title with its use case: `test("UC-10 issue a book …", …)`.
3. Create the data you need: `const member = await createMember(await apiAs("librarian"))`.
4. Use the fixtures and select by role/label with `t("…")` strings, never hard-coded copy, category names or ids:
   ```ts
   test("UC-12 …", async ({ pageAs, apiAs, t, url }) => {
     const page = await pageAs("librarian");          // already signed in
     await page.goto(url("/staff/fines"));             // → /en/staff/fines or /ar/staff/fines
     await page.getByRole("button", { name: t("fines.pay.confirm") }).click();
   });
   ```
5. If a test finds a real app bug, keep it and mark it `test.fixme(true, "one-line reason")`.

When a message key moves in `src/messages`, `t("…")` throws `Missing en message "…"`: update the key in the tests.

## Troubleshooting

- `Refusing to reset "<name>"`: `E2E_DATABASE_URL` must point to a database whose name ends in `_e2e`.
- `port 3200 is already in use`: another run is still active; stop it (the suite does not reuse a server).
- Fast iteration while developing a test: start the app yourself on 3200 against `lms_e2e` and run
  `E2E_REUSE=1 npx playwright test …` (skips the reset and the server start).
- A failed test leaves a trace: `npx playwright show-trace test-results/<test>/trace.zip`.
