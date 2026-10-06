Aqui está a especificação da **TASK-303**, formatada no mesmo padrão estruturado para rápido desenvolvimento e execução pelo seu agente de IA.

---

# Prompt para agente de IA — TASK-303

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

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` (TASK-005), convenção de `BasePolicy` (TASK-006), `Resident` com API/Policy (TASK-101/102), `NutritionalPrescription` (TASK-301), `PrescribedMeal` e `PrescriptionService` com versionamento (TASK-302).

Esta é a **terceira tarefa do módulo SeniorNutri** (Fase 2: Serviços da Cozinha e Mapa de Copa). Ela provê a agregação de dados operacionais de produção de alimentos para a equipe da cozinha sem expor dados clínicos desnecessários.

## Tarefa: TASK-303 — `KitchenProductionService` + API `KitchenProductionController`

### Objetivo

Criar os endpoints do mapa de produção da cozinha, permitindo obter a contagem consolidada de refeições por consistência/tipo de dieta, a lista de exceções/substituições por leito e os dados estruturados para impressão de etiquetas de bandeja.

### Escopo

1. `KitchenProductionService` (`app/Services/KitchenProductionService.php`):
* `getProductionSummary(int $facilityId, ?MealType $mealType = null): array`:
* Consulta todas as `NutritionalPrescription` ativas (`is_active = true`) da `facility_id`.
* Agrupa e conta o total de refeições por `diet_type`, `thickening_level` e `route`.


* `getExceptionsList(int $facilityId, ?MealType $mealType = null): Collection`:
* Retorna os residentes ativos com prescrição ativa que possuem substituições cadastradas (`is_substitution = true` em `PrescribedMealItem`) ou observações específicas de preparo.


* `getTrayLabelsData(int $facilityId, ?MealType $mealType = null): Collection`:
* Retorna os dados resumidos para impressão de etiquetas de bandeja: Quarto/Leito (`room`/`bed`), Nome do Residente, Nome da Refeição, Tipo de Dieta, Nível de Espessamento, Via de Administração e Lista de Substituições/Alergias.




2. `KitchenProductionController` (`app/Http/Controllers/Api/KitchenProductionController.php`):
* `summary(Request $request)`: Retorna o resumo consolidado de panela (quantidades brutas por tipo de dieta).
* `exceptions(Request $request)`: Retorna a lista de exceções e adaptações específicas de cardápio.
* `labels(Request $request)`: Retorna a coleção de dados otimizada para geração/impressão de etiquetas.


3. Autorização & Segurança:
* Apenas usuários autenticados com papéis `admin`, `nutricionista`, `cozinha` ou `enfermeiro` podem consultar os endpoints da cozinha.
* Isolamento estrito por `facility_id` do usuário autenticado.
* **Privacidade/LGPD:** As respostas desta API **NÃO devem conter** dados médicos sensíveis (como IMC, histórico de peso, diagnósticos ou prontuário clínico).


4. Rotas em `routes/api.php` protegidas por `auth:sanctum`:
* `GET /api/kitchen/production-summary`
* `GET /api/kitchen/exceptions`
* `GET /api/kitchen/labels`


5. Testes Pest:
* Contagem correta de porções brutas agrupadas por `diet_type` considerando apenas prescrições ativas (`is_active = true`).
* Prescrições inativas (`is_active = false`) são ignoradas na contagem de produção.
* Isolamento por facility: requisições da Facility A não retornam dados da Facility B.
* Validação de permissões (perfis sem acesso recebem HTTP 403).
* Garantia de que dados clínicos (peso, IMC) não são vazados nas respostas da cozinha.



### Critérios de aceite

* [x] `php artisan test` — todos os testes passam.
* [x] Respostas JSON rápidas, enxutas e escopadas estritamente à `facility_id` do usuário autenticado.
* [x] Filtro opcional por `meal_type` funcionando corretamente nos 3 endpoints.

### O que NÃO fazer nesta tarefa

* Não crie tabelas novas (utilize as tabelas já existentes de `NutritionalPrescription`, `PrescribedMeal` e `PrescribedMealItem`).
* Não crie o registro de aceitação/ingestão de cuidadores (TASK-304).
* Não crie geradores de PDF no backend (o frontend cuidará da renderização/impressão).
* Não crie tela Vue.

### Entrega

Abra o trabalho como um único PR com o título `TASK-303: KitchenProductionService and API`.

branch: `feature/TASK-303-kitchen-production-api`