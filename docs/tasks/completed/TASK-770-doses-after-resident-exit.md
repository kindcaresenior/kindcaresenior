# TASK-770 — Doses geradas para residente que saiu

**Status:** Concluída (na `develop`, `bae57c2`). Concorrência conferida em MariaDB pela [TASK-772](../TASK-772-mariadb-concurrency-check.md).\
**Branch:** `fix/TASK-770-doses-after-resident-exit`\
**Prioridade:** alta. A agenda e a Adesão à Medicação ficam erradas em qualquer unidade.\
**Origem:** review da [TASK-765](TASK-765-facility-delete-protection.md) (05/12/2026). A 765 resolveu só o caso da unidade fechada (decisão A1).

## Problema

Um residente que teve alta, foi transferido para fora do sistema ou faleceu continua recebendo doses enquanto a prescrição dele estiver ativa.

Registrar a saída não encerra as prescrições, e nenhum caminho que cria ou registra doses considera o status do residente.

## Caminhos que criam ou registram doses hoje

| Caminho | Onde | Confere hoje |
|---|---|---|
| Geração diária e comando `medications:generate-schedule --date=` | `MedicationScheduleGenerator::generateForDate()` | Prescrição ativa, medicamento ativo, vigência e unidade fechada (TASK-765) |
| Criar, editar, suspender ou reativar prescrição | `PrescriptionWriteService` → `syncForPrescription()` → `appliesOn()` | Prescrição ativa, medicamento ativo e vigência. Cria doses no próprio dia. |
| Mudar o status de um medicamento | `MedicationWriteService` → `syncForMedication()` → `syncForPrescription()` | O mesmo |
| Administração "se necessário" (SOS) | `MedicationAdministrationService::administerPrn()` | Prescrição SOS ativa. Cria a dose já administrada e dá baixa no estoque. |
| Checar uma dose da agenda | `MedicationAdministrationService::changeStatus()` | Transição `pending`/`late` → `administered`/`cancelled` |
| Marcar atrasadas | `MarkOverdueMedicationSchedulesJob` | Dose pendente que passou do horário |
| Cadastrar prescrição | `PrescriptionWriteService::create()` | Trava o medicamento, confere se ele está ativo e é da unidade do residente, cria e sincroniza. A política confere papel e unidade, não o status do residente. |
| Reativar prescrição pela edição | `PrescriptionWriteService::update()` | Aceita `status: active` em qualquer prescrição, inclusive encerrada, e sincroniza. |

Nenhum desses caminhos olha `residents.status`.

Os quatro primeiros exigem **prescrição ativa**. Todos os caminhos de escrita travam primeiro o medicamento (`MedicationLockCoordinator`, em ordem de ID) e depois a prescrição ou a dose. Essa ordem pesa na decisão 2.

## Outros pontos do código que pesam nas decisões

- **Data de saída:** `discharge_date` é uma data sem hora e opcional. A API aceita mudar o status sem enviá-la (`UpdateResidentRequest`). `ResidentService` exige que ela seja **posterior** ao dia da admissão: uma saída no mesmo dia da entrada é recusada.
- **Dose cancelada:** `cancelled` é um estado final. `canTransition()` só permite sair de `pending` ou `late`.
- **Agenda:** aceita e mostra doses canceladas.
- **Adesão e CSV:** mostram a contagem de canceladas e as tiram do denominador (`administradas / (programadas − canceladas)`).
- **Horário repetido:** o índice único `(prescription_id, scheduled_at)` impede recriar um horário que já existe, mesmo cancelado. `createScheduleIfAbsent()` devolve `false` nesse caso.

## Decisões

**Escolhidas pelo responsável (05/12/2026):** 1A, 2A, 3B, 3.1A, 4A e a regra de volta da decisão 5 que acompanha a 2A. As tabelas abaixo ficam como registro das alternativas.

### 1. Quais status contam como saída

| Opção | Consequência |
|---|---|
| **A (recomendada)** Alta, transferência externa e óbito (`discharged`, `transferred`, `deceased`) | São as saídas definitivas, que já liberam leito e ala. Não depende de decisão clínica. |
| **B** Também licença e hospitalização | A volta é esperada, e mexe na rotina clínica. Precisa da equipe de enfermagem. |
| **C** Também pré-admissão | Prescrições cadastradas antes da entrada não gerariam doses até a admissão. |

