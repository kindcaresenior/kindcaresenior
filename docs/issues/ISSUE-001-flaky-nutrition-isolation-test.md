# ISSUE-001 — Teste intermitente no isolamento da nutrição

**Status:** Aberta
**Tipo:** bug de teste (flaky)
**Encontrada em:** 2026-11-19, durante a TASK-711

## Sintoma

Em execução completa do Pest, o teste abaixo falhou uma vez (1 falha em 829 testes) e passou nas execuções seguintes, isolado e na suíte completa:

```
Tests\Feature\Nutrition\MultiTenantIsolationTest
⨯ it isolamento de prescrição: kitchen de A não lista exceções de B no kitchen/exceptions
```

Arquivo: `api/tests/Feature/Nutrition/MultiTenantIsolationTest.php:83`.

O teste cria um `MealIngestionLog` recusado em cada unidade e espera que `GET /api/kitchen/exceptions?meal_type=lunch` da cozinha de A devolva **zero** itens.

## Causa provável

`/kitchen/exceptions` não lê `MealIngestionLog`: `KitchenProductionService::getExceptionsList()` monta a lista a partir das **prescrições nutricionais ativas** da unidade.

`MealIngestionLogFactory::definition()` sempre cria uma `NutritionalPrescription` e uma `PrescribedMeal`, mesmo quando o teste passa `facility_id`, `resident_id` e `prescribed_meal_id => null`. O Laravel avalia a definição inteira antes de aplicar os overrides. Essa prescrição usa uma unidade aleatória (`Facility::inRandomOrder()`) e um residente aleatório dela.

Quando a unidade sorteada é A, e os dados aleatórios da prescrição ou da refeição geram uma exceção (dieta, substituições etc.), a lista de A deixa de ser vazia e o teste falha. Não é vazamento entre unidades: a exceção é de A mesmo.

A hipótese ainda não foi reproduzida. Confirme antes de corrigir, por exemplo rodando o teste em loop (`--repeat` ou um `for`) e inspecionando o `data` quando falhar.

## Correção sugerida

1. **Factory:** não criar registros relacionados dentro de `definition()`. Use referências preguiçosas (`'prescribed_meal_id' => PrescribedMeal::factory()`, `'facility_id' => Facility::factory()` etc.), que o Laravel só resolve quando o campo não é sobrescrito. Mantenha a coerência entre unidade, residente e prescrição (por exemplo, com `afterMaking` ou um state `forResident()`).
2. **Teste:** assertar o que o nome promete, isto é, que nenhum item de B aparece na lista de A (por id ou nome do residente B), em vez de `count === 0`. Assim a prescrição de A criada por outro caminho não derruba o teste.

Fazer só o item 2 já remove a intermitência. O item 1 evita o mesmo efeito em outros testes que usam essa factory.

## Critérios de aceite

* [ ] O teste passa em pelo menos 50 execuções seguidas.
* [ ] `MealIngestionLogFactory` não cria prescrição, refeição, unidade ou residente quando os campos são sobrescritos.
* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.

## Fora do escopo

* Não mudar `KitchenProductionService` nem a regra de exceções da cozinha.
* Não revisar as outras factories, a não ser que o mesmo padrão cause falha comprovada.
