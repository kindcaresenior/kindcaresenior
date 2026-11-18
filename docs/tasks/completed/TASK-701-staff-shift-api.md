# Prompt para agente de IA — TASK-701

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12 (`./vendor/bin/pint --test`)

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` e `UserRole` enum (`admin`, `nurse`, `caregiver`, `familiar`, `nutritionist`, `kitchen`), convenção de `BasePolicy`, rotas sob `/api/staff` ou `/api/users` já existentes. Respeite estritamente o `AGENTS.md`: **código, enums, colunas, validações e mensagens de erro 100% em inglês**.

Esta é a **primeira tarefa do módulo de Escala de Funcionários (Staff Schedule)**. Ela cria a estrutura de grade horária semanal recorrente por funcionário (blocos de entrada/saída por dia da semana, diferenciando período de trabalho, intervalo/refeição e plantão).

> **Limitação conhecida:** esta tarefa modela uma grade semanal fixa (a mesma grade se repete toda semana). Isso atende 5x2 e 6x1, mas **não a escala 12x36**, cujos dias de trabalho se invertem a cada semana. O ciclo de 2 semanas foi incorporado na **TASK-704**, que adiciona `week_index` aos blocos e o ciclo por funcionário.

## Tarefa: TASK-701 — Model + Migration + API `StaffShift` (Grade Horária Semanal)

### Objetivo

Permitir cadastrar, listar, editar e remover blocos de horário recorrentes (Dom a Sáb) para cada funcionário da instituição, validando sobreposição de horários no mesmo dia e garantindo isolamento estrito por `facility_id`.

### Enums PHP (`app/Enums/`)

1. `ShiftBlockType`:
* `WORK = 'work'` (turno de trabalho regular)
* `BREAK = 'break'` (intervalo / almoço / descanso)
* `ON_CALL = 'on_call'` (sobreaviso / plantão extra)



### Modelo de dados

**Migration `staff_shifts**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| facility_id | foreignId, constrained('facilities') | isolamento por instituição |
| user_id | foreignId, constrained('users'), cascadeOnDelete | funcionário escalado |
| day_of_week | unsignedTinyInteger | `0` (Sunday) a `6` (Saturday) |
| start_time | time | horário de entrada (ex: `'07:00:00'`) |
| end_time | time | horário de saída (ex: `'19:00:00'`) |
| block_type | string | valores do Enum `ShiftBlockType`, default `'work'` |
| is_active | boolean, default true | permite pausar um bloco sem excluir |
| notes | string, nullable | observação curta (ex: `"Ala B"`, `"Intervalo almoço"`) |
| timestamps |  |  |
| softDeletes |  |  |

### Escopo

1. Enum `ShiftBlockType` em `app/Enums/ShiftBlockType.php`.
2. Migration para `staff_shifts` (incluir índice composto em `['facility_id', 'user_id', 'day_of_week']`).
3. Model `StaffShift`:
* `$fillable`, `SoftDeletes`, `belongsTo(Facility::class)`, `belongsTo(User::class)`.
* Casts para `ShiftBlockType`, `integer` (`day_of_week`) e `boolean` (`is_active`).
* Adicionar relação `hasMany(StaffShift::class)` no Model `User`.


4. `StaffShiftPolicy` (estendendo `BasePolicy`):
* `admin` e `nurse` podem criar, editar, sincronizar e remover blocos de escala de funcionários da mesma `facility_id`.
* `caregiver`, `nutritionist`, `kitchen` podem visualizar apenas a própria escala (`view` / `index` filtrado ou leitura da instituição conforme padrão de `BasePolicy`, sem permissão de escrita).
* `familiar` sem acesso (`false` em todas as ações).


5. Form Requests (`StoreStaffShiftRequest`, `UpdateStaffShiftRequest` e `SyncStaffWeeklyScheduleRequest`):
* `user_id` obrigatório e obrigatoriamente pertencente à mesma `facility_id` do usuário autenticado (nunca permitir escalar usuário de outra instituição).
* `day_of_week` inteiro entre `0` e `6`.
* `start_time` e `end_time` no formato `H:i` (permitir turnos noturnos que viram a meia-noite, ex: `19:00` às `07:00`, ou validar intervalos consistentes).
* `block_type` restrito ao Enum `ShiftBlockType`.
* Endpoint de salvamento em lote (`PUT /api/staff/{user}/weekly-schedule`): recebe o array semanal de blocos do funcionário, valida conflitos de sobreposição no mesmo `day_of_week` e atualiza a grade da semana em uma `DB::transaction`.


6. `StaffShiftResource`.
7. `StaffShiftController` (`app/Http/Controllers/Api/StaffShiftController.php`):
* `index`: lista blocos da facility (com filtros opcionais `user_id`, `day_of_week`, `role`, `is_active`).
* `store`, `update`, `destroy` (soft delete).
* `syncWeekly(SyncStaffWeeklyScheduleRequest $request, User $user)`: salva/atualiza toda a grade semanal de um funcionário de uma só vez (ideal para o botão "Salvar" da grade Dom–Sáb).
* `facility_id` sempre atribuído a partir do usuário autenticado (`$request->user()->facility_id`), nunca do payload.


8. Rotas em `routes/api.php` protegidas por `auth:sanctum`:
* `apiResource('staff-shifts', StaffShiftController::class)->except(['show'])`
* `PUT /api/users/{user}/weekly-schedule` -> `StaffShiftController@syncWeekly`


9. `StaffShiftFactory`.
10. Testes Pest (`tests/Feature/Staff/StaffShiftTest.php`):
* CRUD completo e salvamento semanal em lote (`syncWeekly`) com sucesso.
* Rejeição de sobreposição de horários no mesmo dia para o mesmo funcionário.
* Matriz de permissões (`admin`/`nurse` escrevem; `caregiver`/`kitchen`/`nutritionist` não escrevem -> 403; `familiar` -> 403).
* Isolamento cross-facility: usuário da Facility A não vê, não cria e não altera escala de usuário da Facility B (retorna 403/404).
* `facility_id` enviado no payload é ignorado.



### Critérios de aceite

* [x] `docker compose exec api php artisan test` — todos os testes passam
* [x] `docker compose exec api ./vendor/bin/pint --test` — código 100% aderente ao PSR-12
* [x] Salvamento em lote da grade semanal (`PUT /api/users/{user}/weekly-schedule`) funciona de forma atômica

### O que NÃO fazer nesta tarefa

* Não crie registro de ponto eletrônico / batida de ponto biométrica (este módulo é de **planejamento de escala**).
* Não crie telas Vue nesta tarefa (será feito na TASK-703).

### Entrega

Prepare as alterações para commit seguindo Conventional Commits (`feat: add StaffShift model, weekly schedule sync and API`) e aguarde aprovação antes de commitar/pushar.

branch: `feature/TASK-701-staff-shift-api`

---
