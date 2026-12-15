# Library Management System (LMS)
## Project Brief & Instructions for Claude Opus

> **Purpose:** Put this file in the empty root folder of the LMS project, alongside the SRS. Ask Claude Opus to read both, inspect the existing projects/packages available in the workspace, and prepare the project-specific Markdown planning documents. Review those documents before approving implementation.
>
> **Current stage:** Planning and inspection only. Do not write application code until the user explicitly approves the planning documents.

---

## 1. Project goal and guiding principles

Build a Library Management System as a clean, maintainable, full-stack web application that can be demonstrated at university and handed over to another developer/team.

The priorities are:

1. **Organization first:** every feature has a clear home, every file has a clear responsibility, and related files stay together.
2. **Simple, not sloppy:** choose the simplest design that fully satisfies the SRS. Avoid overengineering and speculative abstractions.
3. **Reuse before rebuilding:** inspect the user's existing projects and internal packages before creating UI or form components.
4. **Standalone project:** do not turn the LMS into part of the user's monorepo or import unrelated internal business packages. Reuse suitable existing UI packages/components where they work.
5. **SRS-led implementation:** the SRS defines what the system must do. This brief defines the agreed technical direction and engineering preferences.
6. **Review before implementation:** create the planning Markdown files first, present them to the user, and wait for explicit approval.

The result should be easy for a new developer to understand, run, maintain, and extend.

## 2. Source material and scope

- Read the **complete Library Management System SRS** supplied with the project. It is a 22-page document; do not rely on a short summary or selected pages only.
- Extract its functional and non-functional requirements, actors, user roles, workflows, constraints, terminology, external interfaces, and required diagrams.
- Verify the exact SRS scope for the catalogue/books, authors, categories, members, loans/returns, reservations, fines, notifications, reports, authentication, and Arabic/English localization.
- The SRS may contain legacy implementation references (for example, .NET/ASP.NET Core, SQL Server, EF Core, or ASP.NET Identity). Do not silently carry those choices into the implementation: map the implementation to the agreed stack in this brief while preserving the SRS's business requirements.
- If an SRS requirement conflicts with this brief, or a business rule is unclear, record the exact issue and a proposed resolution in `DECISIONS_AND_QUESTIONS.md`. Do not silently invent or change requirements.

## 3. Agreed technology stack

| Area | Agreed direction |
|---|---|
| Application | One full-stack Next.js application |
| Frontend | React / Next.js |
| Backend | Next.js Route Handlers (REST API) inside the same Next.js project |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | TypeORM |
| UI styling/components | Tailwind CSS + shadcn/ui, plus compatible existing UI packages/components |
| Forms | React Hook Form + Zod |
| Authentication | JWT-based authentication with a simple, appropriately secure implementation |
| Password hashing | `bcrypt` or another established password-hashing library |
| Roles | Exactly three fixed roles: `ADMIN`, `LIBRARIAN`, `MEMBER` |
| API style | REST |
| Application structure | Feature-based modular architecture |
| Languages | Arabic and English, including RTL/LTR support |
| Initial environment | Local development and university demonstration; avoid blocking a future deployment option |

Do not introduce NestJS, a separate backend repository/service, MongoDB, or microservices. The backend is part of the same Next.js application.

## 4. Frontend/backend separation inside Next.js

“Frontend” and “Backend” are separated by responsibility and import boundaries, **not** by creating two applications.

Typical request flow for creating a book:

```text
Books page / form
  -> Books feature client API helper
  -> Next.js API Route Handler
  -> Books feature server service
  -> Book TypeORM Entity / Repository
  -> Central database connection
  -> PostgreSQL
```

Responsibilities:

- **UI / Client Components:** render screens, collect user input, show feedback, and call the feature's client API helper.
- **Feature client API helper:** owns HTTP calls for that feature; do not scatter raw `fetch` calls throughout screens.
- **Next.js Route Handler:** handles HTTP concerns: parse request, validate untrusted input, authenticate/authorize, call the service, and return a consistent response. Keep it thin.
- **Feature service:** owns business rules, database operations, and feature-specific queries.
- **Entity:** defines the feature's TypeORM model and database mapping.
- **Central database manager:** owns the single shared TypeORM DataSource lifecycle.