### 2. Como bloquear todos os caminhos

| Opção | Consequência |
|---|---|
| **A (recomendada, mudou depois do review)** Encerrar (`closed`) as prescrições ativas e suspensas na mesma transação da saída, e recusar cadastrar ou reativar prescrição enquanto o residente estiver em status de saída | Fecha a geração diária, o comando, a sincronização e a administração SOS, porque todos exigem prescrição ativa. Auditoria com `RecordModified`. Na volta, a equipe cadastra prescrições novas (decisão 5). |
| **B** Manter as prescrições e conferir o status do residente em cada caminho | Exige a checagem na geração, na sincronização (fora de `appliesOn()`, para não apagar doses), no SOS e no comando, cada uma sob trava e com teste de concorrência. Mais pontos para errar. |

**Doses já administradas nunca mudam**, em nenhuma opção.

**Regras da opção 2A:**

- **Cadastro e reativação recusados:** cadastrar uma prescrição, ou mudar uma para `active`, com o residente em status de saída responde 409 (`RESIDENT_DISCHARGED`, mensagem em inglês, traduzida na tela). Uma prescrição encerrada pela saída não volta a `active` nem depois da volta do residente (decisão 5).
- **Ponto de encontro das corridas: a linha do residente.**
  - A saída trava os medicamentos das prescrições do residente (coordenador, em ordem de ID) e depois a linha do residente (`lockForUpdate`). Se, depois de travar, aparecer uma prescrição com outro medicamento, a saída recomeça, como o coordenador já faz.
  - O cadastro, a edição, o SOS e a checagem da agenda mantêm as travas atuais e, por último, leem a linha do residente com trava compartilhada e conferem o status.
  - A ordem é a mesma em todos (medicamento → prescrição ou dose → residente), então não há impasse. Quem chega depois da saída encontra o residente saído e para. Uma saída que chega depois encontra a prescrição nova e a encerra.

### 3. Que horário vale como saída

| Opção | Consequência |
|---|---|
| **A** O instante em que a saída é gravada (servidor, UTC) | Simples e verificável, sem campo novo. Se uma alta das 14h for registrada às 18h, as doses entre 14h e 18h que já ficaram atrasadas continuam atrasadas e contam como não dadas. |
| **B (recomendada)** O instante efetivo da saída, informado com data e hora (campo novo `discharged_at`, no fuso do sistema, gravado em UTC) | Corrige o caso das 14h. Exige o campo na tela de saída. Ele é obrigatório ao mudar para um status de saída, não pode estar no futuro nem antes do início do dia da admissão. `discharge_date` passa a ser derivado dele (o dia no fuso do sistema). |

**3.1 — Saída no mesmo dia da admissão e `discharge_date` enviado pelo cliente (só na opção B):**

| Opção | Consequência |
|---|---|
| **A (recomendada)** Aceitar a saída no mesmo dia da admissão. A regra passa a ser `discharge_date` **igual ou posterior** à admissão. O cliente não envia mais `discharge_date`: enviado com `discharged_at`, ou sozinho junto de um status de saída, responde 422. | Uma única fonte para a data, sem conflito entre os dois campos. Uma alta horas depois da entrada passa a ser aceita. |
| **B** Manter a regra atual (`discharge_date` posterior à admissão) e ignorar o `discharge_date` do cliente | Continua recusando a saída no mesmo dia da entrada, mesmo com o horário informado. |

**Regras, em qualquer opção:**

- **Antes da saída:** a dose com `scheduled_at` anterior ao instante da saída pertence ao período em que a pessoa estava na casa. Ela não muda e ainda pode ser checada (administrada ou cancelada) depois da saída, porque o registro pode chegar atrasado. Essa checagem não depende da prescrição estar ativa.
- **No instante da saída e depois:** a dose com `scheduled_at` igual ou posterior ao instante, ainda `pending` ou `late`, passa a `cancelled`.
- **Saída retroativa (só na opção B):** vale o instante informado, inclusive para as doses que já viraram atrasadas.
- **Saídas registradas antes desta task:** não são corrigidas. Não há conversão de dados: o banco de teste pode ser recriado.

