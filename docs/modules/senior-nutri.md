# SeniorNutri — Módulo de Nutrição Clínica

> Documentação técnica e sanitária do módulo SeniorNutri (Fases 1–4: prescrição
> clínica, produção cozinha/KDS, registo mobile do cuidador, auditoria e
> testes E2E).

O módulo cobre todo o ciclo de vida da alimentação de residentes em ILPIs:
prescrição dietética pela nutricionista, planeamento da produção pela cozinha,
registo de ingestão/hidratação pelo cuidador e consolidação de KPIs no
dashboard.

---

## 1. Arquitetura

### Stack
- Backend: Laravel 13 / PHP 8.3 (API Stateless com Sanctum + Bearer token).
- Frontend: Vue 3 + Vite + TypeScript + Pinia + vue-i18n (vue Router).
- Auth/DB: Spatie Laravel-Permission (RBAC), MariaDB, Redis.

### Domínios & entidades
| Entidade | Tabela | Observação |
|---|---|---|
| `NutritionalPrescription` | `nutritional_prescriptions` | Prescrição clínica; `SoftDeletes`. |
| `PrescribedMeal` | `prescribed_meals` | Refeição dentro de uma prescrição (meal_type + scheduled_time). |
| `PrescribedMealItem` | `prescribed_meal_items` | Itens/substituições por refeição. |
| `MealIngestionLog` | `meal_ingestion_logs` | Registo de aceitação pelo cuidador; `SoftDeletes`. |
| `HydrationLog` | `hydration_logs` | Registo de hidratação; `SoftDeletes`. |

### Principais endpoints (API)
- `GET`, `POST /api/nutritional-prescriptions` — Lista e criação de prescrições.
- `GET`, `PUT`, `PATCH /api/nutritional-prescriptions/{id}` — Detalhe e atualização. Não há exclusão: `DELETE` responde `405 Method Not Allowed` (cabeçalho `Allow` sem `DELETE`), independentemente de autenticação, papel ou existência do registro. Para encerrar uma prescrição, envie `PUT`/`PATCH` com `{ "is_active": false }`; ela continua consultável no histórico.
- `GET /api/kitchen/production-summary` — Mapa de produção (KDS).
- `GET /api/kitchen/exceptions` — Lista de exceções/substituições.
- `GET /api/kitchen/labels` — Rótulos por prato.
- `POST /api/caregiver/meal-ingestions` — Registo de ingestão (mobile).
- `GET /api/caregiver/meal-ingestions/resident/{resident}` — Sumário do residente.
- `POST /api/caregiver/hydrations` — Registo de hidratação (mobile).
- `GET /api/caregiver/hydrations/resident/{resident}/daily-total` — Total diário.
- `GET /api/dashboard/nutrition` — KPIs e alertas do dashboard.

### Camadas
- `Http/Controllers/Api/*` — finos; orquestram Request → Service → Resource.
- `Http/Requests/*` — validação por endpoint (FormRequest).
- `Policies/*` — RBAC + isolamento por `facility_id` (`BasePolicy`).
- `Resources/*` — formatação JSON (nunca expõe `password`, `facility_id` do cliente, etc.).
- `Services/*` — lógica de negócio (`PrescriptionService`, `KitchenProductionService`, `NutritionDashboardService`).

---

## 2. Ciclo de vida dos dados

```
Nutricionista                       Cozinha                      Cuidador (mobile)
   │                                    │                            │
   │  POST nutritional-prescriptions    │                            │
   │  (desativa prescrição anterior) ─►  │                            │
   │                                    │  GET kitchen/production-summary
   │                                    │  GET kitchen/exceptions      │
   │  (receita disponível)             │  GET kitchen/labels         │
   │                                    │                            │
   │                                    │                            │  POST meal-ingestions (status 75%)
   │                                    │                            │  POST hydrations (ml)
   │                                    │                            │
   │◄───────────────────────────────────┼◄────────────────────────────┤
   │  GET dashboard/nutrition (KPIs)    │                            │
```

### Regras de negócio
1. **Encerramento automático**: uma nova prescrição `is_active` para o mesmo
   residente desativa a anterior (`is_active=false`, `valid_until=now()`)
   dentro da mesma facility. Implementado em `PrescriptionService::create`.
2. **Derivação de facility_id**: em todos os writes, `facility_id` (e
   `dietitian_id`/`logged_by_user_id`) é derivado do utilizador autenticado —
   **nunca** aceite do cliente (`facility_id`/`dietitian_id` são `prohibited`).