Never import server-only modules (entities, database access, services, secrets) into Client Components. Make the boundary explicit and use `server-only` protection where appropriate. Share only client-safe types and schemas as suitable.

## 5. Feature-based folder organization

Use **Approach B: separate Client and Server inside each Feature**. Keep feature-specific code together instead of scattering it across global `services/`, `models/`, or `validations/` directories.

Illustrative starting point (adapt it to the actual SRS and project needs):

```text
src/
  app/
    (public)/
    (dashboard)/
    api/
    layout.tsx
    page.tsx

  features/
    auth/
      components/
      hooks/
      client/
      server/
      auth.types.ts

    books/
      components/
      hooks/
      client/
        book.api.ts
      server/
        book.entity.ts
        book.service.ts
        book.validation.ts
      book.types.ts
      index.ts

    members/
    loans/
    reservations/
    fines/
    categories/
    authors/
    notifications/

  components/
    ui/
    forms/
    shared/
    layout/

  lib/
    database/
      database.ts
    auth/
    utils/

  constants/
  enums/
  types/
  hooks/
```

Rules:

- This is a **guide**, not a requirement to create empty folders. Create only folders/files with a real purpose.
- Each feature owns its related components, hooks, client API helper, server service, entity, validation, and types where applicable.
- `client/` contains client-safe API helpers; `server/` contains server-only code.
- Shared/global folders are only for code genuinely reused across multiple features.
- Keep files small and responsibility-focused. Avoid giant files and ambiguous names.
- Avoid unnecessary barrel exports that accidentally expose server-only modules to client code.
- Do not scatter one feature's code across global folders just to enforce a generic layered architecture.

## 6. Inspect and reuse the user's existing packages/projects

Before creating UI components or form abstractions, inspect the projects and internal packages that are actually accessible in the current workspace.

The purpose of inspection is to understand the user's preferred organization and discover working components/patterns. **Do not blindly copy the architecture** of existing projects and do not import their entire monorepo/shared-business infrastructure.

Inspect in particular:

- Package manifests, versions, peer dependencies, exports, and compatibility with this LMS setup.
- Existing `Input`, `Select`, `Textarea`, `Checkbox`, `Radio`, `DatePicker`, `Button`, `Dialog`, `Table`/`DataTable`, `FormField`, and other UI components.
- Existing form field wrappers and their integration with React Hook Form.
- Any existing **Custom Form / complete reusable form component**: its API, field configuration, validation integration, layout, error handling, submit/loading states, and extension points.
- Existing naming conventions, feature organization, API helper patterns, and useful UI conventions.

Required behavior:

1. If a suitable component/package already exists and works, use it as-is where practical. It is explicitly okay to consume the user's existing packages for these components.
2. Do not recreate `Input`, `Select`, or other controls merely because the LMS is a new project.
3. If a component is missing, create it once in the LMS project and reuse it.
4. If a suitable Custom Form already exists, reuse it or adapt it with the smallest necessary integration.
5. If no suitable Custom Form exists, create a reusable project-level Custom Form based on the inspected conventions. Do not create a new form framework without need.
6. Keep the LMS standalone: selected UI package reuse does not authorize adopting the user's entire monorepo architecture, shared business logic, or unrelated packages.
7. Before recommending a package, check whether it is accessible, compatible, and actually usable. Report any required adapter or dependency clearly.
8. Never claim to have inspected a repository/package that is not accessible. List the missing path/access and ask the user to provide it if it materially blocks the decision.

## 7. Forms: React Hook Form + Zod + reusable Custom Form

Use both libraries because they solve different problems:

- **React Hook Form:** form state, field registration, field updates, submission, touched/dirty state, and interaction lifecycle.
- **Zod:** schema-based validation rules and typed parsing.
- **`@hookform/resolvers`:** connect Zod schemas to React Hook Form through `zodResolver`.

