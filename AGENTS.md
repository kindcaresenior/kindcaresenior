# AGENTS.md — Repouso Care

## Quickstart

```bash
# 1. Start all services (Docker Compose)
docker compose up -d --build

# 2. Wait for API health
curl -i http://localhost:8000/api/health
# Expected: HTTP 200, {"status":"ok"}

# 3. Run migrations inside the API container
docker compose exec api php artisan migrate
```

## Commands

| Action | Command |
|---|---|
| Run PHP tests (Pest) | `docker compose exec api php artisan test` |
| Run a single Pest test | `docker compose exec api php artisan test --filter=Name` |
| Generate Laravel key | `docker compose exec api php artisan key:generate --show` |
| Create migration | `docker compose exec api php artisan make:migration` |
| Seed database | `docker compose exec api php artisan db:seed` |

## Monorepo boundaries

- `api/` — Laravel 12 API backend (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions)
- No `web/` directory exists yet; frontend (Vue 3 + Vite) is planned per ROADMAP.md
- Task files at root: `TASK-XXX-*.md` — each is a self-contained IA agent sprint

## Testing quirks

- All PHP tests use **Pest** (not PHPUnit directly)
- Tests must run inside the API container via `docker compose exec api php artisan test`
- Tasks touching `HealthRecord`, `Allergy`, `NursingNote`, or `Medication*` **must** include Policy tests and audit event verification — this is a acceptance criterion, not optional
- No global `.env` — each agent session should start with `docker compose up -d --build` to get fresh services

## Architecture reminders (from ARCHITECTURE.md)

- Controllers/Api: thin — orchestrate Request → Service → Resource only
- Http/Requests: FormRequest per endpoint for validation
- Policies: one per sensitive model — never check roles manually in controllers
- Resources: format JSON responses — never leak internal model fields
- Auditoria: `HealthRecord`/`Allergy`/`NursingNote`/`Medication*` writes trigger `RecordAccessed`/`RecordModified` events asynchronously

## Constraints from CONTRIBUTING.md

- One task = one PR; scope must be reviewable in few minutes
- No new dependencies outside what ARCHITECTURE.md describes without justifying in PR
- Conventional Commits: `feat:`, `fix:`, `docs:`, `test:` prefixes
- Tasks involving auth/permission (Sanctum + Spatie) must test both login flow and RBAC