### 4. Como as doses canceladas aparecem

| Opção | Consequência |
|---|---|
| **A (recomendada)** Manter o contrato atual | A Agenda mostra a dose como cancelada. A Adesão e o CSV mantêm a contagem de canceladas e corrigem a taxa, porque elas saem do denominador. Fica claro o que foi cancelado. |
| **B** Esconder da Agenda as doses canceladas pela saída | Muda a resposta da Agenda e a tela, e precisa marcar o motivo do cancelamento. |

A opção de deixar as doses pendentes, que viravam atrasadas, foi descartada: mantém doses indevidas nos indicadores.

### 5. Volta do residente

**Com a decisão 2A:** as prescrições estão encerradas e não são reabertas. Nada é gerado até a equipe cadastrar prescrições novas. A conferência pela equipe é, portanto, condição para retomar.

Uma prescrição nova tem outro ID, então o índice único não esbarra nos horários cancelados da antiga. Ela segue a regra atual: a sincronização cria as doses que ainda estão por vir no próprio dia.

**Com a decisão 2B:** definir se a volta no mesmo dia retoma na hora (pela sincronização) ou só no dia seguinte. Um horário já cancelado não volta: o índice único impede recriá-lo, e `cancelled` é final.

## Escopo

- **API:**
  - Na gravação da saída (`ResidentService::update()`), na mesma transação:
    - validar o instante da saída (decisão 3);
    - travar medicamentos e residente na ordem da decisão 2 e encerrar as prescrições;
    - cancelar as doses `pending`/`late` a partir do instante (decisão 3).
  - Cadastro, edição, SOS e checagem conferem o status do residente sob trava compartilhada.
  - Cadastro e reativação recusados com 409 `RESIDENT_DISCHARGED`.
  - Auditoria com os eventos existentes.
  - Não mudar a Agenda nem a Adesão (decisão 4A).
- **Web:** campo de data e hora da saída (3B). Mensagem para `RESIDENT_DISCHARGED` no catálogo de erros. Aviso antes de confirmar: "As prescrições serão encerradas e as doses a partir da saída serão canceladas." Textos em pt-BR e en, e o guia.
- **Testes:**
  - cada caminho da tabela recusa ou não cria dose depois da saída: geração, comando com `--date`, sincronização por prescrição e por medicamento, SOS, cadastro e reativação;
  - os três casos de checagem dos critérios de aceite;
  - saída no mesmo dia da admissão e `discharge_date` enviado pelo cliente (3.1);
  - doses antes, no instante exato e depois da saída;
  - saída retroativa (3B);
  - dose administrada preservada;
  - saída simultânea à geração e à checagem, com uma única baixa no estoque (`tests/RealTransactions` ou conferência registrada em MariaDB);
  - volta no mesmo dia e no dia seguinte;
  - política, auditoria (`Event::fake()` + `assertDispatched`) e isolamento entre unidades.

**Fora do escopo:** transferência entre unidades (TASK-769) e doses de unidade fechada, já tratadas na TASK-765.

## Implementação (05/12/2026)

**API:**
- **Campo novo:** `residents.discharged_at`, em UTC.
  - A resposta devolve o campo no fuso do sistema. Os 16 primeiros caracteres são o valor do campo da tela.
  - Um valor sem fuso é lido no fuso do sistema.
  - `discharge_date` passa a ser o dia dele no fuso do sistema, e o cliente não envia mais `discharge_date` (422).
  - A volta do residente, ou salvar um residente que não saiu, limpa os dois.
- **Saída (`ResidentService::update()`):** na mesma transação, encerra as prescrições ativas e suspensas e cancela as doses `pending`/`late` com horário igual ou posterior à saída. Auditoria com `RecordModified`.
  - Uma correção do momento cancela a partir do novo momento. Uma dose cancelada não volta.
- **Travas:** `MedicationLockCoordinator::withResidentExit()` trava, em ordem, os medicamentos, as prescrições, as doses e, por último, o residente.
  - Se aparecer uma prescrição ou dose com outro medicamento entre a descoberta e a trava, a saída recomeça.
  - O cadastro e a reativação de prescrição leem o residente com trava compartilhada depois das próprias travas e respondem 409 `RESIDENT_DISCHARGED`.
  - Não foi preciso mexer no SOS nem na checagem da agenda: a prescrição encerrada e a dose cancelada já os recusam sob a trava do medicamento, que a saída também segura.