Requirements:

- Use React Hook Form + Zod consistently for forms.
- Do not treat React Hook Form alone as the shared validation-schema definition. Its built-in validation rules can handle simple cases, but Zod is the agreed schema validation layer.
- Keep feature-specific schemas with that feature's server-side validation code (or another clearly documented location that maintains feature ownership).
- Validate untrusted input on the server even when the client form already validates it.
- Reuse the same schema or shared schema building blocks on client/server where safe and appropriate; do not duplicate rules unnecessarily.
- Integrate existing/custom field components with React Hook Form. Do not repeatedly write raw `<input>`, `<select>`, and `<textarea>` markup in every page.
- Provide consistent labels, required indicators, validation messages, disabled/loading states, and submit behavior.

### Reusable Custom Form

The project should reuse the existing complete Custom Form from the user's packages if it is suitable. Otherwise, Claude should create a reusable Custom Form once, following the existing package's conventions where possible.

The Custom Form should:

- Integrate React Hook Form + Zod.
- Compose the reusable field components (text, select, textarea, checkbox, date, etc.) rather than duplicating low-level markup.
- Support typed default values and submission handling.
- Display field-level validation errors consistently.
- Support loading/disabled/submitting states and clear submit behavior.
- Be extensible for feature-specific/custom fields when needed.
- Avoid becoming an overengineered generic form-builder. Use it where it improves consistency; a small custom form is acceptable when it is clearer.

The sample below is illustrative only; Claude should inspect existing Custom Form APIs before deciding the actual interface:

```tsx
<CustomForm
  schema={bookSchema}
  defaultValues={defaultValues}
  onSubmit={handleCreateBook}
  fields={[
    { name: "title", label: "Book Title", type: "text" },
    { name: "authorId", label: "Author", type: "select" },
    { name: "categoryId", label: "Category", type: "select" },
  ]}
/>
```

## 8. PostgreSQL, TypeORM, and reusable database/CRUD classes

The agreed database approach is:

1. **Each Feature owns its Entity.** For example, `Book` belongs inside `features/books/server/`.
2. **One centralized database connection.** Do not initialize a new TypeORM DataSource or database module per feature.
3. **Reusable database access.** Feature services obtain repositories from the central connection manager.
4. **Reusable CRUD base class where useful.** The user wants a reusable class for common operations (create, read/find, update, delete, etc.) rather than repeating the same boilerplate in every service.
5. **Feature-specific custom methods remain in feature services.** For example, `BookService` owns book-specific search, availability, or other SRS-driven rules.

Implementation guidance:

- Build a central TypeORM DataSource/connection manager that safely reuses the initialized connection, including Next.js development hot reload. Avoid multiple connections caused by repeated module evaluation.
- Expose clear repository access and transaction support.
- Consider a generic, type-safe `BaseService<T, ...>` for genuinely common CRUD operations. It should receive/use a TypeORM Repository and should not obscure TypeORM behavior.
- Keep ID typing and partial update typing explicit. Do not use unsafe `any` casts to force a generic abstraction to compile.
- Do not force every service to extend `BaseService` if direct repository usage is simpler.
- Do not create a giant generic repository framework. The goal is to remove repeated boilerplate, not wrap TypeORM for its own sake.
- Use transactions when multiple database operations must succeed or fail together.
- Choose and document the migration/schema workflow appropriate for local development and the university demo. Do not rely on destructive schema synchronization for production-like data.

## 9. Authentication and fixed roles

- Implement exactly these roles: `ADMIN`, `LIBRARIAN`, and `MEMBER`.
- Do **not** build dynamic RBAC, a permission-management UI, permissions tables, endpoint-to-permission mapping, or configurable role creation.
- Enforce authentication and role checks server-side for every protected API operation. Hiding a button or page is not authorization.
- Keep token parsing and authorization helpers centralized and small.
- Use a maintained JWT library and established password hashing.
- Choose token storage deliberately. Prefer a properly configured HttpOnly cookie when it fits the application flow. If using Bearer tokens, document where they are stored and the XSS trade-offs. Keep the implementation proportionate to this university project without ignoring basic security.
- Never hardcode secrets. Provide `.env.example` with variable names and safe placeholders only.

