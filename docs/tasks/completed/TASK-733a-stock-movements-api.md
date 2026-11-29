# TASK-733a — API: histórico de movimentações de estoque

**Status:** Concluída (mergeada na `develop`, `f0ee9b9`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-733a-stock-movements-api`\
**Depende de:** nada.\
**Referências:** `MedicationStockService` (`addEntry`, `createWithInitialStock`, `applyEntry`, `validateAdjustment`, `deduct`), `MedicationWriteService::update` e `assertUnitCanChange`, `MedicationAdministrationService` (`changeStatus` e `administerPrn`), `docs/modules/reports.md` (limitação "Sem tabela de movimentação de estoque"), `deploy/api/deploy.sh` (modo de manutenção), [TASK-717](TASK-717-stock-entry-atomic-delta.md), [TASK-733b](TASK-733b-stock-movements-report-api.md) (relatório), [TASK-733c](TASK-733c-stock-movements-report-web.md) (tela).

## Contexto

O saldo do medicamento (`medications.stock_quantity`) é o único registro de estoque:

- **Entrada de estoque:** soma a quantidade ao saldo e grava por cima o lote, a validade e o armário do medicamento. A quantidade recebida não fica guardada, e o lote anterior se perde.
- **Baixa na administração:** só diminui o saldo. Ela nunca deixa o saldo negativo e nunca bloqueia a dose: com dose de 3 e saldo de 2, a dose é administrada e o sistema baixa 2.
- **Ajuste manual** (edição do medicamento): grava o saldo novo por cima do anterior.
- **Auditoria:** guarda quem alterou o medicamento e quando (`RecordModified`, ação `update`), mas não guarda a quantidade.

Por isso não dá para saber quanto entrou no mês, conciliar o saldo nem dizer de que lote veio uma entrada antiga. Esta task cria o histórico. O relatório vem na TASK-733b, e a tela na TASK-733c.

## Escopo

### Tabela `medication_stock_movements`

Um registro por alteração de saldo, gravado **na mesma transação** da alteração. O registro só é criado, nunca é editado nem excluído: sem rota de escrita, sem `SoftDeletes`.

O movimento é **autossuficiente para o relatório**. Ele guarda uma cópia dos nomes vigentes no momento da alteração (medicamento, dosagem, autor, armário e residente), além dos IDs. Os IDs servem para filtrar e agrupar. Os nomes gravados são o que o relatório mostra, mesmo que o cadastro seja renomeado ou excluído depois. Nada no histórico depende do cadastro atual para ser exibido.

| Coluna | Conteúdo |
|---|---|
| `facility_id` | Instituição do medicamento (para o isolamento e o índice do relatório). |
| `medication_id` | ID do medicamento, para filtrar e agrupar. Sem chave estrangeira com `cascade`: o movimento não depende do cadastro existir. |
| `medication_name`, `medication_dosage` | Nome e dosagem do medicamento no momento do movimento. |
| `type` | Enum `StockMovementType`: `opening_balance`, `entry`, `initial_entry`, `adjustment`, `dose_deduction`, `unit_change`. |
| `quantity_before` | Saldo antes. |
| `quantity_change` | Variação com sinal (positiva na entrada, negativa na baixa). É a quantidade **efetivamente** aplicada. |
| `quantity_after` | Saldo depois. |
| `requested_quantity` | Só em `dose_deduction`: a quantidade da dose. Mostra quando o saldo não cobriu a dose. |
| `stock_unit` | Unidade vigente no movimento. Em `unit_change`, a unidade nova. |
| `previous_stock_unit` | Só em `unit_change`: a unidade anterior. |
| `lot_number`, `expiration_date` | Só nas entradas (`entry` e `initial_entry`): o lote e a validade **daquele recebimento**, sempre preenchidos (obrigatórios nas duas rotas, ver "Lote e validade obrigatórios"). Nulos nos outros tipos. |
| `storage_location_id`, `storage_location_name` | Só nas entradas: o ID e o nome do armário efetivo daquele recebimento (o que ficou gravado no medicamento depois da entrada: o enviado ou, se omitido, o atual, que a validação já garante ser ativo). Nulos nos outros tipos. |
| `medication_schedule_id`, `resident_name` | Só em `dose_deduction`: o ID da dose que causou a baixa e o nome do residente da dose. |
| `user_id`, `user_name` | ID e nome do usuário autenticado que fez a alteração. Nulos no `opening_balance`. |
| `created_at` | Data e hora da alteração. Sem `updated_at`. |

Os nomes copiados são texto simples, com o mesmo tamanho máximo das colunas de origem. Nas entradas, a quantidade fica em `quantity_change`, a unidade em `stock_unit` e a data e hora em `created_at`.

Índices: `(facility_id, created_at)` e `(medication_id, created_at)`. Valores do enum em inglês. As quantidades usam o mesmo tipo decimal de `stock_quantity`, e os cálculos usam `DecimalQuantity`.

### Lote e validade obrigatórios

Todo recebimento tem lote e validade: eles vêm impressos em toda embalagem de medicamento. A tela "Registrar entrada de estoque" e o cadastro com estoque inicial (TASK-730a) já exigem os dois, mas a API da entrada avulsa ainda os aceita omitidos ou `null`.

- `StoreStockEntryRequest` (`POST /api/medications/{id}/stock-entries`): `lot_number` passa a `required`, `string`, `max:100`, e `expiration_date` passa a `required`, `date`, com as mesmas regras do cadastro com estoque inicial (`StoreMedicationRequest`). Omitir ou enviar `null` devolve 422.
- O armário continua com a regra atual (obrigatório quando o armário atual do medicamento não é utilizável).
- Mensagens de validação em inglês (as padrão do Laravel para `required`). A tela valida os dois campos antes de enviar, então esse 422 só aparece para quem chama a API diretamente. Mesmo assim, conferir se `translateValidationMessage` (`web/src/shared/errors.ts`) traduz essas mensagens e acrescentar a tradução se faltar.
- A tela já envia os dois campos, então não muda.
- O cadastro do medicamento sem estoque continua permitindo lote e validade vazios: um medicamento cadastrado com saldo 0 ainda não recebeu nenhuma embalagem.

### Onde gravar

O serviço de estoque grava todos os movimentos, num método só, chamado dentro da transação e com o medicamento já travado (a ordem de travas do módulo não muda).

| Rota | Tipo |
|---|---|
| `POST /api/medications/{id}/stock-entries` (`addEntry`) | `entry` |
| Cadastro com estoque inicial (`createWithInitialStock`) | `initial_entry`, só quando a quantidade é maior que 0 |
| Edição do medicamento com `stock_quantity` diferente do atual (`validateAdjustment` + `MedicationWriteService::update`) | `adjustment` |
| Administração da dose agendada (`changeStatus` para `administered`) | `dose_deduction` |
| Dose avulsa SOS (`administerPrn`) | `dose_deduction` |
| Troca de `stock_unit` na edição | `unit_change` |

Regras:

- **Baixa por dose:** grava o movimento sempre que a dose tem `dose_quantity` maior que 0, inclusive quando o saldo já era 0 (`quantity_change` 0 e `requested_quantity` com a dose). `requested_quantity` é sempre positivo; `quantity_change` é negativo ou 0. Exemplo: dose de 3 com saldo 2 grava `quantity_before` 2, `quantity_change` −2, `quantity_after` 0 e `requested_quantity` 3. Assim a falta de estoque aparece no histórico. Dose sem `dose_quantity` não gera movimento, porque não baixa nada. O lote consumido não é registrado: o cadastro do medicamento tem um lote só e não diz de qual lote saiu a dose.
- **Ajuste sem mudança** (saldo igual ao atual) não gera movimento, como hoje não altera o saldo.
- **Troca de unidade:** hoje é permitida quando não há prescrição nem dose aberta com `dose_quantity` (`assertUnitCanChange`). Ela não muda o número do saldo, só o que ele significa. Para nunca somar comprimidos com mililitros:
  - todo movimento guarda a unidade vigente;
  - a troca gera um movimento `unit_change` com variação 0, a unidade anterior e a nova;
  - os totais do relatório (TASK-733b) são agrupados por medicamento **e unidade**.

  Se a edição trocar a unidade e o saldo juntos, grava primeiro `unit_change` e depois `adjustment` na unidade nova.
- O movimento usa o saldo lido da linha travada, nunca o valor enviado pelo cliente.
- Os nomes copiados vêm do banco, dentro da transação: o medicamento da linha travada, o usuário autenticado, o armário efetivo da entrada e o residente da dose. Nunca vêm do payload.
- Nenhum evento de auditoria novo: os `RecordModified` atuais continuam como estão, e o movimento é o detalhe que faltava.
- **Tudo ou nada:** se a gravação do movimento falhar, a transação inteira é desfeita: o saldo, o lote, a validade e o armário do medicamento, e, na administração, o status da dose (agendada) ou a dose criada (SOS). Nenhum evento `RecordModified` é disparado, porque eles só saem depois do commit.

### Saldo inicial (migration de dados)

- A tabela e o saldo inicial ficam em **migrations separadas**: a criação da tabela (DDL, que no MySQL faz commit implícito) e, depois, a migration de dados.
- A migration de dados grava um `opening_balance` para cada medicamento não excluído: `quantity_before` 0, `quantity_change` e `quantity_after` iguais ao saldo atual, unidade, nome e dosagem do medicamento no horário de corte, autor vazio (`user_id` e `user_name` nulos), e o **mesmo `created_at` para todos**.
- **Corte consistente:** numa única transação, a migration primeiro trava os medicamentos não excluídos (`lockForUpdate`, em ordem de `id`, a mesma ordem de travas do módulo). Isso espera terminar qualquer escrita de estoque ainda em curso. Só então lê o horário de corte e os saldos, e grava os registros.
- **Retomada sem duplicar:** a migration só grava `opening_balance` para medicamentos que ainda não têm um. Se ela falhar no meio, a transação é desfeita, e uma nova execução grava todos uma única vez. Rodar de novo depois de concluída não grava nada.
- Medicamentos com saldo 0 também ganham o registro. É ele que marca o início do histórico de cada medicamento.
- Medicamentos cadastrados depois do deploy não ganham `opening_balance`: o histórico deles começa com `initial_entry` (ou sem movimento, se nasceram com saldo 0). Uma instituição criada depois do deploy, portanto, não tem nenhum `opening_balance` (ver o marco do histórico na TASK-733b).
- O saldo inicial representa o que o sistema registrava no horário de corte. Entradas antigas não são reconstruídas.

### Deploy (`deploy/api/deploy.sh`)

- Hoje o script continua mesmo quando `artisan down` falha (`|| true`). Mudar para que, com a aplicação já instalada (`vendor/autoload.php` presente), uma falha do `down` **aborte o deploy** antes do rsync e das migrations, com uma mensagem clara. Na primeira instalação (sem `vendor/`), o comportamento atual continua.
- Com a API em manutenção, nenhuma requisição nova escreve estoque. O worker da fila (`queue:work` no cron, sem `--force`) e o agendador não rodam em modo de manutenção. Confirmar que nenhuma tarefa agendada usa `evenInMaintenanceMode`.
- As requisições que já estavam em curso quando o `down` entrou são esperadas pela trava da migration (ver "Corte consistente").
- Se a migration falhar, o script para com a API ainda em manutenção (`set -euo pipefail`). A retomada é rodar o deploy de novo, e a migration de dados não duplica registros.
- Documentar o passo no roteiro de deploy da Hostinger.

### Model

- `MedicationStockMovement` com casts (enum, decimais, datas). Pode ter relações por conveniência, mas nenhuma leitura do histórico depende delas para exibir nomes.
- `Medication::stockMovements()`.
- Esta task não altera `docs/modules/reports.md`: a limitação "Sem tabela de movimentação de estoque" só muda quando o relatório existir (TASK-733b).
- Sem endpoint nesta task: a leitura é a TASK-733b.

## Testes (Pest)

- Cada rota da tabela "Onde gravar" cria exatamente um movimento com tipo, saldo antes, variação, saldo depois, unidade, autor e data corretos.
- Entrada: o movimento guarda o lote, a validade e o ID e o nome do armário efetivo, e uma segunda entrada com outro lote não altera o movimento da primeira.
- Entrada avulsa com lote ou validade omitidos, `null` ou vazios: 422, sem alterar saldo nem gravar movimento. O teste atual "preserves metadata when omitted and applies supplied metadata" (`MedicationStockEntryTest`) muda: omitir lote ou validade passa a ser recusado. Os outros testes que enviam entradas sem esses campos passam a enviá-los.
- Armário omitido (com o atual utilizável): o movimento grava o armário atual do medicamento.
- Todo movimento guarda o nome e a dosagem do medicamento e o ID e o nome do usuário autenticado; a baixa guarda o ID da dose e o nome do residente.
- Renomear o usuário, o medicamento e o armário depois de uma entrada, e excluir logicamente o medicamento, não altera nenhum campo do movimento gravado.
- Baixa: dose de 3 com saldo 2 grava `quantity_before` 2, `quantity_change` −2, `quantity_after` 0 e `requested_quantity` 3; saldo 0 grava variação 0; dose sem quantidade não grava nada; o movimento aponta para a dose.
- Dose avulsa SOS grava a baixa vinculada à dose criada.
- Ajuste para o mesmo saldo não grava; ajuste para mais e para menos grava a variação com sinal.
- Troca de unidade grava `unit_change` com as duas unidades; unidade e saldo juntos gravam os dois movimentos na ordem.
- Falha na operação (por exemplo, 422 de medicamento descontinuado, 409 de saldo desatualizado ou de unidade trocada) não deixa movimento.
- Falha na gravação do movimento (simulada, por exemplo, com um listener de `creating` que lança exceção): a entrada não muda saldo, lote, validade nem armário; a dose agendada continua no status anterior; a dose SOS não é criada; nenhum `RecordModified` é disparado.
- `facility_id` do movimento é sempre o do medicamento.
- Migration: um `opening_balance` por medicamento não excluído, todos com o mesmo `created_at`, saldos, unidades, nomes e dosagens iguais aos do medicamento, e autor vazio; excluídos ficam de fora.
- Migration rodada duas vezes, e rodada com parte dos medicamentos já com `opening_balance`: cada medicamento termina com exatamente um.
- A trava do corte em si (espera de escritas em curso) não é reproduzível no SQLite dos testes; documentar isso no PR, como na TASK-731a.
- Os eventos `RecordModified` atuais continuam disparados (`Event::fake()` + `assertDispatched`).
- Os testes existentes de estoque, de administração e de concorrência continuam passando.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Toda alteração de saldo, nas seis rotas, grava um movimento na mesma transação.
- [ ] O histórico guarda a quantidade efetivamente movimentada, o saldo antes e depois, a unidade, o autor e a data.
- [ ] Lote e validade são obrigatórios em toda entrada de estoque, na entrada avulsa e no cadastro com estoque inicial.
- [ ] Cada entrada guarda a quantidade, a unidade, a data e hora, o lote, a validade e o ID e o nome do armário daquele recebimento.
- [ ] Todo movimento guarda o nome e a dosagem do medicamento e o ID e o nome do autor. Depois de uma entrada, renomear o usuário, o medicamento e o armário não muda o que o movimento gravou.
- [ ] A baixa aponta para a dose e mostra quando o saldo não cobriu a dose.
- [ ] Uma troca de unidade fica registrada e nunca mistura unidades no mesmo total.
- [ ] Se a gravação do movimento falhar, nada da operação fica gravado (saldo, dados da entrada, dose).
- [ ] Cada medicamento existente no deploy tem exatamente um saldo inicial, no mesmo horário de corte, mesmo que a migration seja retomada.
- [ ] O deploy aborta se não conseguir colocar a API em manutenção, e o corte espera as escritas em curso.
- [ ] Deploy na Hostinger com `deploy/api/deploy.sh`, com a API em manutenção durante a migration.

## Fora do escopo

- Endpoint de leitura, relatório e exportação (TASK-733b).
- Tela (TASK-733c).
- Reconstruir entradas e baixas anteriores ao deploy.
- Saldo por lote, lote consumido na baixa e FEFO.
- Valor oficial para medicamentos controlados (ver TASK-733b).
- Transferência entre armários como movimento: a realocação (TASK-731a) não muda saldo.
