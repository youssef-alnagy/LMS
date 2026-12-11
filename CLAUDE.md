# CLAUDE.md — Library Management System (LMS)

University web-app project: a bilingual (Arabic RTL / English LTR) library management system for a single-branch public library. It must be easy to demonstrate and easy for another developer to take over.

**Status:** all phases (1–11) complete and verified (2026-12-11); see `docs/MASTER_REQUIREMENTS_CHECKLIST.md`. New work: follow the same flow and commit and push after its gate passes.

## Sources of truth
- **Behaviour:** `LMS_SRS.pdf` (FR-01…45, NFR-01…15, BR-01…11, UC-01…16, ERD/diagrams). Do not invent or silently change requirements; record conflicts in `docs/DECISIONS_AND_QUESTIONS.md`.
- **Technical direction:** `LMS_Project_Brief_for_Claude.md`.
- **Plans:**
  - `docs/ARCHITECTURE.md` — structure, boundaries, auth, database, i18n, jobs, testing
  - `docs/DATABASE_DESIGN.md` — entities, constraints, state machines
  - `docs/API_DESIGN.md` — every endpoint, access, errors, business rules
  - `docs/PROJECT_PLAN.md` — phases, traceability, screens
  - `docs/IMPLEMENTATION_CHECKLIST.md` — ordered tasks and gates
  - `docs/DECISIONS_AND_QUESTIONS.md` — C/S/D/P/Q decisions and open questions

## Stack
One Next.js 16 App Router app (TypeScript strict, Node runtime) · REST Route Handlers in `src/app/api` · PostgreSQL + TypeORM (one DataSource, migrations only, `synchronize:false`) · Tailwind v4 with LMS design tokens · LMS-owned UI system in `src/components` (adapted from the user's toolkit source; Radix/cmdk/cva, shadcn conventions) · React Hook Form + Zod (`zodResolver`) · next-intl (`/ar`, `/en`) · JWT (jose) in HttpOnly cookie + CSRF double-submit · bcryptjs · nodemailer · exceljs · decimal.js · Vitest · npm.

**Standalone (C-09):** public npm packages only. Never add `@kira-joo/*` (or any private package) to `package.json`, never import it, never create a private-registry `.npmrc`, never require `NODE_AUTH_TOKEN`. Toolkit source is copied/adapted into `src/` instead.

No NestJS, separate backend, microservices, MongoDB, dynamic RBAC/permission tables, or the user's monorepo/shared business packages.

## Architecture rules
- Feature folders in `src/features/<feature>/`: `components/`, `hooks/`, `client/<feature>.api.ts`, `server/` (entity, service, rules, jobs — start with `import 'server-only'`), `<feature>.schemas.ts` (Zod, client-safe), `<feature>.types.ts`.
- Flow: page/component → feature client API (`lib/api-client` `Endpoint`) → Route Handler (`apiHandler`: auth, role, CSRF, Zod) → feature service (rules, transactions) → entity/repository → central DataSource.
- Route Handlers are thin. Business rules live in services and pure `*.rules.ts` functions (unit tested).
- Never import server code into Client Components. No barrel files that re-export server modules.
- Cross-feature logic goes service → service; only `lib/database/entities.ts` imports every entity.
- Wire format (same as the adapted API client): lists `{data,total,page,limit,totalPages}`; errors `{statusCode,message,error,validationErrors?,details?}`; `sortOrder` `ASC|DESC`.
- Roles: exactly `ADMIN`, `LIBRARIAN`, `MEMBER`. `STAFF_ROLES = [LIBRARIAN, ADMIN]` (Admin inherits Librarian). Enforce on the server for every request; UI hiding is never authorization.
- Multi-write operations (issue/return/renew/reserve/cancel/expire/pay/waive/role/policy) run in `withTransaction`; lock the `books` row when copy counts change.
- Money: `numeric(10,2)` + `src/lib/money.ts` (decimal.js), never floats. Calendar dates use `LIBRARY_TIMEZONE`.
- Use `BaseService` only where CRUD is genuinely repeated; don't wrap TypeORM for its own sake.

## UI rules
- Use the LMS UI system before building anything: `components/forms/fields/*`, `components/forms/custom-form.tsx` (takes a Zod `schema`), `components/table/{data-table,feature-table,pagination}`, `components/ui/*` (`useConfirm`, toast…). Don't create a second input/select/form/table. Add a shadcn-style component only for a real gap, in `components/ui/`, using the LMS tokens.
- Design tokens live in `src/app/globals.css` (`@theme`); use them, don't hard-code colours.
- No hard-coded user-facing strings: everything goes in the feature message files `src/messages/{ar,en}/<feature>.json` (shared strings in `common.json`; both locales, same keys; a new file is added to `src/messages/catalog.ts`). Client Components get messages through `<IntlScope files={[…]}>` on their layout/page. Use logical Tailwind utilities (`ms/me/ps/pe/start/end`), never `left/right/ml/mr/pl/pr`.
- Confirm every destructive action. Identifiers (ISBN, member ID, loan no.) display with Latin digits.
- File names are kebab-case.

## Commands (available after Phase 1)
```bash
docker compose up -d          # postgres + mailpit (http://localhost:8025)
npm run dev                   # http://localhost:3000/ar
npm run lint && npm run typecheck && npm test && npm run build
npm run db:migrate | db:revert | db:migration:generate -- <Name> | db:seed [-- --demo]
```
`npm install` needs only the public npm registry. Never commit tokens or `.env`.

## Agent policy
- Opus orchestrates, owns architecture and cross-feature logic, reviews and integrates everything.
- At most **two Sonnet** subagents at once, with explicit non-overlapping file ownership and these docs as their contract. Haiku is for narrow lookups only.
- Never inspect, read, copy or depend on `@skil-dev/*`. Personal projects and `@kira-joo/*` **source** may be inspected and adapted into LMS, but `@kira-joo/*` packages are never installed, modified or published.
- Before each commit, `grep -rE "@kira-joo|@skil-dev" package.json package-lock.json src` must print nothing.

## Definition of done
See brief §16 and `docs/IMPLEMENTATION_CHECKLIST.md` Phase 11: SRS scope implemented, structure consistent, boundaries respected, ar/en + RTL across main flows, server-side auth everywhere, and lint, typecheck, tests and build green (or limitations listed).