## 10. Arabic/English and RTL/LTR

- Support Arabic and English throughout the user-facing application.
- Support RTL for Arabic and LTR for English across page layouts, navigation, forms, validation messages, tables, dialogs, and shared components.
- Avoid hardcoded user-facing strings in UI components; choose one consistent translation approach.
- Ensure direction-sensitive spacing/alignment is handled correctly.
- Do not introduce a large localization framework or theme architecture unless the SRS and actual needs justify it.

## 11. Scope boundaries – avoid overengineering

Do not introduce:

- Microservices or a separate NestJS backend.
- A second frontend/backend application or unnecessary deployment split.
- The user's full monorepo structure or unrelated shared business packages.
- Dynamic roles/permissions or a generic RBAC engine.
- A custom form framework when an existing suitable Custom Form can be reused.
- Duplicate UI primitives that already exist and work in the user's packages.
- A generic abstraction for every hypothetical future use case.
- Global dumping-ground folders that scatter each feature's code.
- Features or business rules not supported by the SRS or explicitly approved by the user.

Prefer readable code, explicit responsibilities, and minimal dependencies.

## 12. Claude model and agent policy

- **Claude Opus is the main orchestrator and final decision-maker.** Opus owns requirements analysis, architecture, planning, integration, review, and final quality.
- Use at most **two Claude Sonnet subagents concurrently**. Both must be Sonnet. They may implement bounded tasks only after Opus defines the architecture, contracts, and boundaries.
- Use Claude Haiku for lightweight documentation research or narrowly scoped research tasks when useful.
- Opus must review all delegated work, resolve conflicts, integrate changes, and verify the result. Do not let subagents independently invent competing architectures.
- Codex may be available locally, but it is optional; do not assume it must be used.
- Avoid uncontrolled parallelism and overlapping file ownership.

## 13. Required Markdown planning documents

After the inspection and SRS analysis, create the following project-specific Markdown documents in the project root or a clearly organized `docs/` directory. Keep them consistent and avoid copying the same long explanation into every file.

| File | Required content |
|---|---|
| `CLAUDE.md` | Main instructions for future Claude sessions: project context, agreed stack, architecture rules, organization, coding conventions, reuse rules, agent policy, commands, and links to the other docs. |
| `PROJECT_PLAN.md` | Phased implementation plan, task breakdown, dependencies, deliverables, and completion criteria. |
| `ARCHITECTURE.md` | Single Next.js app boundaries, client/server flow, feature structure, API responsibilities, TypeORM connection, services, auth, localization, and package reuse. |
| `DATABASE_DESIGN.md` | Entities, fields, relationships, constraints, indexes, and mapping to SRS requirements. Highlight unresolved ERD/business-rule questions. |
| `API_DESIGN.md` | REST endpoints grouped by feature, methods, request/response contracts, validation, authentication, and role requirements. |
| `IMPLEMENTATION_CHECKLIST.md` | Ordered practical checklist for implementation, tests, and verification. |
| `DECISIONS_AND_QUESTIONS.md` | Confirmed decisions, assumptions, SRS conflicts/ambiguities, package inspection findings that need a decision, and only questions that genuinely require user input. |

Do not invent entity fields, endpoint contracts, or business rules when the SRS does not support them. Mark proposed decisions as proposals, not confirmed requirements.

## 14. Planning workflow – stop before coding

Perform these steps in order:

1. Read this brief completely.
2. Locate and read the complete SRS.
3. Inspect the existing projects/internal packages accessible in the workspace. Specifically inspect reusable inputs, selects, form fields, Custom Form, and shared UI components.
4. Report what was actually inspected. Distinguish direct reuse, reuse with an adapter, and components that need to be created locally.
5. Extract the SRS requirements and identify the modules, workflows, actors, entities, and constraints. Preserve the SRS terminology.
6. Map legacy SRS technology references to the agreed stack without changing the functional scope.
7. Design the simplest architecture that satisfies the SRS and this brief.
8. Create all required Markdown documents.
9. Cross-check the documents for consistency: same roles, entities, module names, endpoint contracts, terminology, and implementation phases.
10. Present a concise review summary: proposed architecture, folder structure, package reuse findings, key decisions, assumptions, and genuine open questions. Identify every created Markdown file.
11. **STOP. Do not write application source code, create migrations, install dependencies, or begin implementation until the user explicitly approves the planning documents.**

