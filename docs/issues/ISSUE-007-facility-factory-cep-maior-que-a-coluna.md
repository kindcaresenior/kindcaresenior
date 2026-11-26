# ISSUE-007 — `FacilityFactory` gera CEP maior que a coluna `zip` (falha intermitente no MySQL)

**Status:** Corrigida (2026-11-21)
**Tipo:** bug de teste (flaky no MySQL; invisível no SQLite)
**Encontrada em:** 2026-11-20, ao rodar o harness de concorrência da TASK-715c no MySQL

## Sintoma

Criar uma unidade pelo factory falha às vezes no MySQL:

```
SQLSTATE[22001]: String data, right truncated: 1406 Data too long for column 'zip'
... values (..., 14640-7383, ...)
```

## Causa

* `api/database/factories/FacilityFactory.php`: `'zip' => fake()->postcode()`. O Faker gera CEPs de até 10 caracteres (`14640-7383`).
* `api/database/migrations/2026_08_24_162119_create_facilities_table.php`: `$table->string('zip', 9)->nullable()`.
* O SQLite da suíte (`phpunit.xml`, `:memory:`) não impõe o tamanho da coluna, então a suíte Pest nunca falha. No MySQL em modo estrito, falha de forma intermitente.

## Impacto

* Qualquer teste ou script que use o factory contra MySQL pode quebrar sem relação com o que está sendo testado (como o harness `api/tests/Concurrency/run.php`, que hoje contorna fixando o CEP).
* Falha silenciosa no CI se algum dia a suíte rodar em MySQL.

## Correção sugerida

1. Trocar o valor do factory por um CEP que caiba (por exemplo `fake()->numerify('#####-###')`, 9 caracteres).
2. Procurar outros factories com `string(N)` pequeno e Faker que possa gerar mais que `N` caracteres.
3. Quando o harness de concorrência passar a usar o factory sem a correção local, remover o CEP fixo de `tests/Concurrency/run.php`.

## Critérios de aceite

* [x] `FacilityFactory` nunca excede 9 caracteres em `zip` (teste que cria muitas unidades e confere o tamanho).
* [x] O harness de concorrência roda sem o CEP fixo.
* [x] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.

## Fora do escopo

* Trocar o banco da suíte para MySQL.
* Mudar o tamanho da coluna `zip`.
