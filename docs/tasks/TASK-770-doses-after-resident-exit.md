# TASK-770 — Doses geradas para residente que saiu

**Status:** Planejada, pronta para implementar. Especificação revista duas vezes em 05/12 depois dos reviews. Decisões tomadas em 05/12: 1A, 2A, 3B, 3.1A, 4A e 5 (com 2A).\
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

## Critérios de aceite

- [ ] Depois da saída, nenhum caminho cria dose nova para o residente: geração, comando, sincronização, SOS, cadastro de prescrição e reativação pela edição (409 `RESIDENT_DISCHARGED` nos dois últimos).
- [ ] As doses `pending`/`late` a partir do instante da saída ficam canceladas. As anteriores e as administradas não mudam.
- [ ] Checagem de dose da agenda, três casos distintos:
  - dose programada **antes** da saída, checada depois dela: permitida, com uma única baixa no estoque;
  - dose programada **depois** da saída, cancelada pela saída antes da checagem: a checagem é recusada (a transição a partir de `cancelled` não existe) e não há baixa;
  - dose **já administrada** quando a saída é registrada: ela e a baixa são preservadas.
- [ ] Cadastro de prescrição simultâneo à saída: ou a saída encerra a prescrição nova, ou o cadastro é recusado. Nunca fica prescrição ativa para residente saído.
- [ ] A Agenda mostra as canceladas, e a Adesão e o CSV corrigem a taxa (decisão 4).
- [ ] Uma saída simultânea a uma geração, sincronização ou administração SOS não deixa dose nova depois da saída nem baixa dupla no estoque.
- [ ] Saída no mesmo dia da admissão aceita; `discharge_date` enviado pelo cliente com status de saída responde 422.
- [ ] Na volta, nada é gerado até a equipe cadastrar prescrições novas, que seguem a regra atual de geração (decisão 5).
- [ ] Testes de política, auditoria e isolamento entre unidades.
- [ ] Pest, Pint, Vitest, lint e build passam.