If the SRS or existing projects are inaccessible, do not guess. Explain exactly what is missing and ask for the required file/path. Continue with the parts that can be completed without inventing information.

## 15. After the user approves the Markdown documents

Only after explicit approval:

1. Follow the approved `PROJECT_PLAN.md` and `IMPLEMENTATION_CHECKLIST.md`.
2. Set up the Next.js application, TypeScript, Tailwind/shadcn, environment configuration, linting, and formatting.
3. Implement the central TypeORM connection and database/migration workflow.
4. Implement authentication and the three fixed roles.
5. Implement features in the dependency order defined by the approved plan and SRS.
6. Reuse existing UI/form packages where approved and compatible. Build missing reusable components/Custom Form once.
7. Keep feature-specific code inside its feature and preserve client/server boundaries.
8. Add server-side validation and authorization at API boundaries; use consistent error/response handling.
9. Test important business rules and API behavior. Run lint, typecheck, relevant tests, and production build.
10. Fix underlying errors rather than suppressing them. Do not add `any`, disable lint rules, or bypass type checks merely to get a green build.
11. Keep README, `.env.example`, and project documentation aligned with the actual implementation.
12. Ask the user only when a genuine blocker requires input (missing access, required secret, unresolved business rule, or a decision that cannot safely be inferred). For ordinary implementation choices, choose a sensible minimal option and document it.

Do not stop after writing plans or after setting up the project. Once approval is given, continue through the planned implementation phases until the agreed scope is complete, tested, and documented, unless a genuine blocker requires the user's input.

## 16. Definition of done

The project is considered complete when:

- The approved SRS scope is implemented.
- The feature-based structure is consistent and easy to navigate.
- Each feature's related code is colocated and has clear responsibilities.
- Client/server boundaries are respected.
- The central TypeORM connection is safely reused and entities are owned by their features.
- Common CRUD is reused sensibly without hiding feature-specific business logic.
- Forms consistently use React Hook Form + Zod and reusable fields/Custom Form.
- Suitable existing UI packages/components have been reused rather than duplicated.
- Arabic/English and RTL/LTR work across the main flows.
- Authentication and fixed-role authorization are enforced server-side.
- Lint, typecheck, relevant tests, and production build pass, or remaining limitations are explicitly documented.
- A new developer can understand how to configure, run, test, and extend the application from the documentation.

## 17. Initial prompt to send Claude Opus

Copy and send the following after placing this file and the SRS in the project root:

> Read `Library_Management_System_Project_Brief_for_Claude.md` completely and follow it as the agreed project direction. Read the complete Library Management System SRS. Inspect the existing projects and internal packages that are actually accessible in this workspace; do not assume access to repositories or folders that are not present.
>
> First, report what you inspected and specifically identify reusable UI components, form fields, and any complete Custom Form you found. Explain what can be reused directly, what needs an adapter, and what is missing. Do not recreate components that already work.
>
> Then analyze the SRS and prepare all seven Markdown planning documents listed in this brief. Make them specific to the actual SRS, consistent with each other, and aligned with our agreed stack and organization. Record uncertainties instead of inventing requirements.
>
> **Do not implement or modify application source code yet. Do not install dependencies or create migrations.** Present the Markdown files and a concise review summary, list only genuine questions that require my decision, and wait for my explicit approval before starting implementation.

---

## Final reminder

**The SRS is the source of truth for system behavior. This brief is the source of truth for the agreed technical direction, organization, reuse expectations, and workflow.** If they appear to conflict, document the conflict and propose a clear mapping for review rather than silently changing either one.
