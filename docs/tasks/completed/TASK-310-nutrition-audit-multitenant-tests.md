## Contexto do projeto

Está a trabalhar no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): Backend do módulo SeniorNutri (TASK-301 a TASK-305) e Frontend (TASK-306 a TASK-309) totalmente concluídos. O sistema utiliza os eventos `RecordAccessed` e `RecordModified` para auditoria clínica e isolamento por `facility_id` via `BasePolicy`.

Esta é a **penúltima tarefa do módulo SeniorNutri** (Fase 4: Testes de Auditoria, Segurança e Isolamento Multi-tenant). O objetivo é garantir que o acesso aos dados nutricionais cumpre rigorosamente os requisitos da LGPD, dispara eventos de auditoria clínica e assegura o isolamento estrito entre diferentes instituições.

## Tarefa: TASK-310 — Audit Events & Multi-tenant Integration Tests (SeniorNutri)

### Objetivo

Implementar os disparos de eventos de auditoria para a consulta e alteração de prescrições nutricionais e desenvolver a suíte de testes de integração no Pest para validação de isolamento multi-tenant.

### Escopo

1. **Disparo de Eventos de Auditoria**:
* Disparar o evento `RecordAccessed` em `NutritionalPrescriptionController@show` e ao consultar a ficha nutricional do utente.
* Disparar o evento `RecordModified` em `NutritionalPrescriptionController@store` e `@update` registando: o autor da alteração (`dietitian_id`), a data/hora, a prescrição anterior desativada e a nova prescrição criada.


2. **Testes de Segurança e Multi-tenant (Pest em `tests/Feature/Nutrition/MultiTenantIsolationTest.php`)**:
* **Isolamento de Prescrição:** Garantir que o utilizador da Facility A recebe HTTP 404/403 ao tentar aceder ou atualizar uma prescrição da Facility B.
* **Isolamento da Cozinha:** Garantir que `GET /api/kitchen/production-summary` e `GET /api/kitchen/exceptions` na Facility A não contabilizam nem listam refeições/substituições da Facility B.
* **Isolamento de Registo Operacional:** Garantir que o cuidador da Facility A não consegue registar ingestão/hidratação para utentes da Facility B.


3. **Testes de Auditoria (Pest em `tests/Feature/Nutrition/NutritionalAuditTest.php`)**:
* Confirmar se o evento `RecordAccessed` é emitido corretamente ao ler uma prescrição clínica.
* Confirmar se o evento `RecordModified` é emitido com o payload correto ao atualizar uma prescrição dietética.



### Critérios de aceite

* [x] `php artisan test` — todos os testes novos e existentes passam com 100% de sucesso.
* [x] Eventos de auditoria disparados corretamente nas operações de leitura e alteração.
* [x] Zero vazamento de dados entre diferentes `facility_id`.

### O que NÃO fazer nesta tarefa

* Não crie alterações de layout ou novos componentes Vue.
* Não altere as rotas de API existentes.

### Entrega

Abra o trabalho como um único PR com o título `TASK-310: Audit events and multi-tenant integration tests for SeniorNutri`.

branch: `feature/TASK-310-nutrition-audit-multitenant-tests`
