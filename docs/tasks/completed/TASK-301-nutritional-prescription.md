## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` (TASK-005), convenção de `BasePolicy` (TASK-006), `Resident` com API/Policy (TASK-101/102), `Allergy`/`HealthRecord`/`NursingNote` com auditoria via eventos `RecordAccessed`/`RecordModified` (TASK-104/105/106/107).

Esta é a **primeira tarefa do módulo SeniorNutri** (Fase 1/2: Prescrição Nutricional). É a base de que as próximas tarefas (itens de cardápio, mapa de produção da cozinha e registro de ingestão/hidratação) vão depender.

## Tarefa: TASK-301 — Model + Migration `NutritionalPrescription`

### Objetivo

Criar a estrutura base da prescrição dietética individual dos residentes por instituição, permitindo que nutricionistas definam o tipo de dieta, via de administração, espessamento e metas nutricionais com isolamento por `facility_id`.

### Enums PHP (`app/Enums/`)

1. `DietType`: `GENERAL = 'general'`, `SOFT = 'soft'`, `PUREED = 'pureed'`, `LIQUID = 'liquid'`, `ENTERAL = 'enteral'`.
2. `AdministrationRoute`: `ORAL = 'oral'`, `ENTERAL_TUBE = 'enteral_tube'`, `NASOGASTRIC_TUBE = 'nasogastric_tube'`.
3. `ThickeningLevel`: `NONE = 'none'`, `LEVEL_1 = 'level_1'`, `LEVEL_2 = 'level_2'`, `LEVEL_3_HONEY = 'level_3_honey'`, `LEVEL_4_PUDDING = 'level_4_pudding'`.

### Modelo de dados

**Migration `nutritional_prescriptions**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| facility_id | foreignId, constrained('facilities') | isolamento por instituição |
| resident_id | foreignId, constrained('residents') | residente vinculado |
| dietitian_id | foreignId, constrained('users') | nutricionista responsável |
| diet_type | enum/string | valores do Enum `DietType` |
| route | enum/string | valores do Enum `AdministrationRoute`, default 'oral' |
| thickening_level | enum/string | valores do Enum `ThickeningLevel`, default 'none' |
| caloric_target_kcal | integer, unsigned, nullable | meta calórica diária em kcal |
| hydration_target_ml | integer, unsigned, nullable | meta hídrica diária em ml |
| valid_from | dateTime | início da vigência da prescrição |
| valid_until | dateTime, nullable | encerramento da vigência |
| is_active | boolean, default true | indica se é a prescrição ativa |
| notes | text, nullable | observações clínicas gerais |
| timestamps |  |  |
| softDeletes |  |  |

### Escopo

1. Enums PHP conforme listados acima.
2. Migration conforme tabela.
3. Model `NutritionalPrescription`: `$fillable`, `SoftDeletes`, `belongsTo(Facility::class)`, `belongsTo(Resident::class)`, `belongsTo(User::class, 'dietitian_id')`, casts para enums, boolean (`is_active`) e datas.
4. `NutritionalPrescriptionPolicy` (estendendo `BasePolicy`): `admin` e `nutricionista` podem criar/editar/desativar; `enfermeiro`, `cuidador` e `cozinha` apenas visualizam; `familiar` sem acesso. Isolamento por `facility_id` do usuário autenticado.
5. `StoreNutritionalPrescriptionRequest`/`UpdateNutritionalPrescriptionRequest`: `resident_id` obrigatório e pertencente à facility; `diet_type`, `route` e `thickening_level` restritos aos valores dos Enums; metas calórica/hídrica numéricas não-negativas; `valid_from` obrigatório.
6. `NutritionalPrescriptionResource`.
7. `NutritionalPrescriptionController` (`app/Http/Controllers/Api/NutritionalPrescriptionController.php`):
* `index` (paginado, escopado à facility do usuário, com filtro opcional por `resident_id` e `is_active`).
* `store`, `show`, `update`, `destroy` (soft delete).
* O `facility_id` e o `dietitian_id` nunca vêm do payload do cliente — sempre atribuídos a partir do usuário autenticado.


8. Rotas em `routes/api.php`: `apiResource('nutritional-prescriptions', NutritionalPrescriptionController::class)`, protegidas por `auth:sanctum`.
9. `NutritionalPrescriptionFactory`.
10. Testes Pest:
* CRUD completo com sucesso.
* Matriz de permissão (admin/nutricionista escrevem; enfermeiro/cuidador/cozinha só leem; familiar 403).
* Isolamento por facility (usuário da Facility A não acessa prescrição da Facility B).
* Validação: metas negativas e enums inválidos são rejeitados.
* `facility_id` e `dietitian_id` nunca aceitos do payload.
* Soft delete mantém registro no banco.



### Critérios de aceite

* [x] `php artisan test` — todos os testes passam.
* [x] Metas (`caloric_target_kcal`, `hydration_target_ml`) nunca aceitam valores negativos.
* [x] `index` paginado e escopado estritamente à facility do usuário.

### O que NÃO fazer nesta tarefa

* Não crie o Service de encerramento automático de prescrições anteriores (será feito na TASK-302).
* Não crie a tabela de itens de cardápio por refeição nem registro de aceitação/ingestão.
* Não crie tela Vue.

### Entrega

Abra o trabalho como um único PR com o título `TASK-301: NutritionalPrescription model and API`.

branch: `feature/TASK-301-nutritional-prescription`