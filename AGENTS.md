# AGENTS.md — Kalea Senior

## Quickstart

```bash
# 1. Start all services (Docker Compose)
docker compose up -d --build

# 2. Wait for API health
curl -i http://localhost:8000/api/health
# Expected: HTTP 200, {"status":"ok"}

# 3. Run migrations and seed the base data (roles + admin + residents)
docker compose exec api php artisan migrate
docker compose exec api php artisan db:seed
# Or, for a clean local database: migrate:fresh --seed
# Optional: demo records (prescriptions, schedules, health records, notes,
# nutrition & hydration logs)
docker compose exec api php artisan db:seed --class=DashboardDataSeeder

# `queue` and `scheduler` services start with the stack: the worker persists
# audit events and the scheduler generates today's medication schedules on boot.

# 4. Frontend (separate from Docker Compose — runs on host)
cd web
cp .env.example .env
npm install
npm run dev
# Expected: http://localhost:5173, public landing page at "/"
```

The local database defaults to MariaDB 10.11. Set `MARIADB_VERSION` to
select another image version. Keep `DB_CONNECTION=mysql`, `DB_HOST=mysql`,
and `DB_PORT=3306` for the API inside Compose. The default Pest suite uses
in-memory SQLite.

## Commands

### Backend (`api/`)

| Action | Command |
|---|---|
| Run PHP tests (Pest) | `docker compose exec api php artisan test` |
| Run PHP tests in parallel (faster) | `docker compose exec api php artisan test --parallel --processes=4` |
| Run a single Pest test | `docker compose exec api php artisan test --filter=Name` |
| Generate Laravel key | `docker compose exec api php artisan key:generate --show` |
| Create migration | `docker compose exec api php artisan make:migration` |
| Seed database | `docker compose exec api php artisan db:seed` |
| Generate today's medication schedule (manual) | `docker compose exec api php artisan medications:generate-schedule` |
| Lint (Pint, PSR-12) | `docker compose exec api ./vendor/bin/pint --test` |

### Frontend (`web/`)

| Action | Command |
|---|---|
| Dev server | `npm run dev` (from `web/`) |
| Unit tests (Vitest) | `npm run test` |
| Lint | `npm run lint` |
| E2E tests (Playwright, `web/e2e/`) | `npm run test:e2e` (needs the Docker stack + `migrate:fresh --seed --seeder=BrowserTestSeeder` on a disposable local database) |
| Production build | `npm run build` |

## Monorepo boundaries

- `api/` — Laravel **13** API backend (PHP 8.3, MariaDB, Redis, Sanctum, Spatie
  Permissions). **Correction: this project runs Laravel 13, not 12 —
  double-check any scaffolding/syntax choices against Laravel 13 docs,
  since some conventions (task scheduling registration, service provider
  boilerplate) may differ from earlier versions referenced in older task
  files.**
- `web/` — Vue 3 + Vite + TypeScript + Pinia + Vue Router SPA, **already
  scaffolded and in active development** (this is no longer a "planned"
  directory — see Frontend routing below before touching `web/src/router`)
- Styling: **Tailwind CSS v4** (via `@tailwindcss/vite`, no
  `tailwind.config.js`), adopted to match the approved Google Stitch
  designs. Design tokens (colors, typography, spacing, border-radius) are
  defined in the `@theme` block of `web/src/style.css` — never invent new
  values ad hoc.
- Task files: `docs/tasks/TASK-XXX-*.md` (finished ones move to
  `docs/tasks/completed/`; index in `docs/tasks/README.md`) — each is a
  self-contained AI agent prompt with context, scope, acceptance criteria,
  and explicit "do not do" boundaries.
- Module docs: `docs/modules/` (e.g. `senior-nutri.md`, `reports.md`).
- **Users and employees:** read `docs/modules/usuarios-e-funcionarios.md`
  before touching user or employee code (services, policies, requests,
  resources, `web/src/modules/users`, `web/src/modules/funcionarios`). It is
  the source of truth for how a user (login) and an employee (HR record) link,
  which roles each screen offers and who may manage them, and it marks which
  rules are already in the code and which are still planned (with the task).

## Frontend routing (read before touching `web/src/router`)

The router has two route classes — **do not blur this boundary**:

