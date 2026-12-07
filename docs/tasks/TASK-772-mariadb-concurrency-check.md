# TASK-772 — Conferência de concorrência em MariaDB (TASK-765 e TASK-770)

**Status:** Executada em 07/12/2026, todos os cenários passaram (ver [Resultado](#resultado)). Opção A escolhida: sem passo na CI. Aguarda revisão e commit.\
**Branch:** `test/TASK-772-mariadb-concurrency-check`\
**Banco de teste:** banco descartável na hospedagem, cedido pelo usuário e excluído após o teste.\
**Referências:** `api/tests/Concurrency/` (`run.php`, `child.php`, `bootstrap.php`), `api/app/Services/MedicationLockCoordinator.php` (`withResidentExit`), `api/app/Services/ResidentService.php`, `api/app/Services/FacilityService.php`, `api/app/Services/WingAssignment.php`, [TASK-765](completed/TASK-765-facility-delete-protection.md), [TASK-770](completed/TASK-770-doses-after-resident-exit.md).

## Contexto

As TASK-765 e TASK-770 foram concluídas com um critério em aberto: provar que as travas seguram duas operações simultâneas.

A suíte Pest usa SQLite em memória. Os testes existentes verificam os estados e as recusas, com as operações concorrentes simuladas. A TASK-772 verifica a disputa pelas travas do InnoDB em sessões independentes do MariaDB, incluindo o recomeço da saída da TASK-770.

O projeto já tem um harness para isso em `api/tests/Concurrency/`:

- `run.php` segura a trava de uma linha num processo e abre um segundo processo PHP (`child.php`) que tenta a escrita conflitante.
- O segundo processo avisa `READY` quando está inicializado. Hoje `run.php` usa a ausência de resposta durante um intervalo como indício de bloqueio.
- Hoje ele cobre medicamentos e prescrições. Faltam os cenários das TASK-765 e TASK-770.

## Critérios em aberto

- **TASK-770:** uma saída simultânea a uma geração, sincronização ou administração SOS não deixa dose nova depois da saída nem baixa dupla no estoque.
- **TASK-765:** se um vínculo que deixa a instituição **Em uso** for gravado primeiro, o fechamento é recusado. Se o fechamento ocorrer primeiro, a instituição é recusada como destino. Uma ala pode ficar vinculada à instituição se o vínculo tiver sido gravado enquanto ela ainda estava aberta.

## Cenários

Execute os cenários 1 a 4 e 6 a 9 nas duas ordens, com dados novos por rodada. Na primeira, A mantém a trava e B fica à espera. Na segunda, B mantém a trava e A fica à espera. Use os pontos de entrada reais das operações e confirme, antes de liberar a primeira transação, que a sessão concorrente entrou em espera pela trava esperada. Registre a evidência de espera do banco associada às sessões dos dois processos. `READY` serve para sincronizar a inicialização. Se a espera não puder ser observada, registre a rodada como inconclusiva.

O cenário 5 segue uma sequência própria, com uma confirmação de gravação entre a descoberta inicial e a primeira tentativa de travar.

**TASK-770: saída do residente (alta, óbito, transferência para fora)**

Nos cenários de doses programadas, use horários fixos antes, no instante exato e depois de `discharged_at`. A saída cancela as doses `pending` ou `late` que existam a partir desse instante, inclusive no horário exato. Preserve as doses anteriores e as já administradas. Use dados que permitam verificar a geração ou sincronização quando ela vencer e o estado persistido após as duas operações.

1. **Saída × geração das doses do dia** (`medications:generate-schedule`). Se a saída vencer, a geração já deve ter selecionado a prescrição como candidata e deve reavaliá-la sob a trava, criando zero doses. Se a geração vencer, confirme a criação das doses esperadas e o cancelamento, pela saída, das doses abertas a partir de `discharged_at`.
2. **Saída × sincronização de doses.** Execute as duas variantes, edição da prescrição (`PrescriptionWriteService`) e edição do medicamento que dispara `syncForMedication()` (`MedicationWriteService`). Se a sincronização vencer, confirme que ela gerou as doses previstas e que a saída as cancela a partir de `discharged_at`. Se a saída vencer, a sincronização cria zero doses. Nas duas ordens, a prescrição termina encerrada e nenhuma dose `pending` ou `late` permanece a partir de `discharged_at`.
3. **Saída × administração SOS.** Se o SOS vencer, fica uma dose administrada, com redução no saldo igual a uma única quantidade prescrita. Se a saída vencer, o SOS é recusado com o erro de domínio `PrnNotAllowed` (422 na API), com zero doses criadas e saldo intacto.
4. **Saída × criação de prescrição do mesmo medicamento.** Use um medicamento que já faça parte do conjunto descoberto pela saída. Se o cadastro vencer, a saída inclui e encerra a prescrição nova. Se a saída vencer, o cadastro é recusado com `RESIDENT_DISCHARGED` e nenhuma prescrição nova é gravada.
5. **Recomeço com outro medicamento.** Pause `withResidentExit()` após a primeira descoberta, antes da transação que trava os medicamentos. Em outro processo, crie pelo serviço de prescrição uma prescrição com um medicamento ausente do conjunto descoberto e aguarde o commit. Retome a saída e verifique o rollback da tentativa que usou o conjunto antigo, a nova descoberta incluindo o segundo medicamento e o encerramento das duas prescrições.

**TASK-765: fechamento da instituição**

6. Fechamento × cadastro de residente e fechamento × reativação de residente.
7. Fechamento × cadastro e reativação de funcionário e de usuário.
8. Fechamento × movimentação de usuário e fechamento × movimentação de funcionário para a unidade.
9. Fechamento × criação ou vínculo de ala.

Em 6 a 8, rode cada operação listada separadamente. Use vínculos que deixariam a instituição **Em uso** e comece com a instituição de destino aberta e sem impedimentos. Se o vínculo vencer, confira o vínculo ativo gravado e a recusa `FACILITY_IN_USE`, com a instituição ainda aberta. Se o fechamento vencer, confira `closed_at` preenchido, a recusa da outra operação e a ausência do novo vínculo ativo. Em movimentações, confira também que a unidade de origem foi preservada quando a movimentação for recusada.

No cenário 9, rode criação e vínculo de ala existente. Se a escrita da ala vencer, ambas as operações devem concluir e a ala deve permanecer vinculada à instituição fechada. Se o fechamento vencer, a criação ou vinculação deve ser recusada e o estado anterior da ala deve ser preservado.

## Banco

- **Banco descartável:** o harness roda `migrate:fresh` e remove todas as tabelas do banco selecionado. Use o banco disponibilizado pelo usuário, dedicado ao teste, com `concurrency` no nome. Se a hospedagem não permitir escolher o nome, repita o nome exato do banco em `CONCURRENCY_DB_CONFIRM_WIPE`; sem essa confirmação o harness recusa. Antes da execução confirme que a conta tem acesso e permissões para as migrations nesse banco. No `bootstrap.php`, complemente a validação da configuração com `SELECT DATABASE()` na conexão de escrita usada pelo harness. Interrompa a execução se o resultado divergir de `CONCURRENCY_DB_DATABASE`.
- **Versão e isolamento:** use MariaDB, de preferência 10.11, a versão padrão do Compose e a versão da CI. Registre a versão efetiva do servidor e o nível de isolamento das sessões. Uma rodada em MySQL pode ser registrada como evidência complementar e deixa o aceite em MariaDB pendente.
- **Conexão:** `DB_HOST`, `DB_PORT`, `DB_USERNAME` e `DB_PASSWORD` por variável de ambiente na hora de rodar, nunca commitados. Se o serviço exigir TLS, usar `MYSQL_ATTR_SSL_CA`, que `config/database.php` já lê.
- **Alternativa local:** no serviço `mysql` do Docker Compose, crie `repouso_care_concurrency` com uma conta administradora e conceda ao usuário da API as permissões de migration limitadas a esse banco. Se o ambiente do container já aponta para o serviço local com esse usuário, execute:
  ```bash
  docker compose exec -e CONCURRENCY_DB_DATABASE=repouso_care_concurrency api php tests/Concurrency/run.php
  ```

## Decisão (escolhida: A, 07/12/2026)

| Opção | O que faz |
|---|---|
| **A (recomendada)** | Executar o harness manualmente no banco de teste já disponível e registrar o resultado nesta task e nas TASK-765 e TASK-770. |
| **B** | Além da execução manual, incluir o harness em `.github/workflows/backend.yml` com um banco descartável próprio no MariaDB do job. O workflow atual roda em PRs com destino à `main` e em pushes na `main`. A execução acrescenta tempo ao job, e as rodadas existentes que procuram deadlocks dependem da ordem em que os processos são escalonados. |

## Escopo

- Implementar os cenários em `api/tests/Concurrency/run.php` e `child.php`, com a sincronização e a evidência exigidas em cada rodada. Validar em `bootstrap.php` o banco selecionado antes da preparação dos dados.
- Rodar no banco de teste e guardar a saída.
- Atualizar as TASK-765 e TASK-770 com a evidência de cada critério. Marcar como atendidos os critérios comprovados em MariaDB. Manter os demais em aberto e explicar a falha ou o impedimento.
- ~~Se a opção B for escolhida, o passo da CI.~~ Opção A escolhida.

## Fora do escopo

- Corrigir uma trava que falhar. Uma falha vira uma task própria, com o cenário que a reproduz.
- Mudar a suíte Pest ou trocar o banco dos testes.
- Provisionar ou administrar o banco de teste disponibilizado pelo usuário.

## Resultado

### Como foi executado

```bash
# variáveis carregadas de um arquivo fora do repositório, sem valores na linha de comando
docker compose exec -T -e CONCURRENCY_DB_DATABASE -e CONCURRENCY_DB_CONFIRM_WIPE \
    -e DB_HOST -e DB_PORT -e DB_USERNAME -e DB_PASSWORD api php tests/Concurrency/run.php
```

- **Harness:** dois processos filhos rodam os pontos de entrada reais (`ResidentService`, `medications:generate-schedule`, `PrescriptionWriteService`, `MedicationWriteService`, `MedicationAdministrationService`, `FacilityService`, `UserService`, `EmployeeService`, `WingService`). O que segura a trava roda a operação dentro de uma transação externa e só faz commit quando o processo principal manda, depois de registrar a espera do outro. O relógio da aplicação fica congelado em horários fixos de um dia próprio por rodada (a partir de 01/03/2030, fuso `America/Sao_Paulo`), e cada rodada usa registros novos.
- **Banco:** a conexão de escrita confere `SELECT DATABASE()` antes do `migrate:fresh` (`bootstrap.php`).
- **Saída:** código 0, `All concurrency checks passed.` Nenhuma rodada falhou ou ficou inconclusiva. Os cenários S1 a S5 de unidade do medicamento também passaram no mesmo banco.

### Servidor

| Item | Valor |
|---|---|
| Versão | `12.3.4-MariaDB-log` (hospedagem compartilhada) |
| Isolamento | `READ-COMMITTED` (global e nas sessões dos processos) |
| `innodb_snapshot_isolation` | 1 |
| `innodb_lock_wait_timeout` | 50 s |
| Views de espera do InnoDB | não legíveis: a conta não tem `PROCESS` |

**Evidência de espera sem `PROCESS`.** `INNODB_LOCK_WAITS`/`INNODB_TRX` exigem `PROCESS`. O harness usa então `information_schema.PROCESSLIST`, que mostra as sessões da própria conta. A rodada só conta com a espera quando, em duas leituras seguidas, a sessão que espera executa a mesma instrução `FOR UPDATE`/`LOCK IN SHARE MODE` na tabela e no id esperados há pelo menos 500 ms (estado `Statistics`), a sessão que segura está ociosa (`Sleep`) com a transação aberta e `Innodb_row_lock_current_waits` ≥ 1. O `INFO` traz os valores ligados, por isso o id da linha é conferido. Essa evidência não nomeia a sessão bloqueadora. A conclusão de que ela é a dona da trava vem de ser a única outra sessão da conta com transação aberta. Com `PROCESS` disponível, o harness usa as views do InnoDB, que nomeiam a sessão e a linha.

**Diferença em relação ao Compose e à CI.** A execução foi em MariaDB 12.3 com `READ-COMMITTED`. O Compose e a CI usam MariaDB 10.11 com `REPEATABLE-READ`. As travas por chave primária (`FOR UPDATE` e `LOCK IN SHARE MODE`), que decidem cada disputa, são as mesmas nos dois níveis. Em `REPEATABLE-READ` as leituras com trava por índice secundário também travam intervalos (gap locks), o que pode mudar em qual linha uma sessão espera, mas não a ordem das operações. A rodada em 10.11 com `REPEATABLE-READ` não foi feita. Ela pode ser repetida no Compose com o comando da seção [Banco](#banco).

### Por rodada

A = saída (770) ou fechamento (765). Ordem 1: A segura e B espera. Ordem 2: B segura e A espera. Tempo = espera observada antes do commit de quem segurava.

| Rodada | Ordem | Quem esperou, por qual trava | Tempo | Resultado |
|---|---|---|---|---|
| 1 Saída × geração | 1 | geração, `medications` | 501 ms | geração criou 0 doses; só a 18:00 administrada; prescrição encerrada |
| | 2 | saída, `medications` | 512 ms | geração criou 00:00, 06:00 e 12:00; a saída cancelou 12:00 (instante exato); 00:00 e 06:00 pendentes; 18:00 administrada preservada |
| 2 Saída × sincronização (edição da prescrição) | 1 | sincronização, `medications` | 528 ms | 0 doses criadas; prescrição encerrada |
| | 2 | saída, `medications` | 565 ms | sincronização criou 06:00 e 12:00; a saída cancelou 12:00 |
| 2 Saída × sincronização (edição do medicamento) | 1 | sincronização, `medications` | 571 ms | 0 doses criadas; prescrição encerrada |
| | 2 | saída, `medications` | 534 ms | sincronização criou 06:00 e 12:00; a saída cancelou 12:00 |
| 3 Saída × SOS | 1 | SOS, `medications` | 534 ms | SOS recusado com `PrnNotAllowed`; 0 doses; estoque 100 intacto |
| | 2 | saída, `medications` | 583 ms | 1 dose administrada; estoque 100 → 98 (uma quantidade de 2) |
| 4 Saída × cadastro de prescrição | 1 | cadastro, `medications` | 696 ms | cadastro recusado com `RESIDENT_DISCHARGED`; nenhuma prescrição nova |
| | 2 | saída, `medications` | 503 ms | a saída incluiu e encerrou a prescrição nova |
| 5 Recomeço | — | — | — | primeira descoberta `[M1]`; cadastro com M2 confirmado na pausa; 1 rollback; segunda descoberta `[M1, M2]`; as duas prescrições encerradas |
| 6 Fechamento × cadastro de residente | 1 | cadastro, `facilities` | 587 ms | cadastro recusado (unidade fechada); nenhum residente |
| | 2 | fechamento, `facilities` | 551 ms | residente ativo gravado; fechamento recusado com `FACILITY_IN_USE` |
| 6 Fechamento × reativação de residente | 1 | reativação, `facilities` | 665 ms | reativação recusada; residente continua com alta |
| | 2 | fechamento, `facilities` | 593 ms | residente ativo; `FACILITY_IN_USE` |
| 7 Fechamento × cadastro de funcionário | 1 | cadastro, `facilities` | 523 ms | recusado; nenhum funcionário |
| | 2 | fechamento, `facilities` | 634 ms | funcionário ativo; `FACILITY_IN_USE` |
| 7 Fechamento × reativação de funcionário | 1 | reativação, `employees` (o registro)¹ | 517 ms | recusada; funcionário continua inativo |
| | 2 | fechamento, `facilities` | 575 ms | funcionário ativo; `FACILITY_IN_USE` |
| 7 Fechamento × cadastro de usuário | 1 | cadastro, `facilities` | 631 ms | recusado; nenhum usuário |
| | 2 | fechamento, `facilities` | 614 ms | usuário ativo; `FACILITY_IN_USE` |
| 7 Fechamento × reativação de usuário | 1 | reativação, `users` (o registro)¹ | 614 ms | recusada; usuário continua inativo |
| | 2 | fechamento, `facilities` | 537 ms | usuário ativo; `FACILITY_IN_USE` |
| 8 Fechamento × movimentação de usuário | 1 | movimentação, `facilities` | 605 ms | recusada; usuário segue na unidade de origem |
| | 2 | fechamento, `facilities` | 522 ms | usuário na unidade; `FACILITY_IN_USE` |
| 8 Fechamento × movimentação de funcionário | 1 | movimentação, `facilities` | 604 ms | recusada; funcionário segue na unidade de origem |
| | 2 | fechamento, `facilities` | 546 ms | funcionário na unidade; `FACILITY_IN_USE` |
| 9 Fechamento × criação de ala | 1 | criação, `facilities` | 582 ms | criação recusada; nenhuma ala |
| | 2 | fechamento, `facilities` | 564 ms | as duas concluíram; a ala ficou na unidade fechada |
| 9 Fechamento × vínculo de ala | 1 | vínculo, `facilities` | 515 ms | vínculo recusado (unidade fora da lista operacional); ala sem unidade |
| | 2 | fechamento, `facilities` | 602 ms | as duas concluíram; a ala ficou vinculada à unidade fechada |

¹ Na reativação de funcionário e de usuário, o serviço trava o próprio registro antes da unidade (`WingAssignment::lockForUpdate` e `UserService::update`). A conferência de vínculos ativos do fechamento lê com `LOCK IN SHARE MODE` os funcionários e usuários da unidade, o que inclui o registro inativo. A reativação espera então na linha do registro, e não na da unidade. O efeito é o mesmo: ela só segue depois do commit do fechamento e é recusada. A primeira execução marcou essas duas rodadas como inconclusivas, porque esperava a trava em `facilities`. A trava esperada dessas duas rodadas passou a ser o registro, declarada no harness (`waits_while_closing`).

**Observação:** o cenário 3 citava "409 na API" para `PrnNotAllowed`, mas a exceção responde 422 (`app/Exceptions/PrnNotAllowed.php`). O texto foi corrigido para 422. O harness confere a classe da exceção, e o código não foi alterado.

## Critérios de aceite

- [x] O harness confirma o banco descartável na conexão de escrita antes de executar `migrate:fresh`.
- [x] Os cenários 1 a 4 e 6 a 9 foram verificados em MariaDB nas duas ordens, com as variantes descritas e evidência de espera pela trava em cada rodada. O cenário 5 foi verificado na sequência de descoberta, commit concorrente e retomada, com evidência do rollback e da nova descoberta. A evidência de espera veio do `PROCESSLIST` (conta sem `PROCESS`), ver [Servidor](#servidor).
- [x] A saída do harness, a versão do MariaDB, o nível de isolamento e o resultado por ordem e variante estão registrados nesta task. Nenhuma falha de concorrência, e nenhuma rodada inconclusiva na execução final.
- [x] Os critérios em aberto das TASK-765 e TASK-770 foram atualizados.
- [x] Nenhuma credencial foi commitada.
- [x] Pest (1852 testes) e Pint passam.
