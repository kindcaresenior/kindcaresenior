# TASK-759 — Testes da API mais leves

**Status:** Concluída (na `develop`, `f987bd4`).\
**Branch:** `feature/TASK-759-faster-api-tests`\
**Depende de:** [TASK-758d](TASK-758d-session-management.md) na `develop`, que leva o limite de 512 MB para os testes.\
**Referências:** `api/tests/Pest.php`, `api/phpunit.xml`, `api/tests/Feature/AuthTest.php`, `api/tests/Feature/PasswordRecoveryTest.php`, `api/tests/Feature/SessionLifetimeTest.php`, `api/tests/Feature/MedicationDoseStockTest.php`, `api/tests/Feature/MedicationStockEntryTest.php`, `api/tests/Concurrency/`, `.github/workflows/backend.yml`, `AGENTS.md`.

## Contexto

A suíte da API levava mais de 6 minutos porque `DatabaseMigrations` rodava todas as migrations em **cada** teste. Com `RefreshDatabase` e SQLite em memória, o Laravel migra uma vez por processo e desfaz as alterações de cada teste com rollback.

Medição na máquina de desenvolvimento, com os 1704 testes passando em todas as execuções:

| Execução | Tempo |
|---|---|
| Antes, em um processo | 6min23 |
| `RefreshDatabase`, em um processo | 45 s |
| `RefreshDatabase`, com 4 processos | 12,5 s |

## Escopo

1. **Preparação padrão:** trocar `DatabaseMigrations` por `RefreshDatabase` em `tests/Pest.php` e em `AuthTest.php`, que declara o trait por conta própria.
2. **Recuperação de senha:** o teste "rolls back the token and queued job when the database transaction is lost before commit" precisa de uma transação real, fora da transação do teste. Movê-lo, sem mudar o que ele comprova, para um arquivo com `DatabaseMigrations`.
   - Os dois traits não podem valer para o mesmo arquivo. Usar uma pasta própria, configurada em `tests/Pest.php` e incluída em `phpunit.xml`, para que o teste continue na suíte padrão.
3. **Limpeza de sessões:** o teste "prunes only expired tokens" só encontrava o agendador porque as migrations o carregavam. Inicializá-lo explicitamente e manter as verificações de frequência, de execução no próprio processo e dos tokens removidos.
4. **Cenários que dependem do commit:** com `RefreshDatabase`, todo teste roda dentro de uma transação externa, e o Laravel simula o `afterCommit` em relação a ela. Passar não basta: um teste que espera que **nada** aconteça pode passar sem provar mais nada. Conferir, pelo menos:
   - `MedicationDoseStockTest`: a fila síncrona não processa o alerta de estoque quando a transação é desfeita, e o alerta e a auditoria saem depois do commit;
   - `MedicationStockEntryTest`: a auditoria não sai quando a transação é desfeita.

   O teste que deixar de provar o comportamento vai para a pasta com `DatabaseMigrations` do item 2.
5. **CI:** rodar os testes com `php artisan test --parallel --processes=4`, só depois de cumprir a validação abaixo. O ParaTest já está no `composer.lock`.
6. **Documentação:** comando em paralelo em `AGENTS.md` e `api/README.md`, com o comando em série mantido. Registrar quando um teste precisa de `DatabaseMigrations`. Corrigir o comentário de `tests/Concurrency/bootstrap.php`, que cita o trait antigo.

Os 512 MB de `phpunit.xml` ficam: em um processo, a suíte chegou a 120 MB, perto do padrão de 128 MB.

## Critérios de aceite

- [x] Antes da troca, anotar o total de testes. `php artisan test` e `php artisan test --parallel --processes=4` passam com esse mesmo total, sem teste pulado ou removido.
- [x] A execução em paralelo passa três vezes seguidas, e a em série passa também em ordem aleatória (`--order-by=random`), sem depender do que outro teste deixou.
- [x] O teste da transação perdida falha se o tratamento da perda for retirado do serviço, e o da limpeza falha se o agendamento for removido.
- [x] Os testes de commit do item 4 continuam provando o mesmo. Retirar temporariamente o `afterCommit` do alerta de estoque (`MedicationObserver`) e da auditoria de estoque (`MedicationStockService`) faz os testes de transação desfeita falharem, antes e depois da troca.
- [x] O harness `tests/Concurrency` passa separadamente, em um banco MariaDB descartável cujo nome contenha `concurrency`.
- [x] Os novos tempos, com tudo verde, substituem as estimativas desta task.
- [x] Nenhum arquivo de `api/app` muda no resultado final.

## Resultado

- Os testes de estoque ficaram em `Feature`: as mutações do `afterCommit` são detectadas pelos mesmos testes antes e depois da troca. Só o da transação perdida foi para `tests/RealTransactions`.
- `MedicationStockEntryTest` desfaz a transação em um `finally`. Sem isso, uma falha nele derrubava os testes seguintes.
- As asserções foram de 7856 para 7853. O teste das tarefas agendadas conferia as três duas vezes, porque o `migrate:fresh` as registrava de novo; agora confere cada uma uma vez.

**Fora do escopo:** reescrever testes lentos, investigar o crescimento de memória, rodar a suíte em MariaDB e incluir o harness de concorrência no CI.