- **Public routes** (no auth required): `/` (`name: "landing"` — the
  institutional homepage, no sidebar, own top nav) and `/login`
  (`name: "login"`), `/esqueci-senha`, `/redefinir-senha`, `/criar-senha`
  (`name: "accept-invitation"`, e-mail invitation, TASK-781c),
  `/documentacao`, `/termos` and `/privacidade`
- **Authenticated routes** (rendered inside the app shell — `AppSidebar`,
  `AppTopbar`, `AppBottomNav`, composed in `App.vue`): `/dashboard`
  (`name: "dashboard"` — this used to be `/`, it was renamed; if you see any
  code or task file still referencing route name `"home"` for the
  dashboard, that's stale, it should say `"dashboard"`), plus
  `/dashboard/history`, `/residentes*`, `/medicamentos*`, `/reports*`,
  `/nutrition/*` (SeniorNutri: `dashboard`, `clinical`, `kitchen`,
  `caregiver`), `/funcionarios*`, `/instituicoes*`, `/usuarios*`

**Role names in `meta.roles` must match the backend enum exactly** —
the API returns English values: `admin`, `nurse`, `caregiver`, `familiar`,
`nutritionist`, `kitchen`, `head_nurse`, `doctor` (from `UserRole` enum). A
`head_nurse` also holds `nurse`, with `head_nurse` first in `roles`. Route `roles` should
mirror the backend Policy of the screen's endpoints (e.g. `kitchen` reaches
`/nutrition/kitchen` but not `/nutrition/dashboard`). Do **not** use
Portuguese labels (`enfermeiro`, `cuidador`) in route meta — they will
never match. Example:
```ts
meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] }
```

Menus (`AppSidebar`, `AppBottomNav`, `MobileSecondaryMenu`) show an item only
when the user can open its target route (`useRouteAccess().canAccess(name)`
from `web/src/router/access.ts`, the same rule as the guard). Never add a role
list to a nav item: change the route's `meta.roles` instead (TASK-735). Menu
tests build their router with `createAppTestRouter()` (`web/src/test/appRouter.ts`)
so they see the real route roles.

`router.beforeEach` logic:
- Authenticated user hitting a public-only route (`login`, or any route
  without `meta.requiresAuth`) → redirected to `/dashboard`, not `/`
- Exception: `/redefinir-senha`, `/criar-senha` (e-mail invitation: the token comes after `#`, the page removes it from the address bar with `history.replaceState`, sends it only in the `POST` body and sets `Referrer-Policy: no-referrer`; a redirect would lose the token), `/documentacao` (public user guide, also shown in `/ajuda`) `/termos` (Terms of Use) and `/privacidade` (Privacy Policy, both in `modules/legal`) use `meta.allowAuthenticated` to open with an active session and render without the app shell.
- `/primeiro-acesso` requires a session and uses `meta.hideShell` to render outside the app shell. The guard redirects users with a pending password change to this route before allowing access to other authenticated routes.
- Unauthenticated user hitting an authenticated route → redirected to
  `/login?redirect=<path>`
- Admin-only routes (`/instituicoes*`, `/usuarios*`) use
  `meta: { requiresAuth: true, roles: ["admin"] }` — **do not use
  `meta.requiresAdmin`**, that key was a bug (the guard never read it,
  leaving those routes unprotected) and has been fully removed from the
  codebase. If you see `requiresAdmin` anywhere, it's a regression.

## Testing quirks

- All PHP tests use **Pest** (not PHPUnit directly)
- Tests must run inside the API container via `docker compose exec api php artisan test`
- `Feature` and `Unit` tests use `RefreshDatabase`: the database is migrated once
  per process and each test is rolled back. A test that needs a real outermost
  transaction (e.g. one lost at commit) goes in `tests/RealTransactions`, which
  migrates on every test. A test that opens a transaction by hand must close it
  in a `finally`, or its failure breaks the next tests.
- Tasks touching `HealthRecord`, `Allergy`, `NursingNote`, or `Medication*`
  **must** include Policy tests and audit event verification (`RecordAccessed`/
  `RecordModified`, dispatched via `Event::fake()` + `assertDispatched`) —
  this is an acceptance criterion, not optional. The listener that
  persists these into `audit_logs` already exists (TASK-107) — new modules
  only need to dispatch the existing events, never create new event classes
  for auditing.