3. **Isolamento multi-tenant**: `BasePolicy` + políticas por modelo garantem
   que cada utilizador só vê/manipula dados da sua `facility_id`.

---

## 3. Perfis de acesso (RBAC)

| Perfil | Prescrições | Produção/KDS | Registo mobile | Dashboard |
|---|---|---|---|---|
| `admin` | leitura/escrita | leitura | — | leitura |
| `nutritionist` | leitura/escrita | leitura | — | leitura |
| `nurse` | leitura | leitura | leitura | leitura |
| `caregiver` | — | — | escrita (propria facility) | leitura |
| `kitchen` | — | leitura | — | — |

> O papel `kitchen` **não** acessa o Dashboard SeniorNutri nem a visão clínica.

### Papeis no frontend (`meta.roles`)
Os valores são ingleses (espelham o enum `UserRole` do backend):
`admin`, `nurse`, `caregiver`, `familiar`, `nutritionist`, `kitchen`.

---

## 4. Conformidade sanitária (RDC 502/2021 & RDC 216/2004)

### 4.1 Cronograma mínimo de 6 refeições/dia
O sistema reconhece **6 tipos de refeição obrigatórios** como enum:
`breakfast`, `morning_snack`, `lunch`, `afternoon_snack`, `dinner`, `supper`
(`App\Enums\MealType`). A camada de validação (`StoreNutritionalPrescriptionRequest`)
exige que `meals.*.meal_type` pertença a esse conjunto — **nenhuma refeição
fora do cronograma mínimo é aceita** (HTTP 422).

A cozinha (KDS) não apresenta slots de refeição: os grupos de produção são
derivados das prescrições ativas e agregados por `diet_type`,
`thickening_level` e `route`, garantindo visibilidade sobre 100% das refeições
programadas.

### 4.2 Rastreabilidade / LGPD
- **Nenhum registo nutricional é eliminado fisicamente.** `NutritionalPrescription`,
  `MealIngestionLog` e `HydrationLog` usam `SoftDeletes`; e os writes deletam
  com `delete()` (soft) não `forceDelete()`.
- `MealIngestionLog` e `HydrationLog` **não expõem endpoint DELETE** na API
  (registo apenas inserido pelo cuidador) — impossibilitando eliminação.
- **Autor em evidence (audit trail):** toda escrita e leitura sensível
  dispara `RecordModified` / `RecordAccessed`, capturados pelo listener
  `RecordAuditLog` (`app/Listeners`) e persistidos em `audit_logs`:
  `user_id`, `resident_id`, `model_type`, `model_id`, `action`, `ip_address`.

| Ação | Evento | `action` |
|---|---|---|
| Visualizar prescrição | `RecordAccessed` | `view` |
| Criar prescrição/meal/hydration | `RecordModified` | `create` |
| Atualizar prescrição | `RecordModified` | `update` |
| Eliminar (soft) prescrição | `RecordModified` | `delete` |

> As auditorias são assíncronas (`ShouldQueue`), mas rodam de forma síncrona
> em ambiente de teste. Nova funcionalidade não cria novos eventos de auditoria:
> reaproveita `RecordAccessed`/`RecordModified` existentes.

---

## 5. Testes

- **Pest (backend)** — `api/tests/Feature/Nutrition/`:
  - `NutritionalPrescriptionApiTest.php` — CRUD, RBAC, auditoria, multitenancy.
  - `KitchenProductionApiTest.php` — KDS, exceções, rótulos.
  - `CaregiverIngestionHydrationApiTest.php` — registo mobile.
  - `MultiTenantIsolationTest.php` (TASK-310) — isolamento `facility_id`.
  - `NutritionalAuditTest.php` (TASK-310) — eventos + persistência `audit_logs`.
  - `MealScheduleComplianceTest.php` (TASK-311) — 6 refeições + SoftDeletes.
- **Vitest (frontend)** — `web/src/` (unitário).
- **Playwright (E2E)** — `web/e2e/nutrition-flow.spec.ts` (TASK-311):
  Prescrição → Produção → Ingestão → Dashboard.

### Executar
```bash
# API
docker compose exec api php artisan test
# Frontend unit
cd web && npm run test
# E2E (necessita stack Docker + migrate:fresh --seed)
cd web && npx playwright test
```

---

## 6. Como correr o E2E localmente

```bash
# 1. Serviços
docker compose up -d --build
docker compose exec api php artisan migrate:fresh --seed

# 2. E2E (o webServer do Playwright sobe o Vite em 5173 automaticamente)
cd web
npx playwright install            # navegadores (uma vez)
npx playwright test               # roda web/e2e/nutrition-flow.spec.ts
```
