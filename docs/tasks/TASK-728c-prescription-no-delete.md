# TASK-728c — Prescrição Dietética: sem exclusão pela API

**Status:** Planejada\
**Branch:** `feature/TASK-728c-prescription-no-delete`\
**Referências:** [TASK-726a](completed/TASK-726a-prescription-view.md) (histórico), [TASK-726c](completed/TASK-726c-prescription-close.md) (encerrar), [documentação do SeniorNutri](../modules/senior-nutri.md), `api/routes/api.php` (`apiResource('nutritional-prescriptions')`), `NutritionalPrescriptionController::destroy`, `NutritionalPrescriptionPolicy::delete`/`forceDelete`, testes em `api/tests/Feature/NutritionalPrescriptionApiTest.php`, `Nutrition/MealScheduleComplianceTest.php` e `Nutrition/MultiTenantIsolationTest.php`.

## Objetivo

Ao trocar a prescrição, a anterior é encerrada e continua consultável no histórico. Hoje `admin` e `nutritionist` ainda podem chamar `DELETE /api/nutritional-prescriptions/{id}` para prescrições da própria unidade. O endpoint grava `deleted_at` e retira a prescrição da listagem e do detalhe usados pela TASK-726a. As refeições e os registros de ingestão vinculados continuam armazenados, mas a prescrição que dá contexto a esses registros deixa de estar acessível pelo histórico.

Uma prescrição ativa criada por engano pode ser encerrada pela TASK-726c, preservando seu registro no histórico.

## Decisão

Remover a operação de exclusão da API de prescrições dietéticas. Os fluxos de substituição por nova versão e de encerramento continuam preservando a prescrição anterior.

## Escopo

- Registrar o `apiResource('nutritional-prescriptions', …)` com `->except(['destroy'])`. O roteador responde **405 Method Not Allowed** ao `DELETE /api/nutritional-prescriptions/{id}` antes da autenticação da rota ou do binding da prescrição. A resposta vale para chamadas autenticadas e anônimas, com IDs existentes ou inexistentes. O cabeçalho `Allow` inclui `GET`, `HEAD`, `PUT` e `PATCH`, sem `DELETE`.
- Remover `NutritionalPrescriptionController::destroy` e os métodos `delete`/`forceDelete` da `NutritionalPrescriptionPolicy`, se nada mais os usar (conferir por busca e registrar no PR).
- Manter `SoftDeletes`, a coluna `deleted_at` e as consultas padrão do model. Prescrições já excluídas continuam fora da listagem e do detalhe. No PR, informar a contagem de prescrições com `deleted_at` por consulta somente leitura ao banco local, se ele estiver disponível. Registrar a indisponibilidade quando não for possível consultar.
- Conferir por busca as chamadas HTTP ao `DELETE` em código da API, seeders, frontend e E2E. A remoção da rota é independente do `forceDelete()` do model usado pelo `NutritionDataSeeder` para limpar dados de demonstração e pelos testes de cascata.
- Atualizar `docs/modules/senior-nutri.md` na implementação para listar `GET` e `POST` na coleção e `GET`, `PUT` e `PATCH` no detalhe. Registrar o `405` do `DELETE` e o encerramento por `PUT`/`PATCH` com `{ "is_active": false }`.

## Testes (Pest)

- Em `NutritionalPrescriptionApiTest`, verificar **405** para os papéis de `UserRole` e para chamada anônima. Incluir prescrição de outra unidade e ID inexistente para demonstrar que a resposta independe do registro. Conferir os métodos do cabeçalho `Allow` sem depender da ordem ou dos espaços do cabeçalho.
- Após a tentativa com uma prescrição ativa, conferir no banco que `deleted_at`, `is_active`, `valid_from` e `valid_until` mantêm os valores originais. Conferir que ela continua no `GET` de detalhe e no histórico por `resident_id`, com suas refeições e itens. Usar `Event::fake()` no caso de auditoria e verificar que o `DELETE` não dispara `RecordModified` para a prescrição.
- Em `Nutrition/MealScheduleComplianceTest`, substituir a expectativa de exclusão e auditoria gravada por **405**, preservação dos vínculos entre prescrição, refeições e ingestão e ausência de novo registro de exclusão em `audit_logs`. Atualizar o comentário do bloco e manter a cobertura do comportamento do model.
- Em `Nutrition/MultiTenantIsolationTest`, adaptar ou consolidar a tentativa de `DELETE` de outra unidade como teste do contrato **405**. Preservar os testes de isolamento de `index`, `show`, `store` e `update` em suas respectivas suítes. Preservar também os testes de autenticação, papéis e auditoria das operações disponíveis.
- Cobrir o legado com uma prescrição marcada como excluída diretamente no banco de teste. A listagem por residente omite o registro e o `GET` de detalhe responde **404**. Preservar a cobertura de substituição e encerramento e verificar que essas prescrições continuam consultáveis, inclusive as criadas antes desta mudança.

Listar no PR os testes substituídos ou consolidados, com os nomes antigos e os novos.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] `DELETE /api/nutritional-prescriptions/{id}` retorna **405** sem alterar a prescrição, seus vínculos ou a auditoria de exclusão.
- [ ] Prescrições ativas, substituídas ou encerradas continuam consultáveis por usuários autorizados, inclusive as criadas antes da mudança que tenham `deleted_at` nulo. Prescrições já excluídas seguem omitidas.
- [ ] A documentação do SeniorNutri reflete os métodos disponíveis e o fluxo de encerramento da TASK-726c.
- [ ] Testes e Pint passam.

## Fora do escopo

- Mostrar no histórico prescrições já excluídas antes desta tarefa.
- Alterar a limpeza de dados de demonstração ou as regras de exclusão do banco.
- Exclusão ou correção de refeições e itens prescritos.
- Mudanças no frontend (ele não usa o `DELETE`).