- `MedicationSchedule` status transitions are one-directional for terminal
  states (`administered`/`cancelled` cannot be reverted to `pending` via
  the update endpoint) — tests for any new medication-related feature
  should respect this, not work around it.
- No global `.env` — each agent session should start with
  `docker compose up -d --build` to get fresh services
- Cross-facility isolation is a first-class test requirement on every
  model with `facility_id` (directly or via a related model, e.g.
  `Prescription` through `Resident`) — every list/read/write endpoint needs
  a test proving a user from Facility A cannot access Facility B's data

## Architecture reminders (from ARCHITECTURE.md)

- Controllers/Api: thin — orchestrate Request → Service → Resource only
- Http/Requests: FormRequest per endpoint for validation
- Policies: one per sensitive model, extending `BasePolicy` — never check
  roles manually in controllers
- Resources: format JSON responses — never leak internal model fields
  (especially `password` on `User`)
- `facility_id` on write endpoints is **always** derived from the
  authenticated user's facility, never accepted from client payload —
  this applies to every model scoped by facility (`Resident`, `Medication`,
  `Prescription`, etc.)
  - **Exception:** `admin` is the system root and may send `facility_id` when
    listing, creating or updating users and employees (TASK-709) and when
    creating wings (TASK-741; required for an admin without a facility). For
    other roles the value is ignored. Changing the facility of a user or
    employee moves the linked record too.
  - **Exception (TASK-768a):** the Nursing Evolutions report
    (`/api/reports/nursing-evolutions*`) accepts `facility_id` as a selection
    to authorize, never as a scope widener. `ReportPolicy::viewNursingEvolutionsOf`
    allows the own operational facility (current rule) and closed facilities
    only for an `admin` holding the **direct** permission
    `view closed facility history` (`php artisan reports:closed-history-access`).
    Malformed → 422; missing, another operational or closed without permission
    → the same 403. Services use only the facility resolved by the request.
- Auditoria: `HealthRecord`/`Allergy`/`NursingNote`/`Medication*` writes
  trigger `RecordAccessed`/`RecordModified` events asynchronously, consumed
  by the listener created in TASK-107
- **English-only in API code**: all enum values, validation rules, error
  messages, response messages, and code comments in `api/` must be written
  in English. This includes DB enum columns (use English values in
  migrations), FormRequest validation messages, controller error responses,
  and model/service logic. The API is the single source of truth for data
  values — frontend localizes as needed. The password recovery email is user-facing content written in Portuguese. API responses stay in English.

## Shared vs Feature-Specific Code (web/)

- `web/src/shared/` is for **pure utilities** with zero domain knowledge:
  date formatting, string helpers, generic debounce/throttle, etc.
- **Domain logic** (status labels, badge classes, business rules) belongs in
  the feature module that owns the entity — typically `domain/` or a
  module-level `utils.ts`.
- If a utility references a specific entity's enum or status values, it is
  **not** shared — move it to the entity's module.
- Presentation helpers (CSS class mapping) live alongside the components that
  use them, or in the module's domain layer if reused across multiple
  components within that module.
- Rule of thumb: if removing a function from `shared/` doesn't break imports
  outside its module, it was never truly shared.

## Internationalization (web/, TASK-600)

- The frontend uses **vue-i18n** (`legacy: false`, Composition API). Instance,
  catalogs and helpers live in `web/src/i18n/` — **not** in `shared/` (the
  catalog composition knows about feature modules).
- **Every user-visible string goes in a catalog**, never as a literal in
  `.vue`/`.ts`. Shell/generic text → `catalogs/pt-BR/common.ts` (+ mirror in
  `catalogs/en/`); API error/validation text → `catalogs/*/errors.ts`; screen
  text → the owning module's `messages.ts`, registered in
  `catalogs/*/index.ts` (spread, one entry per namespace).
- **Message keys are English by design**: when the text labels an API enum
  value, the key IS the value (`common.roles.admin`, `...status.administered`).
  Values coming from the API are never translated — only labels are.
- In components use `useLocale()` (`t`, `te`, `d`, `n`, `locale`, `setLocale`,
  `locales`) from `@/i18n`. In `.ts` files (stores, mappers, constants) `t()` is
  unavailable — export **key maps** (`Record<enum, string>`) and translate at
  the call site, or have the store return a key the view translates.
