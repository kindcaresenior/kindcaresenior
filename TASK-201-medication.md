# Prompt para agente de IA — TASK-201

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.
Não edite nada a não ser os campos marcados com `<AJUSTAR>`.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User`
com `facility_id` (TASK-005), convenção de `BasePolicy` (TASK-006),
`Resident` com API/Policy (TASK-101/102), `Allergy`/`HealthRecord`/
`NursingNote` com auditoria via eventos `RecordAccessed`/`RecordModified`
(TASK-104/105/106/107).

Esta é a **primeira tarefa da Fase 2** (Gestão de Medicamentos). É a base de
que TASK-202 (Prescription), TASK-203 (MedicationSchedule) e TASK-204
(alerta de estoque) vão depender.

## Tarefa: TASK-201 — Model + Migration `Medication`

### Objetivo

Criar o catálogo de medicamentos de cada instituição, com controle de
estoque — cada instituição gerencia seu próprio estoque, medicamentos não
são compartilhados entre facilities.

### Modelo de dados

**Migration `medications`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| facility_id | foreignId, constrained('facilities') | catálogo é por instituição |
| name | string | ex.: "Losartana 50mg" |
| active_ingredient | string, nullable | princípio ativo, ex.: "Losartana potássica" |
| form | enum('oral','injetável','tópico','outro') | via de administração predominante |
| stock_quantity | decimal(10,2) | permite unidades fracionadas (ex.: ml) |
| stock_unit | string | ex.: "comprimidos", "ml", "ampolas" |
| minimum_stock_threshold | decimal(10,2) | usado pela TASK-204 para disparar alerta |
| status | enum('ativo','descontinuado') default 'ativo' | |
| timestamps | | |
| softDeletes | | |

### Escopo

1. Migration conforme tabela acima.
2. Model `Medication`: `$fillable`, `SoftDeletes`, `belongsTo(Facility::class)`,
   casts decimais para os campos de estoque. Deixe um comentário `// TODO`
   para a relação `hasMany(Prescription::class)`, que será adicionada na
   TASK-202.
3. `MedicationPolicy` (estendendo `BasePolicy`): `admin` e `enfermeiro`
   podem criar/editar (incluindo ajuste manual de estoque); `cuidador` só
   visualiza; `familiar` sem acesso. Isolamento por `facility_id` do usuário
   autenticado, no mesmo padrão das Policies anteriores.
4. `StoreMedicationRequest`/`UpdateMedicationRequest`: `name` obrigatório,
   `stock_quantity` e `minimum_stock_threshold` numéricos não-negativos,
   `form` e `status` restritos aos valores dos enums.
5. `MedicationResource`.
6. `MedicationController` (`app/Http/Controllers/Api/MedicationController.php`):
   `index` (paginado, escopado à facility do usuário, com filtro opcional
   por `status`), `store`, `show`, `update`, `destroy` (soft delete). O
   `facility_id` nunca vem do payload do cliente — sempre atribuído a partir
   da facility do usuário autenticado, mesmo padrão da TASK-102.
7. Rotas em `routes/api.php`: `apiResource('medications',
   MedicationController::class)`, protegidas por `auth:sanctum`.
8. `MedicationFactory`.
9. Testes Pest:
   - CRUD completo com sucesso
   - Matriz de permissão (admin/enfermeiro escrevem, cuidador só lê,
     familiar 403)
   - Isolamento por facility (mesmo padrão das tarefas anteriores)
   - Validação: `stock_quantity` negativo é rejeitado
   - `facility_id` nunca aceito do payload do cliente
   - Soft delete não remove o registro do banco

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam
- [ ] `stock_quantity` e `minimum_stock_threshold` nunca aceitam valor
      negativo
- [ ] `index` paginado e escopado à facility do usuário

### O que NÃO fazer nesta tarefa

- Não implemente `Prescription` (TASK-202) nem `MedicationSchedule`
  (TASK-203)
- Não implemente o job de alerta de estoque baixo (TASK-204) — apenas o
  campo `minimum_stock_threshold` que ele vai usar
- Não crie tela Vue

### Entrega

Abra o trabalho como um único PR com o título `TASK-201: Medication model
and API`.

branch: feature/TASK-201-medication