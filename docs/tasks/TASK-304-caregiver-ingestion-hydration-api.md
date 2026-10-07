# Prompt para agente de IA — TASK-304

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` (TASK-005), convenção de `BasePolicy` (TASK-006), `Resident` com API/Policy (TASK-101/102), `NutritionalPrescription` (TASK-301), `PrescribedMeal` (TASK-302) e `KitchenProductionService` (TASK-303).

Esta é a **quarta tarefa do módulo SeniorNutri** (Fase 2: Registro de Ingestão e Hidratação pelos Cuidadores/Enfermagem). Ela provê a entrada de dados operacionais rápidos (touch/mobile) sobre o quanto o idoso comeu, quanto líquido ingeriu e o registro de intercorrências durante as refeições.

## Tarefa: TASK-304 — Models + Migration + API `MealIngestionLog` & `HydrationLog`

### Objetivo

Criar a estrutura de dados e os endpoints da API para que cuidadores e equipe de enfermagem registrem a aceitação das refeições, a hidratação em mililitros e intercorrências (ex: tosse, engasgo) com máxima rapidez e isolamento por `facility_id`.

### Enums PHP (`app/Enums/`)

1. `IngestionStatus`: `FULL_100 = 'full_100'`, `PARTIAL_75 = 'partial_75'`, `HALF_50 = 'half_50'`, `MINIMAL_25 = 'minimal_25'`, `REFUSED = 'refused'`.

### Modelo de dados

**Migration `meal_ingestion_logs**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| facility_id | foreignId, constrained('facilities') | isolamento por instituição |
| resident_id | foreignId, constrained('residents') | residente |
| prescribed_meal_id | foreignId, constrained('prescribed_meals'), nullable | refeição vinculada (se houver) |
| logged_by_user_id | foreignId, constrained('users') | cuidador/enfermeiro registrador |
| ingestion_status | enum/string | valores do Enum `IngestionStatus` |
| notes | text, nullable | observações curtas |
| has_incident | boolean, default false | indica se ocorreu intercorrência |
| incident_type | string, nullable | ex: 'coughing', 'choking', 'drowsiness', 'pain' |
| recorded_at | dateTime | carimbo de data/hora do consumo |
| timestamps |  |  |
| softDeletes |  |  |

**Migration `hydration_logs**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| facility_id | foreignId, constrained('facilities') | isolamento por instituição |
| resident_id | foreignId, constrained('residents') | residente |
| logged_by_user_id | foreignId, constrained('users') | cuidador/enfermeiro registrador |
| amount_ml | integer, unsigned | volume consumido em ml |
| recorded_at | dateTime | carimbo de data/hora do consumo |
| timestamps |  |  |
| softDeletes |  |  |

### Escopo

1. Enum `IngestionStatus` em `app/Enums/IngestionStatus.php`.
2. Migrations para `meal_ingestion_logs` e `hydration_logs`.
3. Models:
* `MealIngestionLog`: `$fillable`, `SoftDeletes`, `belongsTo(Facility::class)`, `belongsTo(Resident::class)`, `belongsTo(PrescribedMeal::class)`, `belongsTo(User::class, 'logged_by_user_id')`, casts para `IngestionStatus`, boolean (`has_incident`) e `recorded_at`.
* `HydrationLog`: `$fillable`, `SoftDeletes`, `belongsTo(Facility::class)`, `belongsTo(Resident::class)`, `belongsTo(User::class, 'logged_by_user_id')`, cast para `recorded_at`.


4. Policies:
* `MealIngestionLogPolicy` e `HydrationLogPolicy` (estendendo `BasePolicy`): `admin`, `enfermeiro`, `cuidador` e `nutricionista` podem criar e visualizar; `familiar` sem acesso. Isolamento por `facility_id` do usuário autenticado.


5. Form Requests:
* `StoreMealIngestionLogRequest`: `resident_id` obrigatório, `ingestion_status` restrito aos valores do Enum.
* `StoreHydrationLogRequest`: `resident_id` obrigatório, `amount_ml` inteiro estritamente positivo (> 0).


6. Controllers & Endpoints:
* `MealIngestionLogController`:
* `store`: cria registro de aceitação (atribui automaticamente `facility_id`, `logged_by_user_id` e `recorded_at` se não informado).
* `residentSummary`: lista os registros recentes do residente.


* `HydrationLogController`:
* `store`: registra oferta hídrica em ml.
* `dailyTotal`: retorna o total acumulado em ml ingerido pelo residente na data especificada (default hoje).




7. Rotas em `routes/api.php` protegidas por `auth:sanctum`:
* `POST /api/caregiver/meal-ingestions`
* `GET /api/caregiver/meal-ingestions/resident/{resident}`
* `POST /api/caregiver/hydrations`
* `GET /api/caregiver/hydrations/resident/{resident}/daily-total`


8. Factories para `MealIngestionLog` e `HydrationLog`.
9. Testes Pest:
* Registro bem-sucedido de aceitação de refeição e hidratação por cuidador.
* Cálculo exato do total diário de hidratação (`dailyTotal`).
* Matriz de permissões (admin, enfermeiro, cuidador e nutricionista registram; familiar recebe HTTP 403).
* Isolamento por facility (usuário da Facility A não insere nem visualiza dados da Facility B).
* Validações: `amount_ml` zero ou negativo é rejeitado; `facility_id` e `logged_by_user_id` nunca são aceitos do payload.



### Critérios de aceite

* [x] `php artisan test` — todos os testes passam.
* [x] Resposta rápida para uso em dispositivos móveis/tablets.
* [x] Atribuição automática e segura do usuário logado e da facility.

### O que NÃO fazer nesta tarefa

* Não crie o serviço/job de alertas de desidratação (será tratado na TASK-305/Dashboard).
* Não crie tela Vue.

### Entrega

Abra o trabalho como um único PR com o título `TASK-304: MealIngestionLog and HydrationLog models and API`.

branch: `feature/TASK-304-caregiver-ingestion-hydration-api`