- API errors: `shared/errors.ts` is a **pure** engine (`translateValidationMessage`,
  `translateApiMessage`, `extractApiErrorLocalized`) that receives the translator
  as an argument — get it with `const translator = useTranslator()`. Never
  display `response.data.errors` raw, and never let an English message reach the
  UI. The legacy `extractApiError`/`localizeApiMessage` (PT-BR literals) exist
  only for Pinia stores that cannot translate yet.
- Never hardcode a locale in formatting: use `d()`/`n()` from `useI18n()`, not
  `toLocaleDateString("pt-BR")` / `Intl.DateTimeFormat("pt-BR")`. Mappers
  (pure functions) must not format dates — move formatting to the component.
- Backend stays English-only (see above): no `Accept-Language`, no translated
  enum values, no i18n in `api/`.
- Tests: `web/src/test/setup.ts` installs the i18n for every `mount` and resets
  the locale to PT-BR before each test, so text assertions in Portuguese keep
  working. `web/src/i18n/__tests__/locales.test.ts` enforces **key parity**
  between pt-BR and en (missing/extra/empty key fails CI) — mirror every new
  key in the other locale.
- **Adding a language** (step-by-step):
  1. Create `web/src/i18n/catalogs/<locale>/` directory (e.g., `es/`)
  2. Copy the `pt-BR` catalog files as starting point (`common.ts`,
     `errors.ts`, `index.ts`); each module's `messages.ts` holds every locale
     side by side (`export const ptBR = {...}`, `export const en: typeof ptBR`)
     — add a new export there (e.g. `export const es: typeof ptBR`) and import
     it in the new `catalogs/<locale>/index.ts`
  3. Translate all string values to the target language
  4. In `web/src/i18n/index.ts`: extend the `Locale` type, add the locale
     (code + label) to `SUPPORTED_LOCALES` — `useLocale()` (same file)
     exposes it as `locales`, there is no separate list — and register the
     catalog in `createI18n({ messages })`
  5. Extend the parity test (`locales.test.ts`) to cover the new locale
     and add the Terms of Use hash of the new locale to
     `api/config/legal.php` (`terms.content_hashes`): the API accepts the Terms
     only in the locales listed there, and
     `web/src/modules/legal/__tests__/revisionParity.test.ts` prints the
     expected hash when it is missing (TASK-781b)
  6. Run `npm run test` — the parity test (`locales.test.ts`) will fail if any keys are missing/extra/empty
  7. Fix any parity issues, then the language card on the Settings page (`/configuracoes`, open to every signed-in user) picks up the new locale automatically
  8. **No other changes needed** to: router, layouts or components, nor to tests
     other than the parity tests (they're locale-agnostic)
  9. Optional: add date/number format overrides in `datetimeFormats`/`numberFormats` in `web/src/i18n/index.ts` if locale differs significantly from pt-BR

## Constraints from CONTRIBUTING.md

- One task = one PR; scope must be reviewable in a few minutes
- No new dependencies outside what ARCHITECTURE.md describes without
  justifying in the PR
- Conventional Commits: `feat:`, `fix:`, `docs:`, `test:` prefixes
- **Commits require user approval** — the agent stages changes and prepares a
  commit message, but only commits or pushes after the user explicitly approves
- Tasks involving auth/permission (Sanctum + Spatie) must test both the
  login flow and RBAC

## Design system notes

- Visual reference approved via Google Stitch; exported HTML/Tailwind
  snippets for approved screens are embedded directly in the relevant
  `docs/tasks/TASK-XXX-*.md` files — treat them as the visual
  source of truth for that screen, not a literal file to copy verbatim
  (recreate as idiomatic Vue components)
- Sidebar/navigation structure is centralized in `web/src/components/`
  (`AppSidebar.vue` + `SidebarNavItem`/`SidebarFlyout`/`SidebarTooltip`,
  `AppTopbar.vue`, `AppBottomNav.vue`/`MobileSecondaryMenu.vue` on mobile),
  composed by `App.vue` — no page should
  hardcode its own nav or declare which sidebar item is "active"; it's
  derived automatically from the current route