- **Admissão padrão:** passou a ser o dia no fuso do sistema. Antes era o dia em UTC, e uma saída à noite no mesmo dia da entrada era recusada como anterior à admissão. Encontrado na conferência no navegador.

**Web:**
- No formulário do residente, o campo "Data e hora da saída" aparece só para "Alta / Demitido", "Transferido" e "Óbito".
  - Ele é obrigatório e aceita o dia da admissão.
  - Um aviso diz que as prescrições serão encerradas e as doses a partir da saída serão canceladas.
  - Saiu o campo "Data de alta" e o aviso da alta antiga.
- Mensagem para `RESIDENT_DISCHARGED` no catálogo de erros, em pt-BR e en, e dica no guia do residente.

**Testes:**
- `tests/Feature/ResidentExitTest.php`:
  - saída registrada depois do fato, para os três status;
  - auditoria;
  - cada caminho que cria dose;
  - cadastro e reativação recusados;
  - os três casos de checagem;
  - volta no mesmo dia;
  - correção do momento;
  - permissão e isolamento entre unidades;
  - recomeço da trava.
- Datas em `ResidentApiTest` e no formulário (`ResidentFormView.test.ts`).
- Conferido no navegador a 1280 e 360 px.

**Conferência em MariaDB (TASK-772, 07/12/2026):**
- Feita com o harness `api/tests/Concurrency/run.php` em MariaDB 12.3.4 com `READ-COMMITTED`: saída contra geração, sincronização (edição da prescrição e do medicamento), SOS e cadastro de prescrição, nas duas ordens, e o recomeço com outro medicamento entre a descoberta e a trava. Todas as rodadas passaram. Resultado por rodada na [TASK-772](../TASK-772-mariadb-concurrency-check.md#resultado).

**Decisão 6 — reabrir prescrição encerrada (escolhida: A, 05/12/2026):**
- `closed` passou a ser final para todas as prescrições, como `cancelled` nas doses.
- Mudar o status de uma prescrição encerrada responde 409 `PRESCRIPTION_CLOSED`, com mensagem traduzida na tela. A recusa vale com ou sem saída do residente.
- Reenviar `closed` ou editar outros campos continua permitido.
- A alternativa descartada (B) era marcar com uma coluna nova só as prescrições encerradas pela saída.
- Testes em `ResidentExitTest` e `PrescriptionApiTest`.

## Critérios de aceite

- [x] Depois da saída, nenhum caminho cria dose nova para o residente: geração, comando, sincronização, SOS, cadastro de prescrição e reativação pela edição (409 `RESIDENT_DISCHARGED` nos dois últimos).
- [x] As doses `pending`/`late` a partir do instante da saída ficam canceladas. As anteriores e as administradas não mudam.
- [x] Checagem de dose da agenda, três casos distintos:
  - dose programada **antes** da saída, checada depois dela: permitida, com uma única baixa no estoque;
  - dose programada **depois** da saída, cancelada pela saída antes da checagem: a checagem é recusada (a transição a partir de `cancelled` não existe) e não há baixa;
  - dose **já administrada** quando a saída é registrada: ela e a baixa são preservadas.
- [x] Cadastro de prescrição simultâneo à saída: ou a saída encerra a prescrição nova, ou o cadastro é recusado. Nunca fica prescrição ativa para residente saído.
- [x] A Agenda mostra as canceladas, e a Adesão e o CSV corrigem a taxa (decisão 4).
- [x] Uma saída simultânea a uma geração, sincronização ou administração SOS não deixa dose nova depois da saída nem baixa dupla no estoque. Conferido em MariaDB nas duas ordens ([TASK-772](../TASK-772-mariadb-concurrency-check.md#resultado)).
- [x] Saída no mesmo dia da admissão aceita; `discharge_date` enviado pelo cliente com status de saída responde 422.
- [x] Na volta, nada é gerado até a equipe cadastrar prescrições novas, que seguem a regra atual de geração (decisão 5).
- [x] Testes de política, auditoria e isolamento entre unidades.
- [x] Pest, Pint, Vitest, lint e build passam.
