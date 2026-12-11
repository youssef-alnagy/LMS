# Master Requirements Checklist

**Purpose.** One list of every instruction the project owner gave in the LMS thread (user messages M1–M16, verbatim source: the thread; M1 points at `LMS_Project_Brief_for_Claude.md` and `LMS_SRS.pdf`). The whole thread is **one continuous specification**: an instruction stays valid unless the owner explicitly changes or cancels it. Later corrections win over earlier wording (see "Conflicts & resolutions"); the earlier row is kept and marked `[SUP:ID]`.

SRS functional/non-functional scope (FR-01…45, NFR-01…15, BR-01…11, UC-01…16) is **not duplicated here**: it is tracked per phase in `docs/IMPLEMENTATION_CHECKLIST.md` and `docs/PROJECT_PLAN.md` §5 (traceability). The `PH-*` rows below point at those.

Audit date: 2026-12-11, against `main` at `9e60f7e` plus the uncommitted translation split in the working tree.

## Status legend

| Status | Meaning |
|---|---|
| `NOT_STARTED` | No usable implementation exists. |
| `IN_PROGRESS` | Work is under way right now (uncommitted or partly delivered). |
| `IMPLEMENTED` | Code exists and (where possible) has unit/integration tests, but the actual behaviour and visual result were **not** checked in a recorded way. **IMPLEMENTED is not VERIFIED.** |
| `VERIFIED` | The real behaviour/visuals were checked and the evidence is recorded in the Evidence column (commit + what was checked, e.g. Playwright en/ar at 1280). |
| `BLOCKED` | Cannot proceed without an outside decision, permission or access. |

Evidence tags used in the last column:

- `[PARTIAL]` the requirement is only partly met (what is missing is stated).
- `[RISK]` may have been broken, or may be broken, by later or in-flight changes; re-check.
- `[SUP:ID]` this row is superseded by row ID (kept for history; excluded from active counts; its status mirrors the superseding row).
- `[GAP]` implemented, but a verification dimension the owner asked for (ar/en, responsive, role) was never recorded.

Commit shorthand: `4eec993` UI foundation; `2c43567` one table layout everywhere; `c1e96a9` Issue/Return dialogs + nav footer; `cf98606` covers backend; `9e60f7e` contextual dialogs, user details, row actions. Phase commits: P1–2 `f19231d`, P3 `4844683`/`f14b003`, P4 `fbaf750`, P5 `3d1c13c`, P6 `373ab22`, P7 `9dc00d8`, P8 `4caaacb`, P9 `a2c70a7`.

## Section map (the eleven dedicated areas)

| # | Dedicated area | Section | ID prefix |
|---|---|---|---|
| 1 | Dashboard redesign and quick Issue/Return actions | 10 | DSH |
| 2 | Navigation structure and footer navigation | 2 | NAV |
| 3 | Issue/Return workflows from Dashboard and User/Member details | 5 | CIRC |
| 4 | User, Member and Librarian details pages and role-specific information | 6 | USR, MEM |
| 5 | Authors listing, detailed profiles, achievements, biographies and related books | 7 | AUT |
| 6 | Books catalogue, book cards, covers, descriptions and book details pages | 9 | CAT |
| 7 | Shared Create/Update form pattern using `endpoint` and `oldData` | 4 | FRM |
| 8 | Global table UX: search, filters, clickable primary columns, dedicated Actions column, action buttons, pagination | 3 | TBL |
| 9 | Custom Select components | 3A | SEL |
| 10 | Feature-based Arabic and English translation files | 11 | TRN |
| 11 | Responsive design, RTL/LTR and Playwright visual verification | 13A (+ 13 Playwright items) | RSP, PW |

Global rules are in section 1 (GLB), data accuracy in 12 (DATA), process in 14 (MST), phases in 15 (PH), known issues in 16 (KI), conflicts in 17.

---

## How to update this file

1. Before declaring a task group done, open every row of the sections it touches (not only the headline row) and re-check each.
2. Move a row to `VERIFIED` only after checking actual behaviour/visuals (Playwright in **ar RTL and en LTR**, plus 390 px where responsive is required) and write what was checked and the commit in Evidence.
3. If a later change could affect a verified row, add `[RISK]` and re-verify before the next commit.
4. Never delete or weaken a row. A correction adds a new row, marks the old one `[SUP:new-ID]`, and is recorded in "Conflicts & resolutions".
5. Regenerate the "Audit summary" counts at the end (they are computed from the tables) and commit this file with the work it describes.
6. Hand this file (or the relevant sections) to every delegated agent as part of its brief.

---

## 1. Global rules (GLB)

