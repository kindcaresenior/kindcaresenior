## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` (TASK-005), convenção de `BasePolicy` (TASK-006), `Resident` com API/Policy (TASK-101/102), `NutritionalPrescription` com API, Enums e Policy (TASK-301).

Esta é a **segunda tarefa do módulo SeniorNutri** (Fase 1/2: Ciclo de Vida da Prescrição e Rotina de Refeições). Ela conecta as refeições/itens à prescrição e garante a regra de versionamento clínico imutável (encerrando automaticamente prescrições anteriores).

## Tarefa: TASK-302 — `PrescriptionService` (Versionamento) + Models `PrescribedMeal` & `PrescribedMealItem`

### Objetivo

Implementar a estrutura de refeições/itens da prescrição dietética e a regra de negócio no `PrescriptionService` que encerra a prescrição ativa anterior do residente quando uma nova é criada.

### Enums PHP (`app/Enums/`)

1. `MealType`: `BREAKFAST = 'breakfast'`, `MORNING_SNACK = 'morning_snack'`, `LUNCH = 'lunch'`, `AFTERNOON_SNACK = 'afternoon_snack'`, `DINNER = 'dinner'`, `SUPPER = 'supper'`.

### Modelo de dados

**Migration `prescribed_meals**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| nutritional_prescription_id | foreignId, constrained, cascadeOnDelete | vínculo com a prescrição |
| meal_type | enum/string | valores do Enum `MealType` |
| scheduled_time | time | horário previsto (ex: '12:30') |
| caregiver_instructions | string, nullable | orientações para cuidadores (ex: "Postura 90º") |
| timestamps |  |  |

**Migration `prescribed_meal_items**`

| campo | tipo | observação |
| --- | --- | --- |
| id | bigIncrements |  |
| prescribed_meal_id | foreignId, constrained, cascadeOnDelete | vínculo com a refeição |
| item_description | string | descrição do alimento (ex: "Purê de mandioquinha") |
| preparation_notes | text, nullable | instruções de preparo para a cozinha |
| is_substitution | boolean, default false | indica se é substituição/adaptação do cardápio geral |
| timestamps |  |  |

### Escopo

1. Enum `MealType` em `app/Enums/MealType.php`.
2. Migrations para `prescribed_meals` e `prescribed_meal_items`.
3. Models:
* `PrescribedMeal`: `$fillable`, `belongsTo(NutritionalPrescription::class)`, `hasMany(PrescribedMealItem::class)`, cast para `MealType`.
* `PrescribedMealItem`: `$fillable`, `belongsTo(PrescribedMeal::class)`, cast boolean para `is_substitution`.
* Atualizar `NutritionalPrescription` para incluir a relação `hasMany(PrescribedMeal::class)`.


4. `PrescriptionService` (`app/Services/PrescriptionService.php`):
* Método `createPrescription(array $data, User $dietitian): NutritionalPrescription` dentro de uma `DB::transaction`:
1. Busca a prescrição ativa atual do residente (`resident_id` + `is_active = true`).
2. Se existir, atualiza essa prescrição anterior com `is_active = false` e `valid_until = now()`.
3. Cria a nova `NutritionalPrescription` com `is_active = true`, `valid_from = $data['valid_from'] ?? now()`, atribuindo `facility_id` e `dietitian_id` do usuário.
4. Se o array `$data` contiver `meals`, cria as `PrescribedMeal` e seus respectivos `PrescribedMealItem`.




5. Atualizar `NutritionalPrescriptionController@store`:
* Utilizar o `PrescriptionService` para realizar o cadastro e versionamento.


6. Atualizar `StoreNutritionalPrescriptionRequest` e `NutritionalPrescriptionResource`:
* Suportar recebimento e exibição aninhada de `meals` e `items` no payload JSON.


7. Factories para `PrescribedMeal` e `PrescribedMealItem`.
8. Testes Pest:
* Ao criar uma nova prescrição para o Residente A, a prescrição anterior ativa do Residente A deve passar para `is_active = false` e ter `valid_until` preenchido com a data/hora atual.
* Garantir que prescrições de OUTROS residentes (Residente B) NÃO são afetadas.
* Cadastro completo de prescrição com refeições e itens aninhados em uma única chamada de API.
* Cascade delete: ao deletar a prescrição, refeições e itens associados são removidos.



### Critérios de aceite

* [x] `php artisan test` — todos os testes passam.
* [x] Nunca existem duas prescrições com `is_active = true` para o mesmo residente na mesma instituição.
* [x] Transação atômica no Service: se falhar a inserção de um item, toda a operação é revertida (rollback).

### O que NÃO fazer nesta tarefa

* Não crie a API da Cozinha / Mapa de Produção (TASK-303).
* Não crie o registro de aceitação/ingestão de cuidadores (TASK-304).
* Não crie tela Vue.

### Entrega

Abra o trabalho como um único PR com o título `TASK-302: PrescriptionService versioning and PrescribedMeal API`.

branch: `feature/TASK-302-prescription-service-meals`