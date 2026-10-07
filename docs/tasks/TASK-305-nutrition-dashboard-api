## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Facility` e `User` com `facility_id` (TASK-005), `NutritionalPrescription` (TASK-301), `PrescribedMeal` (TASK-302), `KitchenProductionService` (TASK-303), `MealIngestionLog` & `HydrationLog` (TASK-304).

Esta é a **quinta tarefa do módulo SeniorNutri** (Fase 2: Motor de Alertas e Métricas do Dashboard). Ela fecha o ciclo de Backend consolidando os KPIs nutricionais e gerando alertas automáticos em tempo real sobre desidratação, baixa aceitação alimentar e intercorrências.

## Tarefa: TASK-305 — `NutritionDashboardService` + API `SeniorNutriDashboardController`

### Objetivo

Criar o serviço de agregação de indicadores nutricionais (KPIs) e o gerador de alertas em tempo real para a página inicial do módulo SeniorNutri, identificando automaticamente residentes com baixa ingestão ou risco de desidratação.

### Escopo

1. `NutritionDashboardService` (`app/Services/NutritionDashboardService.php`):
* `getKpis(int $facilityId): array`:
* `total_active_residents`: total de residentes ativos na instituição.
* `prescriptions_active_count`: total de residentes com prescrição nutricional ativa.
* `meals_served_today`: total de registros de refeição consolidados na data atual (`MealIngestionLog`).
* `average_acceptance_percentage`: média ponderada da taxa de aceitação alimentar no dia atual (considerando `FULL_100` = 100%, `PARTIAL_75` = 75%, `HALF_50` = 50%, `MINIMAL_25` = 25%, `REFUSED` = 0%).


* `getAlerts(int $facilityId): array`:
* **Low Ingestion Alert (`low_intake`)**: Lista residentes que recusaram (`REFUSED`) ou consumiram <= 25% (`MINIMAL_25`) em duas ou mais refeições registradas nas últimas 24 horas.
* **Hydration Risk Alert (`hydration_risk`)**: Lista residentes ativos cuja meta hídrica diária (`hydration_target_ml` em `NutritionalPrescription`) esteja abaixo de 60% do total acumulado do dia após as 15:00.
* **Daily Incidents Summary (`incidents`)**: Lista as intercorrências registradas hoje (`has_incident = true` em `MealIngestionLog`), ordenadas por `recorded_at` decrescente, contendo nome do residente, quarto/leito, tipo de intercorrência e observações.




2. `SeniorNutriDashboardController` (`app/Http/Controllers/Api/SeniorNutriDashboardController.php`):
* `index(Request $request)`: Retorna em um único payload legível os KPIs e os alertas ativos calculados pelo `NutritionDashboardService`.


3. Autorização & Segurança:
* Perfis autorizados: `admin`, `nutricionista`, `enfermeiro` e `cuidador`.
* Isolamento estrito por `facility_id` do usuário autenticado.


4. Rota em `routes/api.php` protegida por `auth:sanctum`:
* `GET /api/nutrition/dashboard`


5. Testes Pest:
* Cálculo exato da média de aceitação diária com base nos enums de `IngestionStatus`.
* Disparo do alerta de baixa ingestão quando um residente possui 2+ registros de recusa/ingestão mínima em 24h.
* Disparo do alerta de desidratação caso a ingestão hídrica acumulada seja < 60% da meta após as 15:00.
* Isolamento por facility (dados da Facility A não afetam os indicadores ou alertas da Facility B).
* Verificação de permissões de acesso (perfis não autorizados recebem HTTP 403).



### Critérios de aceite

* [x] `php artisan test` — todos os testes passam.
* [x] Resposta única e performática no endpoint `GET /api/nutrition/dashboard`.
* [x] Regras de alerta validadas com datas/horários simulados nos testes automatizados.

### O que NÃO fazer nesta tarefa

* Não crie envio de e-mails ou notificações push (apenas os alertas estruturados no payload JSON da API).
* Não crie telas Vue (será abordado nas tarefas de Frontend).

### Entrega

Abra o trabalho como um único PR com o título `TASK-305: NutritionDashboardService and API`.

branch: `feature/TASK-305-nutrition-dashboard-api`