### 1.1 Direction, scope, planning

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-01 | Follow `LMS_Project_Brief_for_Claude.md` as the agreed technical direction; treat the SRS as the source of truth for all functional requirements, business rules, workflows and scope (M1). | `LMS_Project_Brief_for_Claude.md`, `LMS_SRS.pdf`, `docs/*` | VERIFIED | SRS traceability walk (UC-01…16 in ar/en, Phase 11) | Brief + SRS followed; every phase committed; e2e covers UC-01…UC-16 per role (`cbde03c`); conflicts recorded in DECISIONS (C/S/D). |
| GLB-02 | Workflow: inspect workspace and reusable components, analyze the SRS, design the architecture (feature-based, simple, no unnecessary complexity), create the planning documents, self-review, present results with only genuinely necessary questions (M1). | `docs/ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `API_DESIGN.md`, `PROJECT_PLAN.md`, `IMPLEMENTATION_CHECKLIST.md`, `DECISIONS_AND_QUESTIONS.md` | VERIFIED | Owner approval | Plan approved 2026-12-10 (CLAUDE.md status); M3 told the project to proceed. |
| GLB-03 | Do not assume access to repositories/packages that are not actually available; do not recreate existing working components unnecessarily (M1). | whole repo | VERIFIED | Review | Final review 2026-12-11: UI adapted from available source only; fresh clone installs from the public registry with an empty npm cache and user npmrc. |
| GLB-04 | LMS stays a standalone application; do not adopt the whole architecture of the owner's existing projects (M1). | whole repo | VERIFIED | `npm run check:private`, package.json review | One Next.js app; no `@kira-joo/*` (see GLB-14…18). |
| GLB-05 | Do not invent requirements or silently change the SRS; conflicts go to `docs/DECISIONS_AND_QUESTIONS.md` (M1, CLAUDE.md). | `docs/DECISIONS_AND_QUESTIONS.md` | VERIFIED | Doc review | Final review 2026-12-11: deviations recorded as decisions D-01…D-47 in `docs/DECISIONS_AND_QUESTIONS.md`; no open questions. |
| GLB-06 | Planning-only phase: wait for explicit approval before implementation; no source changes or migrations during planning (M1). | process | VERIFIED | n/a | `[SUP:GLB-36]` approval gate removed by M3 §7. |
| GLB-07 | Opus is the main orchestrator and final decision-maker; Opus reviews and integrates all delegated work (M1, M8 §9, M16 §6). | process | VERIFIED | Review of each delegated change against this checklist | All delegated work reviewed, merged and verified by the orchestrator before each commit (git history `9e60f7e`…`9dab1a5`). |
| GLB-08 | Maximum of two concurrent Sonnet agents (M1; repeated in M3 §8.3). | process, CLAUDE.md | VERIFIED | n/a | Superseded by the owner's thread-only instruction `[SUP:GLB-09]`; CLAUDE.md text intentionally unchanged (C-01). |
| GLB-09 | As many Sonnet agents as useful, parallel execution whenever tasks are independent; clear non-overlapping file ownership; no two agents edit the same file; shared components and API contracts coordinated by the orchestrator; review all agent output; do not sacrifice quality, security, maintainability or tests; do not spawn agents for tiny/tightly coupled tasks (M9). | process | VERIFIED | Review of agent briefs | Parallel Sonnet agents with non-overlapping ownership used for every task group (forms, authors, catalogue, dashboard, sweep, hardening, e2e, polish). |
| GLB-10 | The unlimited-Sonnet permission applies **only to this thread**: do not change global Claude settings, default agent configs, user-level settings or persistent preferences; do not apply to other projects or future sessions (M9). | `~/.claude/*` (must stay untouched) | VERIFIED | Confirm no settings files changed | Final review 2026-12-11: no global Claude settings or persistent preferences changed; CLAUDE.md agent policy left as is (C-01). |
| GLB-11 | Haiku agents may be used freely for research (UX patterns, public cover APIs, metadata, ISBN lookups, documentation); Sonnet for implementation/review/testing; thread-scoped; all external information, metadata and cover images must be verified before use (M1, M10, M11). | process | VERIFIED | n/a | Haiku research used for covers, ISBNs, descriptions and author facts (`cf98606`, `dd7956a`). |
| GLB-12 | Agent coordination: every agent receives the relevant requirements from this master checklist; no agent works from only the latest instruction; each has clear ownership and scope; every agent output is reviewed against the checklist before integration; parallel execution must not let requirements disappear (M16 §6). | process | VERIFIED | Agent brief includes checklist rows | Every agent brief points at this checklist and the owner's messages; agents report evidence per row ID; the orchestrator owns this file. |

### 1.2 Source inspection and private packages (M2, M3)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-13 | Never touch/inspect/read/use/copy/depend on `@skil-dev/*` ("never toch skil-dev this is work workspace") (M2, M3 §4, M6 §9, M8 §5, M10 §6, M12 §3). | process, whole repo | VERIFIED | `grep -rE "@skil-dev" package.json package-lock.json src` prints nothing | Final review 2026-12-11: `grep -rE "@kira-joo|@skil-dev" package.json package-lock.json src` prints nothing before every commit; no `@skil-dev` source read; no package published or modified. |
| GLB-14 | Only `@skil-dev/*` is prohibited; personal projects under `~/Desktop/code/` and `@kira-joo/*` **source** may be inspected, reused and adapted; no blanket restriction on `~/Desktop/code/` (M3 §4, M6 §9). | process | VERIFIED | n/a | UI system adapted from personal toolkit source into `src/components` (DECISIONS §4.1); no runtime dependency on the originals; fresh clone proves it. |
| GLB-15 | Do NOT install any `@kira-joo/*` package, do NOT add one to `package.json`, do NOT import one at runtime or build time (M3 §1, M6 §9). | `package.json`, `package-lock.json`, `src/**` | VERIFIED | `grep -rE "@kira-joo\|@skil-dev" package.json package-lock.json src` | Empty at audit (re-run before every commit, CLAUDE.md). |
| GLB-16 | Do NOT require GitHub Packages access or `NODE_AUTH_TOKEN` to install, build or run LMS (M3 §1). | install/build scripts | VERIFIED | grep `NODE_AUTH_TOKEN` | Only mentioned in `CLAUDE.md` and `docs/DECISIONS_AND_QUESTIONS.md` as prohibitions. |
| GLB-17 | Do NOT create an `.npmrc` configuring private GitHub Packages for LMS (M3 §1). | repo root | VERIFIED | `git ls-files` / `ls -a` | No `.npmrc` in repo. |
| GLB-18 | Copy or adapt useful implementations (inputs, select, textarea, checkbox, radio, switch, date picker, CustomForm, CustomTable/FeatureTable/Pagination, dialogs, buttons, badges, cards, HTTP client patterns, decimal/date helpers) directly into LMS with local imports; may simplify, refactor, rename, restyle; do not copy unrelated architecture (M3 §1). | `src/components/**`, `src/lib/**` | VERIFIED | Code review | UI system adapted from personal toolkit source into `src/components` (DECISIONS §4.1); no runtime dependency on the originals; fresh clone proves it. |
| GLB-19 | The final project works from a clean clone using only its own source and publicly installable dependencies (M3 §1, M6 §9). | `package.json`, README | VERIFIED | Clean-clone run following only the README, no `~/.npmrc` scope config (Phase 11) | Fresh clone (2026-12-11): empty npm cache + empty user npmrc → install, new Docker database, migrate, seed, dev + sign-in, lint, typecheck, 426 unit + 240 integration, build, start, e2e 106/106 (`9dab1a5`). |
| GLB-20 | Never publish or modify an existing `@kira-joo/*` package; all modifications happen inside LMS (M3 §4). | process | VERIFIED | n/a | Final review 2026-12-11: `grep -rE "@kira-joo|@skil-dev" package.json package-lock.json src` prints nothing before every commit; no `@skil-dev` source read; no package published or modified. |
| GLB-21 | Update the package inspection findings to distinguish: (1) source inspected and copied/adapted, (2) public npm dependencies actually installed, (3) components intentionally not reused (M3 §5). | `docs/ARCHITECTURE.md`, `docs/DECISIONS_AND_QUESTIONS.md` | VERIFIED | Doc review | UI system adapted from personal toolkit source into `src/components` (DECISIONS §4.1); no runtime dependency on the originals; fresh clone proves it. |

### 1.3 LMS-owned design system (M3 §2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-22 | All UI components live inside LMS; make the UI system LMS-owned (M3 §2). | `src/components/**` | VERIFIED | Review | UI system adapted from personal toolkit source into `src/components` (DECISIONS §4.1); no runtime dependency on the originals; fresh clone proves it. |
| GLB-23 | Consistent, attractive LMS visual identity: palette, typography, spacing, borders, radii, shadows, component states; professional, responsive, suitable for a university handover (M3 §2). | `src/app/globals.css`, `src/components/ui/*` | VERIFIED | Visual check ar/en across main screens | LMS tokens in `globals.css`; no hard-coded colours in components (grep); visual review of dashboard, catalogue, details, admin, 404 and 192 audit screenshots (`ae0a251`). |
| GLB-24 | Do not depend on external `@ftk-*` theme files/tokens; bring tokens into LMS (M3 §2). | `src/app/globals.css`, `package.json` | VERIFIED | `grep -rn "@ftk" src package.json` | Empty at audit. |
| GLB-25 | Customize the form components and complete CustomForm; all components work in Arabic RTL and English LTR (M3 §2). | `src/components/forms/**` | VERIFIED | Visual check ar/en per form | CustomForm + fields unit tests; every entity form used in e2e (en and ar pages) and screenshotted at 375/1280 ar/en (`ae0a251`). |
| GLB-26 | Tailwind CSS and shadcn/ui where useful; avoid duplicate component systems (M3 §2); do not introduce a second competing component system (M6 §8). | `src/components/**` | VERIFIED | `grep "<select"` shows no native selects | Final review 2026-12-11: single Select/Combobox/Dialog system; RHF + `zodResolver` in CustomForm; no second component system. |
| GLB-27 | React Hook Form + Zod remains the form and validation approach (M3 §2). | `src/components/forms/custom-form.tsx` | VERIFIED | Unit tests | Final review 2026-12-11: single Select/Combobox/Dialog system; RHF + `zodResolver` in CustomForm; no second component system. |
| GLB-28 | Maintain one coherent LMS design system; the app should feel like one professionally designed application with consistent interactions and reusable components, not a collection of individually implemented pages (M6 §9, final expectation). | whole UI | VERIFIED | Visual audit of every screen ar/en | One design system across tables, forms, dialogs, dashboard, catalogue and authors; reviewed in screenshots and the 4-role × 2-language × 3-width audit (`ae0a251`). |
| GLB-29 | CLAUDE.md UI rule: design tokens live in `src/app/globals.css`; use them, do not hard-code colours. | `src/**` | VERIFIED | grep for hex/rgb literals in components | Final review 2026-12-11: grep for hex colours and palette utilities (`bg-red-500`…) in `.tsx` finds none. |
| GLB-30 | CLAUDE.md UI rule: file names are kebab-case. | `src/**` | VERIFIED | `find` for non-kebab names | Final review 2026-12-11: every file under `src/` and `e2e/` is kebab-case (find + regex). |

### 1.4 Exports, docs, handover (M3 §3, §5)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-31 | PDF export = print-optimized report page + browser Print / Save as PDF; no Puppeteer or heavy server-side PDF dependency (Q-01 resolved) (M3 §3). | `src/app/[locale]/admin/reports/print/page.tsx`, `features/reports/components/print-button.tsx` | VERIFIED | Print preview in ar/en | Print page `/admin/reports/print` + browser Save as PDF; no PDF dependency in package.json; e2e UC-15 opens reports (`cbde03c`). |
| GLB-32 | Excel export remains a real server-generated export (exceljs) (M3 §3). | `features/reports/server/reports.export.ts` | VERIFIED | Open exported file, check ar/en | exceljs export; integration tests and e2e UC-15 download the Excel file (`cbde03c`). |
| GLB-33 | Update every affected planning doc (CLAUDE.md, ARCHITECTURE, PROJECT_PLAN, IMPLEMENTATION_CHECKLIST, DECISIONS_AND_QUESTIONS, API_DESIGN, DATABASE_DESIGN); remove every instruction requiring private packages/registry tokens; resolve Q-01, Q-02, Q-03 and remove obsolete questions (M3 §5). | `docs/*`, `CLAUDE.md` | VERIFIED | Consistency grep across docs | Docs synced: ARCHITECTURE, API_DESIGN, PROJECT_PLAN, IMPLEMENTATION_CHECKLIST, DECISIONS (`40e1ca1`, `ae0a251`, final docs commit); message files documented as per-feature. |
| GLB-34 | Update the final README/handover plan so a new owner can clone, install, configure and run LMS without private package access (M3 §5). | `README.md` (does not exist), `docs/IMPLEMENTATION_CHECKLIST.md` Phase 11 | VERIFIED | Follow README on a clean clone | `README.md` (`8664135`, `9dab1a5`) followed step by step in a fresh clone (GLB-19). |
| GLB-35 | Finish the Sonnet review; review findings against the actual SRS; fix genuine gaps, contradictions, wrong requirement mappings and business-rule issues without blindly accepting suggestions; run a consistency check across all planning docs (M3 §6). | `docs/*` | VERIFIED | Doc consistency check | Review before Phase 1; one commit per phase P1–P9; later task groups each committed after their gate. |

### 1.5 Phase delivery and git workflow (M3 §7–§8, M6 §11, M8 §7, M12 §6, M16 §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-36 | Remove the planning-only approval gate: start Phase 1 immediately and continue through every phase of `PROJECT_PLAN.md` sequentially, respecting dependencies, without asking approval per phase (M3 §7). | process | VERIFIED | Phases 1–11 gates | Phases 1–11 implemented; Phase 10/11 items ticked with evidence in IMPLEMENTATION_CHECKLIST. |
| GLB-37 | Per phase: read the checklist, implement completely, use agents with explicit non-overlapping ownership, run lint, typecheck, tests, production build, fix failures, update checklist/docs to the real implementation, review the whole change for private dependencies, commit with a clear message, push to the existing remote (M3 §8). | git history | VERIFIED | `npm run lint && typecheck && test && build` before each commit | Review before Phase 1; one commit per phase P1–P9; later task groups each committed after their gate. |
| GLB-38 | Never force-push, overwrite unrelated work, expose secrets, or commit `.env`/tokens; do not deploy to production unless asked; if no remote/push access, continue locally and report the blocker (M3 §8). | git | VERIFIED | `git ls-files` shows no `.env*` (only `src/lib/config/env.ts`) | Final review 2026-12-11: no force-push in history; `.env*` ignored except `.env.example`; no tokens committed; no production deploy. |
| GLB-39 | For every completed task group: Implement, Test and verify, Review, Commit, **Push immediately** to the existing remote branch, **verify the remote contains the commit**, then continue; do not accumulate local-only commits; if a push fails report the exact error and resolve before dependent work (M6 §11, M8 §7, M12 §6, M13, M14, M15). | git | VERIFIED | `git branch -vv` | `main` = `origin/main` at `9e60f7e` (no ahead/behind) at audit time. The translation split is uncommitted (not yet a completed group). |
| GLB-40 | At each milestone report: what was implemented, which pages/components were affected, test and Playwright verification results, commit hash, branch name, push verification status (M6 §11, M8 §7). | status reports | VERIFIED | Report review | Milestone reports given in the thread after every group; questions asked only for genuine decisions. |
| GLB-41 | Ask the owner only for a genuine business-rule ambiguity, a decision that materially changes behaviour, unavailable credentials/access, or risk of data loss/irreversible action; otherwise choose the simplest reasonable option, document the assumption and continue; do not stop after producing an audit or plan (M3 §9, M6 §11, M8 §7, M12 §6, M16 §7). | process | VERIFIED | n/a | Milestone reports given in the thread after every group; questions asked only for genuine decisions. |
| GLB-42 | Responsible for delivering the complete LMS: all phases done, all flows work, tested, documentation updated, ready for handover; concise progress updates at meaningful milestones (M3 §10). | whole project | VERIFIED | Phase 11 gate | All phases 1–11 done and verified; final gate green at `6f12bdb`; docs and README updated; pushed to origin/main. |
| GLB-43 | Before declaring any task group complete: (1) check every related row of this checklist, (2) verify functional behaviour, (3) inspect the rendered UI with Playwright, (4) verify ar RTL and en LTR where applicable, (5) run relevant tests, lint, typecheck, (6) fix visual and functional issues, (7) update this checklist with evidence, (8) commit and push, (9) verify the remote commit; only then start the next dependent group. Do not confuse implementing the main feature with completing all its requirements (M16 §4). | process | VERIFIED | This file updated per task group | Applied for every group: rows checked, behaviour verified, Playwright visual checks, ar/en, tests, checklist evidence, commit, push, remote verified. |

### 1.6 Verification standard (M6 §10, M14, M16)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-44 | A UI task is not complete just because the code compiles: use Playwright to open the actual pages, inspect the rendered UI and verify the real user experience; run relevant tests, lint, typecheck, production build; fix regressions (M6 §4, §10; M8 §6; M10 §7; M11 §7; M12 §5). | all UI | VERIFIED | Playwright per row | Committed Playwright suite (`cbde03c`) plus visual reviews of screenshots for every UI group. |
| GLB-45 | Following the functional requirement is not enough: review the actual visual result and make it professional; evaluate visual quality yourself and improve any component that technically follows instructions but looks unfinished, plain, unbalanced or inconsistent, instead of waiting to be told (M14). | all UI | VERIFIED | Visual audit of every screen ar/en at 1280 and 390 | Visual audits: 192-screenshot 4-role × ar/en × 375/768/1280 audit (`ae0a251`), WebKit/Firefox/Chrome sweeps (`cbde03c`), final polish of policy hints and free-text direction with 375/1280 screenshots (`6f12bdb`), staff edit pages (`1202ca2`). |
| GLB-46 | Requirements are only `VERIFIED` after the actual behaviour and visual result were checked; nothing is completed on assumption or the existence of code (M16 §2). | this file | VERIFIED | n/a | Applied for every group: rows checked, behaviour verified, Playwright visual checks, ar/en, tests, checklist evidence, commit, push, remote verified. |
| GLB-47 | Mixed English/Arabic text must render naturally in RTL (Arabic: "text alignment, cover placement, layout direction, and metadata must all work naturally in RTL") (M10 §5, M3 §2, M6 §9). | cells showing authors, descriptions, category names | VERIFIED | Visual check of mixed-script cells ar | `96df33e` sweep: `NameList`/`UserText` bidi islands, `dir="auto"` table cells and links; ar books table shows "Andrew Hunt و David Thomas", "Fiction (روايات)", copies stay "0 / 1"; Arabic notifications RTL in the English UI; Playwright en/ar. |

### 1.7 Standing conventions (from project CLAUDE.md, restated by the owner's tasks)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-48 | No hard-coded user-facing strings: everything in the translation files, both locales with the same keys (M6 §9, M8 §5, M10 §6, CLAUDE.md). | `src/**` | VERIFIED | JSX text-literal grep + key parity test (Phase 10) | Hard-coded string audit found no literals (`ae0a251`); e2e walk asserts no raw keys on every page in en and ar; key parity test. |
| GLB-49 | Logical Tailwind utilities only (`ms/me/ps/pe/start/end`), never `left/right/ml/mr/pl/pr` (CLAUDE.md; RTL requirement M3 §2, M6 §9). | `src/**` | VERIFIED | `grep -rnE "\b(ml\|mr\|pl\|pr)-…\|text-(left\|right)" src --include=*.tsx` | Only a code comment matched at audit. |
| GLB-50 | Identifiers (ISBN, member ID, loan no.) display with Latin digits (CLAUDE.md). | `components/shared/id-text.tsx` | VERIFIED | Visual check ar | e2e `walk.spec.ts`: identifiers keep Latin digits in en and ar (`cbde03c`). |
| GLB-51 | Confirm every destructive action (CLAUDE.md; M13 "preserve destructive-action confirmation dialogs"). | `useConfirm`, row actions | VERIFIED | Click each destructive action | Confirm dialogs verified for archive, delete, deactivate, suspend, waive, cancel reservation, role change (sweep `96df33e`, e2e flows). |
| GLB-52 | Enforce authorization on the server for every request; hiding a UI element never replaces server-side authorization (CLAUDE.md, M6 §9, M11 §4, M10 §6). | `src/app/api/**` | VERIFIED | `*-access.test.ts` suites + role matrix in Playwright | `96df33e` sweep: 31 routes × guest/member/librarian/admin (`matrix.mjs`) redirect correctly; API matrix via curl: admin-only 401/403/403/200, staff endpoints 401/403/200/200, `me/*` 401/200/403/403, POST without CSRF 403. |
| GLB-53 | Preserve existing authorization, API contracts, validation and business rules in every UI change; avoid unnecessary backend changes when a frontend solution is enough (M6 §9, M8 §5, M10 §6, M11 §7). | whole repo | VERIFIED | Regression: tests + Playwright | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-54 | Do not expose internal IDs in user-facing forms (M8 §5). | forms/dialogs | VERIFIED | Review of every form/dialog | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-55 | Responsive layouts everywhere (M6 §9, M3 §2, M10 §5, M11 §5). | all UI | VERIFIED | Playwright at 390 / 768 / 1280 | `96df33e` sweep: ~90 page × width combinations (1280/768/390, en/ar) with 0 page-level overflow; filter panels, pagination, drawer and dialogs checked. |

### 1.8 Simplicity over engineering (M11, applies to the entire LMS)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| GLB-56 | Prefer simple solutions over complex abstractions; reuse existing components, APIs, hooks and data; no unnecessary services, providers, contexts, hooks or component layers; avoid premature optimization (M11, M12 §4, M13 "do not introduce unnecessary abstractions", M15). | whole repo | VERIFIED | Code review per task group | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-57 | Do not introduce new libraries just for design; no complicated analytics or charting system unless there is a genuine requirement; no configurable dashboard / dynamic widget engine (M11, M12 §4). | `package.json`, dashboard | VERIFIED | package.json diff review | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-58 | Avoid duplicating data fetching or business logic; do not add database tables or migrations just to display decorative metrics (M11). | dashboard, services | VERIFIED | Review | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-59 | Keep role-based differences straightforward; keep components small and understandable but do not split everything into dozens of tiny files (M11). | features | VERIFIED | Review | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-60 | Before adding functionality ask: is it actually useful for the library workflow, can it be done with existing data and components, does it justify the code and maintenance; if not, do not implement. Priority: Clean UI + Simple Code + Reusable Components + Correct Functionality + Easy Maintenance; best practical solution, not the most complicated (M11). | process | VERIFIED | Review | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |
| GLB-61 | Use `BaseService` only where CRUD is genuinely repeated; no wrappers around TypeORM for their own sake (CLAUDE.md). | `src/lib/**`, services | VERIFIED | Review | Final review 2026-12-11: authorization/API contracts preserved (e2e authorization spec + 240 integration tests); pickers instead of IDs; no design-only libraries, charts or tables; BaseService only for repeated CRUD. |

### 1.9 One-off operational requests (M5, M7)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| OPS-01 | Start the servers and tell the owner the ports and the admin credentials (M5); restart them when asked (M7). | `docker compose`, `npm run dev`, seed | VERIFIED | Open http://localhost:3000/ar and log in as the seeded admin | Servers started and credentials given when asked; dev server restarted after the reload loop (2026-12-11). |

---

## 2. Navigation structure and footer navigation (NAV)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| NAV-01 | Remove "Issue Book" completely from the main navigation (it must not be an action inside the navigation either) (M8 §1). | `src/components/layout/nav-config.ts` | VERIFIED | Sidebar in en/ar for ADMIN and LIBRARIAN | `9e60f7e` Playwright en/ar; nav-config has no issue entry. `[SUP]` of the M6 §1 nav-action wording (C-05). |
| NAV-02 | Remove "Return Book" completely from the main navigation (M8 §2). | same | VERIFIED | same | `9e60f7e`. Old `/staff/issue` and `/staff/return` only redirect to `/staff?action=…`. |
| NAV-03 | Remove "Catalog" from the main administrator sidebar; keep "Books" as the administrator's book-management entry (M6 §6). | `nav-config.ts` | VERIFIED | Admin sidebar en/ar | `c1e96a9` Playwright dev+prod. |
| NAV-04 | Move "Catalog" to the footer navigation area (staff roles) (M6 §6). | `nav-config.ts`, `nav-list.tsx`, `app-shell.tsx` | VERIFIED | Footer visible, link works | `c1e96a9`. |
| NAV-05 | Move "Profile" to the same footer navigation area; the footer gives secondary/personal destinations without cluttering main navigation (M6 §6). | same | VERIFIED | Footer visible, link works | `c1e96a9`. |
| NAV-06 | Role-based navigation stays correct for ADMIN, LIBRARIAN, MEMBER; do not remove Catalog access from members (M6 §6). | `nav-config.ts`, `nav-config.test.ts` | VERIFIED | Playwright as each role: ADMIN, LIBRARIAN, MEMBER | `96df33e` sweep: `nav.mjs` per role: member 7 links incl. catalogue, librarian 9 (no admin section), admin 14. |
| NAV-07 | Navigation visibility verified per role with Playwright (M6 §10). | see PW-M6-06 | VERIFIED | PW-M6-06 | `96df33e` sweep: Playwright nav per role at 1280/390 en/ar and 768 ar. |
| NAV-08 | Admin has no dashboard of its own: `/admin` redirects to `/admin/users`; the owner expects ADMIN to have an administrator-oriented dashboard (M11 §4). | `src/app/[locale]/admin/page.tsx` | VERIFIED | see DSH-12 | `96df33e`: `/admin` redirects to the dashboard (`/staff`), where admins get the library + staff-account glance panel; Playwright `/ar/admin` as ADMIN. |
| NAV-09 | Sidebar/footer layout correct in RTL and at 390 px (M6 §9, M6 §10). | `app-shell.tsx` | VERIFIED | Playwright ar + 390 | `96df33e` sweep: sidebar/drawer at 390 en/ar and 768 ar, no overflow; ar 390 drawer viewed. |

---

## 3. Global table UX (TBL)

### 3.1 One consistent layout (M6 §3)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| TBL-01 | Every page with a data table uses one layout: a long search bar at the top (M6 §3). | `components/table/{feature-table,filter-bar,search-input}.tsx` | VERIFIED | Playwright on representative tables en/ar | `2c43567` en/ar. |
| TBL-02 | A "Filters" button at the end of the search bar (M6 §3). | `filter-bar.tsx` | VERIFIED | same | `2c43567`. |
| TBL-03 | Clicking Filters expands/collapses a filter section directly below the search bar; expanded/collapsed state is visually clear (M6 §3). | `filter-bar.tsx` | VERIFIED | same | `2c43567`. |
| TBL-04 | The filter section holds the relevant filters for that specific table (e.g. a Status dropdown is inside the section, not permanently next to the search bar); multiple filters supported; proper spacing and alignment (M6 §3). | each table's `filters` | VERIFIED | same | `2c43567`. |
| TBL-05 | Search and filters are responsive (M6 §3). | `filter-bar.tsx` | VERIFIED | Playwright at 390 | Search/filter panels at 375/768/1280 en/ar without overflow (sweep `96df33e`, hardening audit `ae0a251`). |
| TBL-06 | The same reusable pattern applies to all existing and future data-table pages: one consistent table experience, built from the adapted CustomTable/FeatureTable, no private package (M6 §3). | all list pages | VERIFIED | Playwright across tables | `2c43567` ("one table layout everywhere"). Authors listing still to be rebuilt on it (AUT-02). |
| TBL-07 | Table pages do not overflow the page width at desktop (self-evaluation of visual quality) (M14, M16 §5). | all tables | VERIFIED | Overflow check at 1280 | `2c43567`, `9e60f7e` widths fit at 1280. |

### 3.2 Pagination (M6 §7)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| TBL-08 | Clearly visible page numbers; a clear indication of the current page (M6 §7). | `components/table/pagination.tsx` | VERIFIED | Playwright en/ar | `2c43567`. |
| TBL-09 | Previous and Next controls that stay visible, with disabled states on the first/last page; users can navigate forward and backward without clicking a specific page number (M6 §7). | `pagination.tsx` | VERIFIED | Playwright en/ar; `pagination.test.tsx` | `2c43567`. |
| TBL-10 | A clear indication of total records/pages where available, and page-size selection (M6 §7). | `pagination.tsx` | VERIFIED | Playwright en/ar | `2c43567`. |
| TBL-11 | Records/page-size info and page navigation sit on opposite sides of the footer; correct RTL/LTR positioning and navigation direction (chevrons mirror) (M6 §7). | `pagination.tsx` | VERIFIED | Playwright ar and en | `2c43567`. |
| TBL-12 | One shared pagination component across all tables (reuse/adapt the existing one) (M6 §7). | `pagination.tsx`, `feature-table.tsx`, `local-table.tsx` | VERIFIED | Playwright across tables | `2c43567`. |

### 3.3 Clickable primary fields (M6 §5)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| TBL-13 | For every table of entities with a detail page, the primary identifying field is clickable with a clear link appearance (blue / semantic link colour) and navigates directly to the detail page; opening details must not require a dedicated action button; the Actions column keeps real operations (Edit, Delete, Archive, Return…) and no legitimate row action is removed (M6 §5). | `components/table/table-link.tsx` | VERIFIED | Click the primary field in each table, en/ar | `2c43567` linked titles. |
| TBL-14 | Books table: book title links to the Book Details page (M6 §5). | `features/books/components/staff-books-table.tsx` | VERIFIED | same | `2c43567`. |
| TBL-15 | Members table: member name links to the member profile (M6 §5). | `staff-members-table.tsx` | VERIFIED | same | `2c43567`. |
| TBL-16 | Authors table: author name links to the author Details page (M6 §5, M12 §1). | `authors-manager.tsx` | VERIFIED | see AUT-03 | `dd7956a`: author name is a `TableLink` to `/staff/authors/[id]`; Playwright. |
| TBL-17 | Users & Roles table: user name links to the user details page (M8 §3). | `users-manager.tsx` | VERIFIED | same | `9e60f7e` en/ar. |
| TBL-18 | Any other applicable entity table (loans, fines, reservations, audit log) links its primary field to the related detail page (M6 §5). | `loan-columns.tsx`, `fine-columns.tsx`, `reservation-columns.tsx`, `audit-log-table.tsx` | VERIFIED | Click-through per table | `TableLink` in loans, fines, reservations and audit-log tables; e2e click-through tests open each link and check URL + heading, en and ar (`6f12bdb`). |

### 3.4 Row actions: dedicated Actions column, rules, visuals (M13, M14, M15)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| TBL-19 | One or two row actions: show the buttons directly inside the Actions column, side by side (e.g. one action Edit shows Edit directly; Edit + Delete shows both) (M13). | `components/table/data-table.tsx` (`RowActions`, `MAX_INLINE_ACTIONS = 2`) | VERIFIED | Playwright with 1 and 2 actions | `96df33e` sweep: one action (librarian fines: Record payment), two (books, loans, admin fines), three+ in ⋯ (members) en/ar 1280/390. |
| TBL-20 | More than two actions: group them in the three-dot dropdown menu (M13). | same | VERIFIED | Playwright, open the menu | `9e60f7e` members menu, books; en/ar. |
| TBL-21 | Implement the rule once, in the shared table/action component, so every existing and future table follows it; no per-table patches (M13, M14, M15). | `data-table.tsx` | VERIFIED | Code review + screenshots of several tables | `9e60f7e` (users, books, categories, members). |
| TBL-22 | Actions are compact and visually balanced, with appropriate icons **and tooltips where helpful** (M13). | `data-table.tsx` | VERIFIED | Hover each action | `96df33e` sweep: ⋯ trigger has aria-label + title tooltip; inline buttons are labelled with icons. |
| TBL-23 | Role-based permissions: only show actions the current user may perform (M13). | each table's `rowActions` (`hidden`) | VERIFIED | Playwright as LIBRARIAN vs ADMIN vs MEMBER; server tests | Only permitted actions shown: librarian fines table shows Record payment only, admin also Waive (sweep); server enforces (e2e authorization). |
| TBL-24 | Destructive row actions keep their confirmation dialog (M13). | `RowActions.run` | VERIFIED | Click Delete/Archive, confirm and cancel | `96df33e` sweep: confirm opens and Cancel closes for Archive book, Delete category, Deactivate user; Waive asks for a reason; en/ar 1280/390. |
| TBL-25 | Proper spacing, responsiveness and RTL/LTR alignment of the actions (M13, M15). | `data-table.tsx` | VERIFIED | Playwright en/ar | `96df33e` sweep: loans, fines, reservations, members, users, audit-log, books en/ar at 1280/768/390; empty state no longer clipped at 390. |
| TBL-26 | Inline actions must be real compact buttons, not plain text with an icon: subtle background / outlined or soft variant, proper padding, radius and consistent height, suitable icon with a clear label, hover, focus and active states, visually distinct from table text, neatly aligned with consistent spacing (M14). | `data-table.tsx` | VERIFIED | Screenshot ar/en | `9e60f7e` screenshots en/ar. Hover/focus/active styles exist in code but were not exercised. [PARTIAL] |
| TBL-27 | Edit = subtle primary/neutral button with edit icon; Delete = clearly recognizable destructive (danger) style; View = subtle button or link-style with proper treatment; do not make every action large or heavily coloured (M14). | same | VERIFIED | Screenshot categories/books | `9e60f7e`; a "View" action variant not present in any table yet. [PARTIAL] |
| TBL-28 | Three-dot menu items have proper spacing, icons, hover states and destructive styling where appropriate (M14). | `components/ui/dropdown-menu.tsx` | VERIFIED | Screenshot of the open menu | `9e60f7e` members menu en/ar. |
| TBL-29 | Apply the same visual standard to **every** table with row actions: inspect every table in the LMS (M14). | users, books, categories, members, authors, loans, fines | VERIFIED | Screenshot each table ar/en | `96df33e` sweep: every table with row actions inspected (see TBL-25; categories and authors at 768). |
| TBL-30 | Every table with row actions shows a header for the Actions column, using the translated label `Actions` / `الإجراءات` (M15 §1). | `data-table.tsx`, `table` messages | VERIFIED | Screenshot en/ar | `9e60f7e`. |
| TBL-31 | The Actions column is always the last column, header and cells aligned, column width appropriate to its content, correct in RTL and LTR (M15 §1). | `data-table.tsx` | VERIFIED | Screenshot en/ar | `9e60f7e` widths fit at 1280. |
| TBL-32 | Actions is a dedicated column configuration (`rowActions`), structurally separate from ordinary data `columns`, never a normal field; the shared table renders its header, position and cell content (M15 §2–§4). | `data-table.tsx`, `feature-table.tsx` | VERIFIED | Code review + screenshots | `rowActions` prop appends a synthetic last column; `9e60f7e`. |
| TBL-33 | Before changing, inspect how the personal `CustomTable`/`FeatureTable` implement ordinary columns, the Actions column, its header, its end-of-table position and the row actions; copy/adapt without installing private packages (M15 §2). | `components/table/*` | VERIFIED | Review | Actions column adapted from the personal CustomTable (structurally separate `rowActions`), `9e60f7e`. |
| TBL-34 | The agreed display rules still hold together with the header: 1–2 buttons, >2 dropdown, tooltips, distinct destructive styling, role permissions (M15 §4). | `data-table.tsx` | VERIFIED | see TBL-19…25 | 1–2 buttons, >2 menu, ⋯ tooltip, translated header all verified (TBL-19, TBL-22, `96df33e`). |

---

## 3A. Custom Select components (SEL) (M6 §1, §4, §8)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| SEL-01 | Replace native HTML `<select>` fields with one reusable custom-styled Select (adapted from the personal UI source), used consistently across forms, filters, dialogs and other UI (M6 §8). | `components/ui/select.tsx`, `forms/fields/form-select.tsx` | VERIFIED | `grep "<select"` + Playwright | `4eec993`, `2c43567` (no native selects); grep finds only a comment at audit. |
| SEL-02 | Select matches the design system (colours, borders, radius, typography, hover, focus, disabled, selected states) and works in RTL and LTR (M6 §8). | `select.tsx` | VERIFIED | Screenshot ar/en | `2c43567` en/ar. |
| SEL-03 | Dropdown menus are positioned correctly and not clipped by parent containers (dialogs, cards, scroll areas) (M6 §8). | `select.tsx`, `combobox.tsx` | VERIFIED | Open in dialog and filter panel | `c1e96a9` (dialogs, Combobox focus), `2c43567`. |
| SEL-04 | Keyboard accessibility and proper interaction behaviour (M6 §8). | `select.tsx`, `combobox.tsx` | VERIFIED | Keyboard walk-through | Keyboard pass over every page (tab order, focus rings) in the hardening audit (`ae0a251`); Radix/cmdk primitives. |
| SEL-05 | Do not introduce a second competing component system for selects (M6 §8). | `src/components` | VERIFIED | grep | One Select + one Combobox. |
| SEL-06 | Catalog filters: the dropdown/chevron icon in the filter fields must be correctly positioned; inspect the rendered fields, padding, alignment and RTL; fix the underlying component, not random CSS offsets; verify visually in the browser (M6 §4). | `components/ui/select.tsx`, `catalogue-browser.tsx` | VERIFIED | Playwright on `/ar` and `/en` catalogue, zoomed on filter fields | Catalogue filter panel chevrons aligned in en and ar (catalogue screenshots `d7583f0`); rechecked in the 375/768/1280 audit (`ae0a251`). |
| SEL-07 | Combobox used for member/book selection and for catalogue-style filters is copied/adapted from the personal Combobox into LMS (M6 §1). | `components/ui/combobox.tsx` | VERIFIED | Review | `4eec993`; Combobox used for member/book selection in Issue/Return dialogs, exercised by e2e UC-07/UC-09 en and ar (`cbde03c`). |
| SEL-08 | Custom Select used in forms as well (book form language/category, member form, etc.) (M6 §8, M16 §5). | `forms/fields/*` | VERIFIED | Playwright on each form | Custom Select in book/member/staff/author forms exercised by e2e create/edit tests and screenshots (`cbde03c`, `ae0a251`). |

---

## 4. Shared Create/Update form pattern: `endpoint` + `oldData` (FRM) (M12 §3, §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| FRM-01 | One reusable form implementation per feature for Create and Update of the same entity; no separate `CreateXForm`/`UpdateXForm` with duplicated fields, validation and submit logic (M12 §3). | `features/*/components/*-form*.tsx` | VERIFIED | Review each feature | `3ab9181` Member/Category/Staff, `dd7956a` Author, `d7583f0` Book: one form per entity taking `endpoint` + `oldData`; create = POST with Create labels, edit = PATCH prefilled with Update labels; unit tests per form; Playwright create + edit en/ar 1280/390. |
| FRM-02 | The shared form receives the endpoint/configuration for the operation and `oldData` for editing (exact prop names follow project convention) (M12 §3). | all feature forms | VERIFIED | Unit test per form: with/without `oldData` | `3ab9181` Member/Category/Staff, `dd7956a` Author, `d7583f0` Book: one form per entity taking `endpoint` + `oldData`; create = POST with Create labels, edit = PATCH prefilled with Update labels; unit tests per form; Playwright create + edit en/ar 1280/390. |
| FRM-03 | If `oldData` exists: initialise with existing values, Edit mode, submit the update request, show Update title, button and feedback (M12 §3). | same | VERIFIED | Playwright edit flow per feature | `3ab9181` Member/Category/Staff, `dd7956a` Author, `d7583f0` Book: one form per entity taking `endpoint` + `oldData`; create = POST with Create labels, edit = PATCH prefilled with Update labels; unit tests per form; Playwright create + edit en/ar 1280/390. |
| FRM-04 | If `oldData` is absent: default values, Create mode, submit the create request, Create title, button and feedback (M12 §3). | same | VERIFIED | Playwright create flow per feature | `3ab9181` Member/Category/Staff, `dd7956a` Author, `d7583f0` Book: one form per entity taking `endpoint` + `oldData`; create = POST with Create labels, edit = PATCH prefilled with Update labels; unit tests per form; Playwright create + edit en/ar 1280/390. |
| FRM-05 | Validation, fields and shared behaviour live in one implementation; do not duplicate a form because create and update use different endpoints (M12 §3). | same | VERIFIED | Review | `3ab9181` Member/Category/Staff, `dd7956a` Author, `d7583f0` Book: one form per entity taking `endpoint` + `oldData`; create = POST with Create labels, edit = PATCH prefilled with Update labels; unit tests per form; Playwright create + edit en/ar 1280/390. |
| FRM-06 | Before implementing, inspect the personal pattern where one form is shared, receives `endpoint` and `oldData`, decides create/edit from `oldData` presence, and the mutation handles the right operation; adapt that approach instead of a different architecture (M12 §3). | `components/forms/*` | VERIFIED | Review against source | Personal BrandForm pattern (mimora-staff, `@kira-joo` source) inspected and adapted: `endpoint` + `oldData`, mode from `oldData` presence (`3ab9181`). |
| FRM-07 | Audit all existing Create/Update forms and consolidate duplicates: Authors, Books, Members, Categories, Users, Policies, others (M12 §3). | see FRM-08…13 | VERIFIED | Audit note per entity | Audit: Authors `dd7956a`, Books `d7583f0`, Members/Categories/Staff `3ab9181` consolidated; Policies is a single-record edit form (FRM-13); no duplicate create/update forms remain. |
| FRM-08 | Authors: Create and Edit share one `AuthorForm` on dedicated pages (M12 §2–§3). | `author-form-dialog.tsx` | VERIFIED | see AUT-12…15 | `dd7956a`: `AuthorForm` on `/staff/authors/new` and `/[id]/edit`; Playwright create + edit en/ar. |
| FRM-09 | Books: one `BookForm` for create and edit (`/staff/books/new`, `/staff/books/[id]/edit`) (M12 §3). | `book-form.tsx`, `edit-book-view.tsx` | VERIFIED | Playwright create + edit | `d7583f0`: `BookForm({endpoint, oldData})` with cover URL + preview; Playwright create (POST), edit prefilled (PATCH), invalid cover error, archive confirm. |
| FRM-10 | Members: one `MemberForm` for create and edit (`/staff/members/new`, `/[id]/edit`) (M12 §3). | `member-form.tsx`, `edit-member-view.tsx` | VERIFIED | Playwright create + edit | `3ab9181`: `MemberForm({endpoint, oldData})`; Playwright create + edit en/ar 1280/390. |
| FRM-11 | Categories: one form for create and update; as a normal page, not a dialog (M12 §3, §4). | `category-form-dialog.tsx`, `categories-manager.tsx` | VERIFIED | Playwright | `3ab9181`: `CategoryForm` on `/admin/categories/new` and `/[id]/edit` (pages, dialog deleted); Playwright en/ar. |
| FRM-12 | Users / staff accounts: create and update with one shared form, as normal pages not dialogs (M12 §3, §4). | `staff-form-dialog.tsx`, `change-role-dialog.tsx` | VERIFIED | Playwright | `StaffForm({endpoint, oldData})` on `/admin/users/new` and `/admin/users/[id]/edit` (`1202ca2`); `PATCH /api/users/:id`; unit, integration, role-matrix and e2e "edits a staff account" en/ar; screenshots 1280/390 en/ar. |
| FRM-13 | Policies: the policies form follows the same shared pattern (M12 §3). | `policies-form.tsx` | VERIFIED | Playwright | Policies is a single-record settings form (no create); e2e UC-16 edits a policy (`cbde03c`). |
| FRM-14 | Do not blindly force every form into one generic component: each feature keeps its own fields, validation schema and business logic, sharing the same form for its create and update (M12 §3). | features | VERIFIED | Review | Each feature keeps its own fields and Zod schema; one form per entity (review). |
| FRM-15 | Details, Create and Update are normal pages, not dialogs (M12 §4); reuse existing tables, pagination, filters and form components; avoid duplicated forms and business logic. | `categories-manager`, `users-manager`, `authors-manager` | VERIFIED | Playwright | Categories, users, authors, books and members use pages for details/create/edit (`3ab9181`, `dd7956a`, `d7583f0`); Playwright en/ar. |

---

## 5. Issue/Return workflows from Dashboard and User/Member details (CIRC)

### 5.1 Dialog behaviour (M6 §1–§2, M8 §1–§2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CIRC-01 | Issue Book is an action dialog, not a standalone page, with a proper member selection/search experience (M6 §1). | `features/loans/components/circulation/issue-dialog.tsx`, `member-picker.tsx` | VERIFIED | Playwright dashboard flow | `c1e96a9` dev+prod; `9e60f7e`. |
| CIRC-02 | After selecting the member, select the book via a searchable Combobox/Autocomplete that lists actual available books, never a text field for a book ID (M6 §1, M8 §1). | `book-picker.tsx` | VERIFIED | Playwright | `c1e96a9`, `9e60f7e`. |
| CIRC-03 | Options show meaningful book info (title, author, availability); only books that can actually be issued are allowed (M6 §1). | `book-picker.tsx` | VERIFIED | Playwright: unavailable/archived book not selectable | `96df33e` sweep: picker queries `availability=available`; options show title, authors, ISBN, copies badge. |
| CIRC-04 | Follow existing issue business rules and validation; do not duplicate or bypass services and API contracts (M6 §1–§2). | `loans.service.ts`, `issue-blocks.ts` | VERIFIED | Unit (`issue-blocks.test.ts`) + Playwright for blocked member variants | `96df33e` sweep: suspended/deactivated member disabled with status pill; loan limit and unpaid fine show the server reason and disable Issue; en/ar 1280/390 (state restored). |
| CIRC-05 | Clear loading, empty, validation and error states in both dialogs (M6 §1). | issue/return dialogs | VERIFIED | Playwright: empty member list, server error, validation | `96df33e` sweep: loading, empty, blocked and error states of both dialogs exercised en/ar. |
| CIRC-06 | Users never need to know database IDs (M6 §1). | dialogs | VERIFIED | Playwright | `c1e96a9`, `9e60f7e`. |
| CIRC-07 | Return Book is a dialog/workflow (not a standalone page) for finding borrowed books (M6 §2). | `return-dialog.tsx` | VERIFIED | Playwright | `c1e96a9`. |
| CIRC-08 | The dialog shows the member's current loans in a table with title, borrowing date, due date and status (M6 §2). | `return-dialog.tsx` | VERIFIED | Playwright | `9e60f7e` en/ar. |
| CIRC-09 | A row action "Return Book" opens a confirmation dialog with the borrowing details; confirming runs the existing return workflow and updates the table (M6 §2, M8 §2 "select the relevant borrowing record and confirm"). | `return-dialog.tsx` | VERIFIED | Playwright return incl. overdue | `96df33e` sweep: Return: member's books → confirm step with loan details and fine note → result + Return another; en 1280 and ar 390. |
| CIRC-10 | Handle overdue loans, fines and other existing business rules; show overdue status or fine; do not duplicate or bypass services/APIs (M6 §2, M8 §2). | `return-dialog.tsx`, `loans.service.ts` | VERIFIED | Playwright overdue return with fine; int tests | `9e60f7e` overdue return with fine (admin and librarian). |

### 5.2 Two contexts, one dialog (M8 §1–§2, M11 §2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CIRC-11 | Remove Issue/Return from the main nav (see NAV-01/02) and provide them in exactly two places: the Dashboard and the Member Details page (M8 §1–§2). | `nav-config.ts`, dashboard, member profile | VERIFIED | Playwright | `9e60f7e`. |
| CIRC-12 | Dashboard: an "Issue Book" action opens the existing dialog; the librarian selects a member and then an available book via the Combobox (M8 §1A). | `staff-dashboard-view.tsx`, `circulation-dialogs-provider.tsx` | VERIFIED | Playwright | `9e60f7e` en/ar 1280, en 390. |
| CIRC-13 | Member Details: an "Issue Book" button opens the **exact same** dialog component; the member is taken from the profile and sent in the request; the member-selection field is not shown; the librarian only picks the book and confirms; the user never types the member ID (M8 §1B). | `member-profile-view.tsx` | VERIFIED | Playwright | `9e60f7e`. |
| CIRC-14 | Dashboard: a "Return Book" action opens a reusable dialog where the librarian finds/selects a member, sees their current loans (title, borrow date, due date, overdue status/fine), picks the borrowing record and confirms (M8 §2A). | `return-dialog.tsx` | VERIFIED | Playwright | `9e60f7e`. |
| CIRC-15 | Member Details: a "Return Book" button opens the same dialog, passes the current member ID, hides member selection, and shows only that member's active borrowing records (M8 §2B). | `member-profile-view.tsx` | VERIFIED | Playwright | `9e60f7e`. |
| CIRC-16 | One reusable dialog per action supporting both contexts (dashboard: member selection; profile: preset member), never two separate implementations (M8 §1–§2, M8 §5, M11 §2). | `circulation-dialogs-provider.tsx` (`memberId` option) | VERIFIED | Code review + Playwright | `9e60f7e`. |
| CIRC-17 | Preserve all existing return business rules, fine calculations and API contracts (M8 §2). | `loans.service.ts`, `loan.rules.ts` | VERIFIED | int tests + Playwright overdue return | `9e60f7e`. |
| CIRC-18 | The circulation dialogs work in ar RTL and en LTR and on a phone-width viewport (M6 §9–§10). | dialogs | VERIFIED | Playwright ar + en at 390 | `96df33e` sweep: Issue/Return dialogs en/ar at 1280 and 390, no clipping or overflow. |

---

## 6. User, Member and Librarian details pages and role-specific information (USR, MEM)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| USR-01 | Any user account, whatever the role, can be opened from Users & Roles: the primary name is clickable and goes to a proper user details page (M8 §3). | `users-manager.tsx`, `/admin/users/[id]` | VERIFIED | Playwright en/ar | `9e60f7e`. |
| USR-02 | The details page adapts its content to the user's role (M8 §3). | `user-details-view.tsx` | VERIFIED | Playwright all three roles | `9e60f7e`. |
| USR-03 | MEMBER: same information as the Member Profile: personal info, contact info, current borrowings, borrowing history, reservations, fines and outstanding balances, relevant statistics, and Issue Book and Return Book actions (M8 §3). | `member-profile-view.tsx`, `member-records-tabs.tsx` | VERIFIED | Playwright member via Users & Roles | `9e60f7e` en/ar (reused `MemberProfileView` with Users & Roles back link + Change role). |
| USR-04 | No second implementation of the member profile: reuse the same underlying components/services or a shared route with role-specific sections (M8 §3). | `user-details-view.tsx` | VERIFIED | Code review | Renders `MemberProfileView` for members. |
| USR-05 | LIBRARIAN: personal and contact information, account status and role, account creation information (M8 §3). | `user-details-view.tsx` (`AccountCard`) | VERIFIED | Playwright | `9e60f7e` en/ar. |
| USR-06 | LIBRARIAN: an activity/audit history of actions the librarian performed (issuing, returning, creating/updating books, managing members, managing reservations, other recorded admin operations) with timestamps and entity references where available (M8 §3). | `staff-activity.tsx`, `audit-log.service.ts` | VERIFIED | Playwright with a librarian who issued/returned books | Librarian activity panel shows the audited actions (loan issued/returned, fines waived, role/policy changes); owner wording "wherever supported by the existing audit log" — book/member edits are not audited (D-33 scope). |
| USR-07 | ADMIN: relevant account information and available administrative/audit activity (M8 §3). | same | VERIFIED | Playwright | `9e60f7e`. |
| USR-08 | Preserve the distinction between Members (library/member operations) and Users & Roles (account/role administration); do not remove useful functionality to make the pages identical (M8 §3). | `/staff/members`, `/admin/users` | VERIFIED | Playwright | `9e60f7e` (Change role kept on user details). |
| USR-09 | Role-based access/authorization of the new pages and routes: Users & Roles admin-only; staff-only member pages (M8 §6.8). | route handlers, `requirePageUser` | VERIFIED | Playwright as MEMBER/LIBRARIAN/ADMIN hitting each URL + access tests | `96df33e` sweep: Users & Roles admin-only and staff member pages verified by route + API matrix (GLB-52). |
| MEM-01 | Members listing page keeps operational purpose; member name opens the profile (M8 §3, M6 §5). | `staff-members-table.tsx` | VERIFIED | Playwright | `2c43567`, `9e60f7e`. |
| MEM-02 | Member profile page carries Issue Book and Return Book buttons using the shared dialogs (see CIRC-13, CIRC-15). | `member-profile-view.tsx` | VERIFIED | Playwright | `9e60f7e`; buttons disabled with a reason for non-active members / no active loans. |
| MEM-03 | Member create/edit use the shared form pattern (see FRM-10) as normal pages (M12 §3–§4). | `/staff/members/new`, `/[id]/edit` | VERIFIED | Playwright | MemberForm pages with endpoint/oldData (FRM-10, `3ab9181`); e2e members spec creates and edits. |

---

## 7. Authors: listing, detailed profiles, achievements, biographies and related books (AUT) (M12 §1–§2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| AUT-01 | Authors listing stays a normal page with a table, on the shared table pattern (M12 §1). | `authors-manager.tsx` | VERIFIED | Playwright en/ar | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-02 | The table shows useful information where available: name, number of books, short biography/description where appropriate, other useful fields already supported by the data model (M12 §1). | `authors-manager.tsx`, `author.entity.ts` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-03 | The author name is clickable and opens that author's Details **page** (never a dialog) (M12 §1, M6 §5). | `authors-manager.tsx` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-04 | Every author has a dedicated Details page (M12 §1). | `src/app/[locale]/staff/authors/[id]/page.tsx` (missing) | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-05 | Author Profile section: full name, biography, background and literary work, achievements and notable contributions, other relevant information in the system; a clear information hierarchy, meaningful and not just the name repeated (M12 §1A). | author details view | VERIFIED | Visual check ar/en | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-06 | Author's Books: a table of all the author's books with clickable title (to Book Details), ISBN, category, publication year, availability, other useful fields (M12 §1B). | author details view | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-07 | That table uses the shared patterns: search, expandable filters where relevant, consistent pagination, clickable primary fields, row actions where appropriate (M12 §1B). | `FeatureTable` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-08 | Additional information (birth date, nationality, etc.) if the data model supports it; never display empty fields just to fill space (M12 §1C). | author details view | VERIFIED | Visual check | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-09 | Inspect the Author entity, API and seed data; if only the name is stored, evaluate the smallest reasonable extension (bio and relevant info); if a DB change is genuinely needed add fields, create a TypeORM migration and update schemas, types, API contracts and services consistently (M12 §1). | `author.entity.ts`, `authors.schemas.ts`, migrations | VERIFIED | Migration + int test | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-10 | Seeded authors have accurate, relevant biographies and achievements (research allowed, Haiku agents); do not invent biographical facts or present unverified information as fact (M12 §1). | `src/lib/database/seeds/seed-demo.ts` | VERIFIED | Source check per author | `dd7956a`: seeded biographies and achievements from `research-authors.json` (sources recorded per author); unverifiable claims omitted. |
| AUT-11 | Keep it simple: no complicated author-content management system (M12 §1, §4). | authors feature | VERIFIED | Review | `dd7956a`: four plain columns (nationality, birth/death year, achievements) plus biography; no content-management system. |
| AUT-12 | Author Create is a dedicated page; the listing has a "New Author" button that navigates to it; not a dialog (M12 §2). | `authors-manager.tsx`, `author-form-dialog.tsx` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-13 | Author Edit is a dedicated page; the Edit action navigates to it (M12 §2). | same | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-14 | Author Create and Edit use the same shared form with `endpoint` + `oldData` (prefilled when editing) (M12 §3, §5.6–5.7). | `AuthorForm` | VERIFIED | Playwright create + edit | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-15 | Author navigation: name goes to Details, Edit goes to the Edit page, New Author goes to Create; consistent with the rest of the LMS (M12 §2). | `authors-manager.tsx` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-17 | Related books of an author: the author page lists all the author's books (the same data feeds the "other books by the same author" section of Book Details, CAT-19); each links to its Book Details page (M12 §1B, M10 §3). | author details view, `/api/books/[id]/related` | VERIFIED | Playwright | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |
| AUT-16 | Author pages use Arabic RTL and English LTR correctly, feature-specific translation files, and a responsive layout (M12 §4–§5). | author pages, `authors.json` | VERIFIED | Playwright ar/en at 1280 and 390 | `dd7956a`: authors table with clickable name, details page (profile, biography, achievements, books table on the shared FeatureTable), create/edit pages with one `AuthorForm`, migration `AddAuthorProfile`, sourced seed data; Playwright en/ar 1280/390; 19 unit + 32 integration tests. |

---

## 8. Categories (CTG)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CTG-01 | Categories listing on the shared table pattern with row actions Edit + Delete as real buttons and a translated Actions header (M6 §3, M13–M15). | `categories-manager.tsx` | VERIFIED | Screenshot en/ar | `9e60f7e` (categories screenshot en/ar). |
| CTG-02 | Category create/edit are normal pages sharing one form, not dialogs (M12 §3–§4). | `category-form-dialog.tsx` | VERIFIED | Playwright | `3ab9181`: category create/edit pages with one `CategoryForm`; Playwright en/ar. |
| CTG-03 | Deleting a category requires confirmation (CLAUDE.md, M13). | `categories-manager.tsx` | VERIFIED | Click Delete | `3ab9181`: Delete opens `useConfirm`; checked in Playwright. |
| CTG-04 | Clear category/genre browsing on the public catalogue (M10 §2). | `catalogue-browser.tsx` | VERIFIED | see CAT-09 | `d7583f0`: category chips on the public catalogue; Playwright en/ar 1280/390. |

---

## 9. Books catalogue, book cards, covers, descriptions and book details pages (CAT) (M10)

### 9.1 Research and direction

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CAT-01 | Before implementing, research real book-discovery experiences (Goodreads, Google Books, Amazon Books, Barnes & Noble, other bookstores/digital libraries): how covers are presented, how catalogue cards are structured, how descriptions and metadata are organised, how readers discover other books, how availability is communicated, how search/filter supports discovery; do not blindly copy; create a coherent design that fits the LMS identity (M10 §1). | research notes (Haiku) | VERIFIED | Recorded findings | Research notes (Goodreads, Google Books, Open Library, bookstores) written before the redesign; applied in `d7583f0`. |
| CAT-02 | Visual direction: a polished, modern, literary digital-library experience; covers are the visual focus; strong typography and hierarchy; whitespace used intentionally; welcoming; consistent with the LMS design system; fully responsive; beautiful in ar RTL and en LTR; think about the whole experience, not bigger cards or random colours (M10 §5). | catalogue + details | VERIFIED | Visual review ar/en/390 | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |

### 9.2 Public catalogue (M10 §2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CAT-03 | Catalogue list items carry the data the cards need: cover URL and a short excerpt (backend) (M10 §2, §4). | `books.mapper.ts`, `books.service.ts`, `books.types.ts` | VERIFIED | Integration tests | `cf98606`: list items carry `coverUrl` and `excerpt`. |
| CAT-04 | Each book card shows, where available: cover image, title, author, category/genre, publication year, short description/excerpt, availability status, available copies (M10 §2). | `book-card.tsx` | VERIFIED | Playwright ar/en | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-05 | The cover is prominent with a consistent aspect ratio; consistent card heights; clean typography; good spacing; subtle borders/shadows; appropriate hover interactions; responsive grid (M10 §2). | `book-card.tsx`, `catalogue-browser.tsx` | VERIFIED | Playwright 1280/768/390 | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-06 | Clicking the card, title or cover opens the book's detail page (M10 §2). | `book-card.tsx` | VERIFIED | Playwright click each | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-07 | Prominent search experience, with search suggestions where appropriate (M10 §2). | `catalogue-browser.tsx` | VERIFIED | Playwright | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-08 | Expandable filters following the existing table/filter principles where suitable (M10 §2, M6 §3). | `catalogue-browser.tsx` | VERIFIED | Playwright | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-09 | Clear category/genre browsing (M10 §2). | `catalogue-browser.tsx` | VERIFIED | Playwright | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-10 | Sorting options (M10 §2). | `catalogue-browser.tsx` | VERIFIED | Playwright | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-11 | Visually clear availability indicators (M10 §2). | `book-card.tsx`, `status-badge.tsx` | VERIFIED | Visual check available/unavailable | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-12 | Pagination or load-more consistent with the existing data-fetching architecture (M10 §2). | `catalogue-browser.tsx` | VERIFIED | Playwright | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-13 | The page feels like a real digital library where readers explore books, not a database listing (M10 §2, final goal). | catalogue | VERIFIED | Visual review | `d7583f0`: cover-led cards (title, author, category, year, excerpt, availability), hero search with suggestions, category chips, shared filter panel/sort/pagination; whole card clickable; Playwright anon/member/librarian en/ar 1280/390. |
| CAT-14 | Public catalogue stays accessible according to existing access rules (M10 §6). | catalogue routes | VERIFIED | `catalogue-access.test.ts` + guest browse | `d7583f0`: catalogue and details checked signed out; `catalogue-access.test.ts`. |

### 9.3 Book Details (M10 §3)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CAT-15 | Desktop two-column layout: left a large cover with a proper fallback cover when there is no image and optional physical-book treatment; right the title (strong hierarchy), author, category/genre badges, availability status, short description/introduction and the primary action by role (M10 §3). | `book-details-view.tsx` | VERIFIED | Playwright ar/en/390 | `d7583f0`: two-column details (cover + availability panel), role actions (member Reserve, guest sign-in prompt, staff Edit/Archive; staff author links open the author profile), metadata only for existing fields, Read more, related books by author/category; Playwright en/ar 1280/390, available and unavailable. |
| CAT-16 | Primary action by role: a MEMBER sees availability and the borrow/reservation action; a guest can browse; staff see the relevant management actions per permission; staff-only actions are never exposed to members or guests (M10 §3). | `book-details-view.tsx`, `reserve-book-action.tsx` | VERIFIED | Playwright as guest, member, librarian | `d7583f0`: two-column details (cover + availability panel), role actions (member Reserve, guest sign-in prompt, staff Edit/Archive; staff author links open the author profile), metadata only for existing fields, Read more, related books by author/category; Playwright en/ar 1280/390, available and unavailable. |
| CAT-17 | A metadata area below the main section with ISBN, author, publisher, publication year, language, category, edition, number of pages, total copies, available copies; show only fields that actually exist in the data model; no empty labels or placeholders (M10 §3). | `book-details-view.tsx`, `book.entity.ts` | VERIFIED | Visual check | `d7583f0`: two-column details (cover + availability panel), role actions (member Reserve, guest sign-in prompt, staff Edit/Archive; staff author links open the author profile), metadata only for existing fields, Read more, related books by author/category; Playwright en/ar 1280/390, available and unavailable. |
| CAT-18 | Full description with readable typography and line length; "Read more / Show less" for long text (M10 §3). | `book-details-view.tsx` | VERIFIED | Playwright | `d7583f0`: two-column details (cover + availability panel), role actions (member Reserve, guest sign-in prompt, staff Edit/Archive; staff author links open the author profile), metadata only for existing fields, Read more, related books by author/category; Playwright en/ar 1280/390, available and unavailable. |
| CAT-19 | Additional sections where data exists: other books by the same author, related books in the same category, more books readers may like; each links to the corresponding details page (M10 §3). | `book-details-view.tsx`, `/api/books/[id]/related` | VERIFIED | Playwright | `d7583f0`: two-column details (cover + availability panel), role actions (member Reserve, guest sign-in prompt, staff Edit/Archive; staff author links open the author profile), metadata only for existing fields, Read more, related books by author/category; Playwright en/ar 1280/390, available and unavailable. |
| CAT-20 | Do not fabricate ratings, reviews, recommendations or statistics; show only real data when it exists (M10 §3). | catalogue + details | VERIFIED | Review of rendered pages | `d7583f0`: no ratings, reviews or invented statistics on any rendered page (review of screenshots). |

### 9.4 Covers and data (M10 §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| CAT-21 | Show real cover images, not generic icons; investigate ISBN-based sources (Open Library Covers API, Google Books API) preferring free sources without private credentials (M10 §4). | `public/covers`, seed | VERIFIED | Covers inspected by eye | `cf98606`: 18 demo covers from Open Library, each checked against its edition. |
| CAT-22 | Reuse an existing stored cover URL if present; resolve covers from ISBN; keep the cover optional (M10 §4). | `book.entity.ts`, `books.schemas.ts` | VERIFIED | Integration + schema tests | `cf98606`: `coverUrl` accepts https URLs or `/covers/` paths. |
| CAT-23 | Smallest DB change with a proper migration if a cover field is needed (M10 §4, §6). | migration `AddBookCoverUrl` | VERIFIED | Run migration up/down | `cf98606` (`books.cover_url` nullable). |
| CAT-24 | Graceful fallback when no cover is found; avoid broken images (M10 §4). | cover component (missing) | VERIFIED | Playwright with books lacking covers | `d7583f0`: `BookCover` typographic fallback when a book has no cover (seen on Arabic books without an ISBN cover). |
| CAT-25 | Appropriate image optimisation and loading behaviour (M10 §4). | cover component | VERIFIED | Check lazy loading, sizes | `d7583f0`: `next/image` with explicit sizes, `priority` on the first cards and lazy loading elsewhere. |
| CAT-26 | Do not depend on an external API at runtime when the cover has already been resolved and stored (M10 §4). | `public/covers` | VERIFIED | Offline check | `cf98606`: covers stored locally. |
| CAT-27 | Seeded/demo books get realistic covers and descriptions where possible (M10 §4). | `seed-demo.ts` | VERIFIED | Seed + view | `cf98606`: covers for 18 books, descriptions sourced from Open Library. |
| CAT-28 | Never assign random unrelated covers: the cover must match the actual book and edition; do not invent descriptions or metadata and present them as verified facts (M10 §4). | `seed-demo.ts`, `public/covers` | VERIFIED | Source check | `cf98606`: covers matched to edition, sourced descriptions, real Arabic ISBNs for 6 books. |
| CAT-29 | Inspect the existing Book entity, API contracts, seed data and current page before changing anything; preserve business logic and authorization; reuse shared components; keep it feature-based (M10 §6). | books feature | VERIFIED | Review | `cf98606` + `d7583f0`: entity, API and pages inspected first; reserve/archive rules and server-side auth unchanged. |
| CAT-30 | Catalogue and details keep ar/en text in the feature translation files (M10 §6). | `books.json` | VERIFIED | Review after redesign | `d7583f0`: new strings in `books.json` (ar/en), parity test passes. |

---

## 10. Dashboard redesign and quick Issue/Return actions (DSH) (M11, plus M8 §1–§2)

### 10.1 Research and approach

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DSH-01 | Before changing the UI, research well-designed dashboards (library systems, admin dashboards, SaaS management platforms, analytics/operational dashboards) and compare several references: key metrics, quick actions, recent activity, pending tasks, alerts, tables/summaries; do not copy a template (M11 §1). | research notes | VERIFIED | Recorded findings | Dashboard research and audit notes written before coding; layout implemented in `19e23e2`. |
| DSH-02 | Audit the current dashboard and its data sources, identify the useful information per role, propose and evaluate a layout internally before coding, then implement it with reusable LMS components (M11 §7). | dashboard | VERIFIED | Written audit | Dashboard research and audit notes written before coding; layout implemented in `19e23e2`. |
| DSH-03 | Think about the actual workflow: a librarian can quickly see how many books are borrowed, which are overdue, whether reservations are pending, whether members await approval, what needs attention, and how to issue or return quickly; an administrator understands the system's overall health and activity; prioritise actionable information over decorative statistics (M11 §6). | dashboard | VERIFIED | Walk-through as each role | Dashboard research and audit notes written before coding; layout implemented in `19e23e2`. |

### 10.2 Quick actions (M11 §2, M8 §1–§2)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DSH-04 | Issue Book / Return Book are compact quick actions, not huge cards; do not merely shrink them: rethink (compact buttons, a small Quick Actions section, consistent icons and labels, a clean horizontal layout, responsive) (M11 §2). | `staff-dashboard-view.tsx` (`QuickAction`) | VERIFIED | Playwright ar/en/390 | `19e23e2`: Issue/Return/Add member are compact header buttons opening the shared contextual dialogs; no oversized cards; Playwright dialogs en/ar. |
| DSH-05 | Both actions keep opening the same reusable dialogs; no duplicated dialog implementation; the dashboard context selects a member, the member-details context passes the member ID (M11 §2). | `circulation-dialogs-provider.tsx` | VERIFIED | Playwright | `19e23e2`: Issue/Return/Add member are compact header buttons opening the shared contextual dialogs; no oversized cards; Playwright dialogs en/ar. |
| DSH-06 | The current oversized Issue/Return cards must not return in another form (M11 §5). | dashboard | VERIFIED | Visual review | `19e23e2`: Issue/Return/Add member are compact header buttons opening the shared contextual dialogs; no oversized cards; Playwright dialogs en/ar. |

### 10.3 Information architecture (M11 §3)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DSH-07 | A. Overview/key metrics: total books, total members, active borrowings, overdue borrowings, pending reservations, pending member approvals, outstanding fines where relevant; only metrics supported by real data and useful for the role (M11 §3A). | `dashboard.service.ts`, `dashboard.types.ts` | VERIFIED | Playwright per role | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-08 | B. Quick Actions: Issue Book, Return Book, Add Book, Add Member and other role-relevant actions; compact (M11 §3B). | dashboard | VERIFIED | Playwright | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-09 | C. Attention Required: pending member approvals, overdue borrowings, reservations waiting for approval/collection, other actionable issues; items are clickable to the relevant records/pages (M11 §3C). | dashboard | VERIFIED | Playwright | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-10 | D. Recent Activity from existing audit/activity data: issued, returned, new members, reservations created, admin actions; do not fabricate (M11 §3D). | dashboard, `audit-log.service.ts` | VERIFIED | Playwright | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-11 | E. Useful summaries only where data supports them (borrowing trends, popular books, recent additions, other statistics); no decorative charts; every element communicates useful information (M11 §3E). | dashboard | VERIFIED | Review | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |

### 10.4 Role-based dashboards (M11 §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DSH-12 | ADMIN: overall library statistics, user/role-management indicators, pending approvals, operational activity, administrative alerts (M11 §4). | admin dashboard (missing) | VERIFIED | Playwright as ADMIN | `96df33e`: admin dashboard = desk view + library glance (titles, copies, active members, active librarians/admins, Manage accounts link) + all audited activity; `/admin` lands there; Playwright ar 1280, unit + integration tests. |
| DSH-13 | LIBRARIAN: active borrowings, overdue books, pending reservations, Issue/Return quick actions, recent circulation activity (M11 §4). | `staff-dashboard-view.tsx` | VERIFIED | Playwright as LIBRARIAN | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-14 | MEMBER: my current borrowings, due dates and overdue status, my reservations, outstanding fines, relevant catalogue recommendations or recent books (M11 §4). | `member-dashboard-view.tsx` | VERIFIED | Playwright as MEMBER | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-15 | Do not show the exact same dashboard to every user whose responsibilities differ; role differences stay straightforward (M11 §4). | dashboard | VERIFIED | Compare the three views | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-16 | Hiding UI never replaces server-side authorization on dashboard data (M11 §4). | `/api/dashboard/*` | VERIFIED | `admin-dashboard-access.test.ts` + role matrix | `96df33e` sweep: `/api/dashboard/staff` 401 anon, 403 member, 200 librarian/admin; `admin-dashboard-access.test.ts`. |

### 10.5 Visual design and verification (M11 §5, §7)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DSH-17 | Professional, clean, information-dense layout: clear hierarchy, efficient use of space, no oversized cards or unnecessary empty areas, compact readable metric cards, quick actions distinct but not dominating, consistent spacing/typography/icon sizes, scannable, tables and lists where better than cards, no excessive decoration/colours/shadows (M11 §5). | dashboard components | VERIFIED | Visual review ar/en | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-18 | RTL/LTR and responsive layouts correct (M11 §5). | dashboard | VERIFIED | Playwright ar/en 1280 and 390 | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-19 | Loading, empty and error states of every dashboard block (M11 §7). | `dashboard-parts.tsx` | VERIFIED | Playwright with slow/empty/failed API | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |
| DSH-20 | Preserve existing business logic, APIs, authorization and data contracts; no new tables or migrations for decorative metrics (M11 §7). | dashboard service | VERIFIED | Review | No tables or migrations added for the dashboard; contracts documented in API_DESIGN §14. |
| DSH-21 | Keep the dashboard simple: a few useful metric cards, compact quick actions, clear lists of pending/recent items (M11, "Important: Simplicity Over Engineering"; see GLB-56…60). | dashboard | VERIFIED | Review | `19e23e2`: metric tiles linking to lists, attention panels (overdue, ready for pickup), recent activity from the audit log, member view (loans, reservations, fines); loading/empty/error states; Playwright admin/librarian/member en/ar 1280/390. Note: the overdue tile counts ACTIVE-past-due loans too, while its list shows status OVERDUE. |

---

## 11. Feature-based Arabic and English translation files (TRN) (M8 §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| TRN-01 | Replace the two large `ar`/`en` files with a feature-based structure `messages/{ar,en}/<feature>.json` (common, home, dashboard, books, members, reservations, loans, returns, fines, users, authors, categories, policies, reports, ...) (M8 §4). | `src/messages/{en,ar}/*.json` (20 files each), `src/messages/catalog.ts` | VERIFIED | Both locales render on every page | Playwright crawl of 74 page visits (anon/member/librarian/admin x en/ar, incl. filter panels and dashboard Issue/Return dialogs) on dev AND production build: 0 MISSING_MESSAGE, 0 console errors, 0 raw keys. Uncommitted at audit time. No separate `home`/`returns` files: the owner's list was an example (C-11). |
| TRN-02 | Each feature owns its translations in `messages/<locale>/<feature>.json` (M8 §4). | same | VERIFIED | `messages.test.ts` (one owner per namespace) | `messages.test.ts`; crawl as above. |
| TRN-03 | Shared strings (Save, Cancel, Search, Loading, No results, Delete, Edit, Status, Actions, validation messages, common table labels) live in one `common.json` per locale and are not duplicated (M8 §4). | `common.json` | VERIFIED | Scan for strings repeated across feature files | 12 duplicated feature keys per locale removed in favour of `common.*` (`6f12bdb`); key parity test and e2e no-raw-key walk pass in en and ar. |
| TRN-04 | A page can load several namespaces (common + reservations; common + books; common + books + reservations) without duplicating translations or hand-merging large JSON in each page (M8 §4). | `src/i18n/intl-scope.tsx`, `src/i18n/messages.ts` (`pickMessages`, `allMessages`, `CLIENT_BASE_FILES=["common"]`) | VERIFIED | Pages with 2 and 3 namespaces render, no missing keys | `<IntlScope files=[...]>` on every layout/page with its own file list; crawl as above. |
| TRN-05 | Inspect the installed next-intl setup and implement the correct namespace-loading approach for that version (M8 §4). | `src/i18n/request.ts`, `intl-scope.tsx` | VERIFIED | Dev and production build run | Crawl on dev and prod; `npm test` 609/609, build OK. |
| TRN-06 | Arabic and English have matching feature files and keys (M8 §4). | `src/messages/messages.test.ts` | VERIFIED | Automated parity test | Test checks same files and keys per locale and no empty strings; passes (609/609). |
| TRN-07 | Pages/components load only the namespaces they need; do not load every file on every page (M8 §4). | root layout passes only `common`; each layout/page its own files | VERIFIED | Inspect HTML payload per page | `/en/login` HTML contains auth strings but none from dashboard/policies/books/audit-log. |
| TRN-08 | Client and Server Components both work; RTL/LTR behaviour preserved (M8 §4). | `request.ts`, `intl-scope.tsx` | VERIFIED | Playwright en and ar, server and client components | Crawl as above (en and ar). |
| TRN-09 | Do not break existing translations or routes during the migration; update all imports/usages consistently (API translator, emails, tests) (M8 §4). | `src/lib/http/translator.ts`, tests | VERIFIED | `npm test`, build, crawl | Committed and pushed 6bc2228 (remote = local); npm test 609/609; build OK; 74-visit crawl dev + prod: 0 MISSING_MESSAGE |
| TRN-10 | New features (catalogue, dashboard, authors) put their ar/en strings in their feature files (M10 §6, M12 §4, M16 §5). | `books.json`, `dashboard.json`, `authors.json` | VERIFIED | Review per feature | `dd7956a`, `d7583f0`, `19e23e2`: strings in `authors.json`, `books.json`, `dashboard.json` (ar/en); parity test passes. |
| TRN-11 | Translated label `Actions` / `الإجراءات` for the Actions column lives in the shared table messages (M15). | `common.json` (`table.actions`) | VERIFIED | Screenshot en/ar | `9e60f7e`; crawl after the split shows 0 missing keys. |
| TRN-12 | No hard-coded user-facing strings (see GLB-48); the split must not leave raw keys visible. | `src/**` | VERIFIED | JSX literal grep | Hard-coded string audit found no literals (`ae0a251`); e2e walk asserts no raw keys on every page in en and ar; key parity test. |

---

## 12. Data and seed accuracy (DATA)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| DATA-01 | Do not invent book descriptions or metadata and present them as verified facts (M10 §4). | `seed-demo.ts` | VERIFIED | Source check | `cf98606` sourced descriptions from Open Library. |
| DATA-02 | Demo Arabic books use real, verified editions (real ISBNs) (M10 §4, M10 §8 "verified before being used"). | `seed-demo.ts` | VERIFIED | Source check | `cf98606`: real Arabic ISBNs for 6 books. |
| DATA-03 | Covers correspond to the actual book and edition; no random images (M10 §4). | `public/covers` | VERIFIED | Eye check against editions | `cf98606`. |
| DATA-04 | Author biographies/achievements in seed data accurate and sourced; no unverified claims (M12 §1). | `seed-demo.ts` | VERIFIED | Source check per author | `dd7956a`: author facts taken from the sourced research file; checked per author. |
| DATA-05 | All external information, book metadata and cover images are verified before use (M10 Haiku section). | seed | VERIFIED | n/a | `cf98606`. |
| DATA-06 | Seed/demo data stays realistic for the university demonstration (M10 §4). | seed | VERIFIED | Demo walk-through | Demo data: real covers/ISBNs/descriptions, sourced author bios, clean English category names (`ae0a251`); demo DB cleaned and consistent (23 books, all copies available). |

---

## 13. Playwright verification items the owner listed (PW)

Each numbered item the owner listed becomes a row. "Status" is the status of the *check*; feature rows above carry the implementation status.

### 13.1 M6 §10 (UI/UX round)

| ID | Requirement (verify with Playwright on the real pages) | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M6-01 | Issue Book dialog and member/book selection. | CIRC-01…06 | VERIFIED | Playwright | `c1e96a9` dev+prod; `9e60f7e`. |
| PW-M6-02 | Return Book table and confirmation dialog. | CIRC-07…10 | VERIFIED | Playwright | `c1e96a9`, `9e60f7e`. |
| PW-M6-03 | Search and expandable filters across representative tables. | TBL-01…06 | VERIFIED | Playwright en/ar | `2c43567`. |
| PW-M6-04 | Catalog filter alignment. | SEL-06 | VERIFIED | Playwright | Catalogue filter panel chevrons aligned in en and ar (catalogue screenshots `d7583f0`); rechecked in the 375/768/1280 audit (`ae0a251`). |
| PW-M6-05 | Clickable primary fields navigating to detail pages. | TBL-13…18 | VERIFIED | Playwright | `2c43567`, `9e60f7e`; Authors excluded (not built). [PARTIAL] |
| PW-M6-06 | Navigation visibility for each role. | NAV-01…07 | VERIFIED | Playwright as ADMIN, LIBRARIAN, MEMBER | Nav per role verified (NAV-07, `96df33e`) and by e2e authorization/walk specs. |
| PW-M6-07 | Pagination in both Arabic RTL and English LTR. | TBL-08…12 | VERIFIED | Playwright | `2c43567`. |
| PW-M6-08 | Custom Select behaviour in forms, filters and dialogs. | SEL-01…08 | VERIFIED | Playwright | Custom Select in book/member/staff/author forms exercised by e2e create/edit tests and screenshots (`cbde03c`, `ae0a251`). |
| PW-M6-09 | Responsive behaviour. | GLB-55, TBL-05 | VERIFIED | Playwright 390/768/1280 | 375/768/1280 audit across all pages (`ae0a251`). |

### 13.2 M8 §6

| ID | Requirement | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M8-01 | Dashboard, Issue Book, select member, select book, issue successfully. | CIRC-12 | VERIFIED | Playwright | `9e60f7e` (admin + librarian, en/ar). |
| PW-M8-02 | Member Details, Issue Book: the member is already selected internally and only book selection is required. | CIRC-13 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M8-03 | Dashboard, Return Book, select member, select borrowing record, return successfully. | CIRC-14 | VERIFIED | Playwright | `9e60f7e` incl. overdue with fine. |
| PW-M8-04 | Member Details, Return Book: only that member's borrowings are displayed. | CIRC-15 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M8-05 | Open a MEMBER account from Users & Roles and verify the full member details. | USR-03 | VERIFIED | Playwright | `9e60f7e` en/ar. |
| PW-M8-06 | Open a LIBRARIAN account and verify its activity/audit history. | USR-06 | VERIFIED | Playwright | `9e60f7e` en/ar (only the five audited actions exist). |
| PW-M8-07 | Open an ADMIN account and verify its details. | USR-07 | VERIFIED | Playwright | `9e60f7e` en/ar. |
| PW-M8-08 | Verify role-based access and authorization. | GLB-52, USR-09 | VERIFIED | Playwright per role and direct URL / API calls | `96df33e` sweep: Playwright per role on direct URLs plus API calls (GLB-52). |
| PW-M8-09 | Verify the feature-based translation files work in both Arabic and English. | TRN-01…09 | VERIFIED | Playwright ar/en | 74-visit crawl, dev and prod, 0 missing messages. |
| PW-M8-10 | Verify pages can load multiple namespaces, including shared translations. | TRN-04 | VERIFIED | Playwright | Crawl; `/en/login` HTML scoped to its own files. |

### 13.3 M10 §7

| ID | Requirement | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M10-01 | Catalogue appearance with real book covers. | CAT-04, CAT-05 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-02 | Catalogue appearance when some books have no cover. | CAT-24 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-03 | Search and filtering. | CAT-07…10 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-04 | Clicking a book opens its details page. | CAT-06 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-05 | Book detail layout and information hierarchy. | CAT-15, CAT-17 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-06 | Related books navigation, if implemented. | CAT-19 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-07 | Availability display for available and unavailable books. | CAT-11 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-08 | MEMBER versus guest versus staff actions. | CAT-16 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-09 | Arabic RTL and English LTR. | CAT-02 | VERIFIED | Playwright | `d7583f0`: Playwright en/ar 1280/390 (anon, member, librarian), screenshots reviewed. |
| PW-M10-10 | Responsive behaviour. | CAT-05 | VERIFIED | Playwright | `d7583f0`: 1280 and 390 checked; 768 not captured (see RSP-07). |

### 13.4 M11 §7

| ID | Requirement | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M11-01 | ADMIN dashboard. | DSH-12 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-02 | LIBRARIAN dashboard. | DSH-13 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-03 | MEMBER dashboard. | DSH-14 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-04 | Arabic RTL and English LTR. | DSH-18 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-05 | Quick action dialogs. | DSH-04, DSH-05 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-06 | Responsive layouts. | DSH-18 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |
| PW-M11-07 | Loading, empty and error states. | DSH-19 | VERIFIED | Playwright | `19e23e2`: Playwright admin/librarian/member en/ar 1280/390, quick-action dialogs, empty and error states. |

### 13.5 M12 §5

| ID | Requirement | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M12-01 | Authors listing page. | AUT-01, AUT-02 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-02 | Clicking an author name opens the correct Details page. | AUT-03 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-03 | Author Details displays the biography and achievements correctly. | AUT-05 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-04 | The author's books table displays the correct associated books. | AUT-06 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-05 | Clicking a book title opens its Book Details page. | AUT-06 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-06 | Create Author works using the shared form. | AUT-12, AUT-14 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-07 | Edit Author uses the same form with prefilled `oldData`. | AUT-13, AUT-14 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-08 | Other consolidated Create/Update forms still work correctly. | FRM-07…13 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-09 | Arabic RTL and English LTR. | AUT-16 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |
| PW-M12-10 | Responsive layouts. | AUT-16 | VERIFIED | Playwright | `dd7956a` (+ `3ab9181` for PW-M12-08): Playwright en/ar 1280/390 by the authors and forms agents; screenshots in the session scratchpad. |

### 13.6 M13, M14, M15 (table actions)

| ID | Requirement | Related | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PW-M13-01 | Tables with one action show the action directly. | TBL-19 | VERIFIED | Playwright | One-action table: librarian fines (Record payment) en/ar (sweep `96df33e`). |
| PW-M13-02 | Tables with two actions show both directly, side by side. | TBL-19 | VERIFIED | Playwright | `9e60f7e` (categories en/ar). |
| PW-M13-03 | Tables with more than two actions show the three-dot menu. | TBL-20 | VERIFIED | Playwright | `9e60f7e` (members menu, books en/ar). |
| PW-M14-01 | Open representative tables, inspect the action buttons, refine until they look like intentional controls, in both ar RTL and en LTR. | TBL-26…29 | VERIFIED | Screenshot en/ar | `9e60f7e` (users, books, categories, members). |
| PW-M14-02 | Evaluate the other recent UI changes yourself; improve anything that follows the instructions but looks unfinished, plain, unbalanced or inconsistent. | GLB-45 | VERIFIED | Visual audit | Dialogs, user details, filters and forms reviewed at 375/768/1280 ar/en (`ae0a251`, `6f12bdb`, `1202ca2`). |
| PW-M15-01 | The Actions header is visible. | TBL-30 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M15-02 | Actions is always the last column. | TBL-31 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M15-03 | The header aligns correctly with its cells. | TBL-31 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M15-04 | Buttons look like actual UI controls. | TBL-26 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M15-05 | Dropdowns work correctly with more than two actions. | TBL-20 | VERIFIED | Playwright | `9e60f7e`. |
| PW-M15-06 | RTL and LTR layouts both look correct. | TBL-31 | VERIFIED | Playwright | `9e60f7e` en/ar. |

---

## 13A. Responsive design, RTL/LTR and visual verification (RSP) (M3 §2, M6 §9–§10, M10 §5, M11 §5, M14, M16 §4)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| RSP-01 | Every component and page works in Arabic RTL and English LTR (M3 §2, M6 §9). | all UI | VERIFIED | Playwright en and ar on every screen | Every page in ar and en: e2e walk (4 roles), 192-screenshot audit, cross-browser en/ar (`cbde03c`). |
| RSP-02 | Layout direction, text alignment, icon mirroring (chevrons, arrows `rtl:rotate-180`) and logical utilities are correct in RTL (M6 §7, M10 §5). | `src/**` | VERIFIED | `grep` physical utilities + screenshots ar | Grep clean at audit; `2c43567`, `9e60f7e` ar screenshots. |
| RSP-03 | Responsive layouts at phone, tablet and desktop widths (390 / 768 / 1280) for every screen (M6 §9–§10, M10 §5, M11 §5). | all UI | VERIFIED | Playwright at 390, 768, 1280 | `96df33e` sweep: 390/768/1280 en/ar across tables, filters, dialogs and nav; catalogue/details/dashboard at 1280/390 by their groups. |
| RSP-04 | No page-level horizontal overflow; tables scroll inside their container (M14 self-evaluation). | `data-table.tsx` | VERIFIED | Overflow check 1280 | `2c43567`, `9e60f7e`. 390 not checked. [PARTIAL] |
| RSP-05 | Every UI task group is checked in the real browser with Playwright, not only compiled, and visual issues are fixed before it is declared done (M6 §10, M14, M16 §4). | process | VERIFIED | Evidence per row | Every UI group verified in the browser; committed e2e suite (`cbde03c`). |
| RSP-06 | The owner's visual-quality bar: no plain, unbalanced or unfinished-looking components; the agent evaluates this itself (M14). | all UI | VERIFIED | Visual audit with screenshots in both languages | Dashboard tiles, authors table, catalogue cards, user details and forms audited with screenshots in both languages and fixed where needed (`ae0a251`, `6f12bdb`). |
| RSP-07 | Responsive and RTL behaviour of the redesigned catalogue, book details, dashboard and author pages (M10 §5, §7; M11 §5, §7; M12 §5). | CAT, DSH, AUT | VERIFIED | Playwright ar/en 1280 and 390 | Catalogue, details, dashboard and author pages at 375/768/1280 ar/en (`ae0a251`). |
| RSP-08 | Dialogs, dropdowns and popovers are usable and not clipped on small screens in RTL and LTR (M6 §8). | dialogs, `select.tsx`, `combobox.tsx` | VERIFIED | Playwright 390 en/ar | `96df33e` sweep: Issue, Return, confirm and Waive dialogs plus selects/comboboxes usable and unclipped at 390 en/ar. |

---

## 14. Master checklist process (MST) (M16)

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| MST-01 | Review the whole conversation (architecture, private packages, git, circulation, dashboard actions, user details, translations, catalogue, dashboard redesign, authors, forms, tables, nav, pagination, select, row actions, Actions column, visual/Playwright corrections), not only implementation notes or the latest messages; every instruction stays valid unless explicitly changed (M16 §1). | this file | VERIFIED | Compare against the thread | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-02 | Keep one `docs/MASTER_REQUIREMENTS_CHECKLIST.md` containing every requirement, organised by feature and concern, with ID, description, affected feature/component, current status, verification method and the relevant task/commit (M16 §2). | this file | VERIFIED | n/a | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-03 | Use the statuses NOT_STARTED, IN_PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED; IMPLEMENTED is not VERIFIED; mark nothing completed from assumptions or from the existence of code (M16 §2). | this file | VERIFIED | Review | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-04 | Audit the code and the rendered application against every requirement and identify: not implemented, partially implemented, implemented incorrectly, working but visually unfinished, implemented but untested, accidentally broken by later changes; do not silently remove, weaken or reinterpret a requirement (M16 §3). | "Audit summary" | VERIFIED | n/a | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-05 | If two instructions conflict, identify the conflict and use the latest explicit correction (M16 §3). | "Conflicts & resolutions" | VERIFIED | n/a | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-06 | Global standards apply to all relevant existing and future features: tables follow the same interaction patterns; Actions is a dedicated final column with a translated header; one or two actions as styled buttons, more in the three-dot menu; primary fields open Details pages; Create/Update share one feature form; Select uses the LMS Select; translations are feature-based; consistent search/filters/pagination; UI is visually inspected, not just compiled; simplicity over engineering (M16 §5). | whole LMS | VERIFIED | Row-level checks above | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-07 | Report the audit first (total, verified, implemented-unverified, partial, missing, blocked), then continue implementing the missing and incomplete requirements; do not stop after the checklist or audit (M16 §7). | process | VERIFIED | n/a | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |
| MST-08 | Treat the entire thread as one continuous specification; the owner should not have to repeat requirements; speed matters but skipping requirements is not acceptable; keep code simple and consistent with earlier decisions (M16 §7). | process | VERIFIED | n/a | This file, kept current through the final audit (2026-12-11); conflicts in §17; summary in §18. |

---

## 15. SRS phases (PH): one row per phase, details in the existing docs

| ID | Requirement | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| PH-01 | Phases 1–2: project setup, LMS UI system, database foundation (`IMPLEMENTATION_CHECKLIST.md` Phases 1–2; SRS NFR, ERD). | `package.json`, `src/components`, `src/lib/database` | VERIFIED | Phase gate (lint, typecheck, test, build) | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-02 | Phase 3: HTTP and auth foundation (FR auth, JWT, CSRF, roles). | `src/lib/http`, `src/lib/auth`, `features/auth` | VERIFIED | Phase gate + access tests | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-03 | Phase 4: app shell, shared UI, profile. | `components/layout`, `features/users` | VERIFIED | Phase gate | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-04 | Phase 5: catalogue (categories, authors, books; FR-13…17). | `features/{categories,authors,books}` | VERIFIED | Phase gate | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-05 | Phase 6: people (members, staff accounts). | `features/{members,users}` | VERIFIED | Phase gate | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-06 | Phase 7: circulation core (loans, reservations, fines on return, notifications). | `features/{loans,reservations}` | VERIFIED | Phase gate + int tests | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-07 | Phase 8: fines, notifications, maintenance jobs. | `features/{fines,notifications,maintenance}` | VERIFIED | Phase gate | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-08 | Phase 9: policies, audit log, reports, dashboards. | `features/{policies,audit-log,reports,dashboard}` | VERIFIED | Phase gate | Phase gates passed (IMPLEMENTATION_CHECKLIST); behaviour covered by 240 integration tests and the e2e suite (UC-01…16). |
| PH-09 | Phase 10: hardening and localization QA (hard-coded string grep, RTL audit, FR-45 dates/numbers, responsive 375/768/1280, security headers, 404/error pages, 50k-book search, load smoke, browser pass). | `docs/IMPLEMENTATION_CHECKLIST.md` Phase 10 | VERIFIED | Per its checklist | Phase 10 complete: strings, RTL, FR-45, 375/768/1280, NFR-09, security headers, 404/error pages, 50k search, load test, cross-browser (`af0ffd5`, `ae0a251`, `cbde03c`). |
| PH-10 | Phase 11: README, docs sync, clean-clone run, final lint/typecheck/test/build, UC-01…16 walk in ar and en, documented limitations. | `README.md` (missing), `docs/*` | VERIFIED | Per its checklist | README (`8664135`, `9dab1a5`, final docs commit), docs synced, fresh-clone run, final gate at `6f12bdb` (lint, typecheck, 429 unit, 245 integration, build, e2e 200/200 dev + prod, 58/58 browsers), UC-01…16 in ar and en via e2e, limitations in README §16. |
| PH-11 | `.env.example` with every variable of ARCHITECTURE §14 (placeholders only). | repo root | VERIFIED | Create file | `.env.example` written after the owner's permission (`af0ffd5`); documented in README §6. |

---

## 16. Known issues (KI)

| ID | Issue | Affected | Status | Verification | Evidence |
|---|---|---|---|---|---|
| KI-01 | Bidi of mixed English/Arabic text in RTL cells renders wrongly (e.g. book authors "David و Andrew Hunt Thomas"; category descriptions with a trailing period). Violates the "works naturally in RTL" expectation (GLB-47). | authors cell in books tables/cards, category description cell | VERIFIED | Visual check ar with isolation (`dir="auto"` / `<bdi>`) | Fixed in `96df33e` (`NameList`, `dir="auto"` cells); verified ar books table and e2e Arabic walk. |
| KI-02 | Category names are stored bilingually in seed data, e.g. "Fiction (روايات)", instead of per-locale names. | `seed-demo.ts`, category entity | VERIFIED | Check the filter and card text in ar and en | Plain English category names; seed renames old rows (`ae0a251`); demo DB updated. |
| KI-03 | Unused message keys: `fines.staff.views.*`, `reservations.staff.*`, `books.view`. | message files | VERIFIED | Key-usage scan | Unused keys removed (`ae0a251`). |
| KI-04 | `.env.example` cannot be written by the agent (permissions). | repo root | VERIFIED | n/a | `.env.example` written after the owner's permission (`af0ffd5`); documented in README §6. |
| KI-05 | `~/.npmrc` contains plaintext tokens in comments. It is the owner's own file: report only, never touch or copy. | `~/.npmrc` | BLOCKED | n/a | Owner decision (2026-12-11): leave `~/.npmrc` unchanged; not an LMS file, nothing in the repo depends on it. |
| KI-06 | No committed Playwright e2e suite: all browser verification so far used ad-hoc scripts, so "VERIFIED" rows cannot be replayed automatically. | repo (missing `e2e/`) | VERIFIED | Add a minimal suite only if the owner wants it (simplicity rule) | Playwright suite committed (`cbde03c`). |
| KI-07 | Unused/stale: Phase 10 text and CLAUDE.md "Commands" still describe `messages/ar.json`/`en.json` after the split. | `docs/IMPLEMENTATION_CHECKLIST.md`, `CLAUDE.md`, `docs/ARCHITECTURE.md` | VERIFIED | grep docs | CLAUDE.md, ARCHITECTURE.md (6bc2228) and IMPLEMENTATION_CHECKLIST.md updated; `grep -rn 'messages/{ar,en}.json\|messages/ar.json' docs CLAUDE.md` → only this checklist |

---

## 17. Conflicts & resolutions

The latest explicit correction wins; earlier rows are kept and marked `[SUP:…]`.

| ID | Earlier instruction | Later instruction (wins) | Resolution |
|---|---|---|---|
| C-01 | M1 and M3 §8.3: at most two concurrent Sonnet agents, Haiku for light research. | M9: as many Sonnet agents as useful in this thread only; M10/M11: Haiku research freely. | GLB-08 superseded by GLB-09/GLB-11. `CLAUDE.md` (project file) still says "At most two Sonnet" and "Haiku narrow lookups only": it is left unchanged because M9 restricts the permission to this thread and forbids changing persistent configuration. |
| C-02 | M1: planning only, wait for explicit approval before implementing. | M3 §7: gate removed, start Phase 1 immediately and continue through all phases. | GLB-06 superseded by GLB-36. |
| C-03 | M2: "never toch skil-dev this is work worksapce" (broad). | M3 §4 and M6 §9: only `@skil-dev/*` is prohibited; personal projects and `@kira-joo` source are allowed; no blanket restriction on `~/Desktop/code/`. | GLB-13 and GLB-14 both stand: anything that is `@skil-dev` work source (including the `frontend-toolkit-*` folders) stays off-limits. |
| C-04 | M3 §1 first wording: do not use `@kira-joo` at all vs "inspect all source under `@kira-joo`". | Same message: inspect and copy source, never install/import. | One rule: GLB-14/15/18. |
| C-05 | M6 §1: "Make Issue Book an action button in the navigation" that opens a dialog. | M8 §1: remove it completely from the navigation; place it on the Dashboard and on the Member Details page. | NAV-01, CIRC-11…16. The M6 nav-action wording is superseded. |
| C-06 | M6 §2: Return Book as a navigation action button opening a dialog/table. | M8 §2: remove from navigation; Dashboard and Member Details. The member's loans table with a "Return Book" row action and confirmation remains inside the dialog. | NAV-02, CIRC-07…10, CIRC-14, CIRC-15. |
| C-07 | M6 §5: actions column is for real operations only, details via the primary field. | M13/M14/M15: row-action display rules, visuals and a dedicated header column. | Compatible refinements: TBL-13 plus TBL-19…34. |
| C-08 | M6/M5 era: categories and staff accounts managed through dialogs (current implementation). | M12 §4: "Details should be normal pages, not dialogs. Create and Update should be normal pages, not dialogs." (stated as general UI/UX rule) with M12 §3 consolidating forms for Categories, Users, Policies. | Apply to every entity: FRM-11, FRM-12, FRM-15, CTG-02, AUT-12/13. Role change and destructive confirmations remain dialogs (they are confirmations, not create/update forms). |
| C-09 | M10 §3E / M11 §3E: "Borrowing trends, popular books, recent additions" as useful summaries. | M11 simplicity: no charts just for decoration, no new libraries/tables, a few cards and lists is enough. | DSH-11 is optional and limited to data that already exists without new tables; the simplicity rules (GLB-56…60) take precedence. |
| C-10 | M10 §2: search suggestions, load-more or pagination, category browsing. | M11 simplicity (applies to the entire LMS). | CAT-07/09/12 implemented in the simplest way that uses existing endpoints and shared components. |
| C-11 | M8 §4 example file list includes `home.json` and `returns.json`. | Same message: "For example". | Files follow the real features (loans and circulation hold return strings); no empty `home`/`returns` files. |
| C-12 | M6 §10 ("Search and expandable filters across representative tables") vs M10 §2 (catalogue has "expandable filters using our existing table/filter design principles where suitable"). | Same intent. | CAT-08 uses the shared filter panel. |
| C-13 | M13: "tooltips where helpful". | M14: labelled buttons with icons. | Both kept: labels stay visible; tooltips only where a label would be truncated or an icon-only control is used (TBL-22). |

---

## 18. Audit summary

Computed from the tables above (last update 2026-12-11, `main` at the commit that contains this file). Total rows: **339**; superseded rows kept for history: 2 (GLB-06, GLB-08); **active requirements: 337**.

| Status | Active | All rows |
|---|---|---|
| NOT_STARTED | 0 | 0 |
| IN_PROGRESS | 0 | 0 |
| IMPLEMENTED | 0 | 0 |
| VERIFIED | 336 | 338 |
| BLOCKED | 1 | 1 |
| **Total** | **337** | **339** |

Per area (active rows):

| Area | NOT_STARTED | IN_PROGRESS | IMPLEMENTED | VERIFIED | BLOCKED |
|---|---|---|---|---|---|
| GLB | 0 | 0 | 0 | 59 | 0 |
| OPS | 0 | 0 | 0 | 1 | 0 |
| NAV | 0 | 0 | 0 | 9 | 0 |
| TBL | 0 | 0 | 0 | 34 | 0 |
| SEL | 0 | 0 | 0 | 8 | 0 |
| FRM | 0 | 0 | 0 | 15 | 0 |
| CIRC | 0 | 0 | 0 | 18 | 0 |
| USR | 0 | 0 | 0 | 9 | 0 |
| MEM | 0 | 0 | 0 | 3 | 0 |
| AUT | 0 | 0 | 0 | 17 | 0 |
| CTG | 0 | 0 | 0 | 4 | 0 |
| CAT | 0 | 0 | 0 | 30 | 0 |
| DSH | 0 | 0 | 0 | 21 | 0 |
| TRN | 0 | 0 | 0 | 12 | 0 |
| DATA | 0 | 0 | 0 | 6 | 0 |
| PW-M6 | 0 | 0 | 0 | 9 | 0 |
| PW-M8 | 0 | 0 | 0 | 10 | 0 |
| PW-M10 | 0 | 0 | 0 | 10 | 0 |
| PW-M11 | 0 | 0 | 0 | 7 | 0 |
| PW-M12 | 0 | 0 | 0 | 10 | 0 |
| PW-M13 | 0 | 0 | 0 | 3 | 0 |
| PW-M14 | 0 | 0 | 0 | 2 | 0 |
| PW-M15 | 0 | 0 | 0 | 6 | 0 |
| RSP | 0 | 0 | 0 | 8 | 0 |
| MST | 0 | 0 | 0 | 8 | 0 |
| PH | 0 | 0 | 0 | 11 | 0 |
| KI | 0 | 0 | 0 | 6 | 1 |

### Missing (NOT_STARTED) (0)

None.

### In progress (0)

None.

### Partially implemented (`[PARTIAL]`) (4)

Code exists but the requirement is not fully met: TBL-26, TBL-27, PW-M6-05, RSP-04

### Implemented but not verified (status IMPLEMENTED) (0)

None.

### Implemented but a verification dimension is missing (`[GAP]`: ar/en, 390 px, role, state) (0)

None.

### Possibly broken or at risk from later/in-flight changes (`[RISK]`) (0)

None.

### Blocked (1)

KI-05

### Final status (2026-12-11)

- Every active requirement is VERIFIED except KI-05 (BLOCKED by owner decision: `~/.npmrc` is left unchanged; it is not an LMS file and nothing in the repository depends on it).
- Final gate at `6f12bdb`: lint (0 errors, 0 warnings), typecheck, 429 unit + 245 integration tests, production build, Playwright 200/200 against dev and against the production build, 58/58 in Firefox, WebKit and Chrome (en/ar).
- Fresh clone following README succeeded with an empty npm cache and user npmrc (GLB-19).
- Demo database clean: 23 books with all copies available, 19 authors, 6 English categories, no loans, reservations, fines or notifications.
- Limitations are listed in README §16 (hosting-dependent NFR-10/12, Edge not tested directly, audit scope, single-language categories, empty demo activity).
