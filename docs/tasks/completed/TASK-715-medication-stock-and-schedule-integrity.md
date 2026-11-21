## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 + TypeScript, em `web/` (esta tarefa é **somente backend**; o campo novo no formulário de prescrição e o tratamento das novas respostas ficam na **TASK-716**, que só começa depois desta estar mergeada: **API primeiro, frontend depois**)

Respeite estritamente o `AGENTS.md`, em especial:

* código, mensagens, comentários e valores de enum da API **somente em inglês**;
* controllers finos (Request → Service → Resource); a lógica nova vai em service;
* tarefas que tocam `Medication*` **exigem** testes de Policy e verificação de auditoria (`RecordAccessed`/`RecordModified` com `Event::fake()` + `assertDispatched`); não crie classes de evento novas;
* `facility_id` nunca vem do payload; isolamento entre unidades é requisito de teste.

Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Contexto:** uma revisão do módulo de medicamentos (2026-11-20) encontrou problemas de integridade que se reforçam entre si:

1. O estoque **nunca é baixado** quando uma dose é administrada. Os alertas de estoque baixo dependem de alguém editar o estoque à mão.
2. Uma dose pode ser administrada **duas vezes**, e as transições de status do agendamento são frouxas.
3. Três caminhos gravam o status de um agendamento a partir de um model **lido antes**, sem revalidar: o PATCH, o `MarkOverdueMedicationSchedulesJob` (`pending` → `late`) e o `syncForPrescription` (apaga `pending`). Uma administração concorrente pode ser desfeita ou apagada **depois** de a baixa já ter acontecido.
4. O gerador faz `exists()` e depois `create()`. A tabela **já tem** `unique(['prescription_id', 'scheduled_at'])` (migration `2026_08_28_000000_create_medication_schedules_table`), então a corrida não duplica linhas, mas pode lançar `QueryException`.
5. O `syncForPrescription` apaga doses `pending` sem auditoria.

A baixa do estoque só é segura se a administração for **idempotente e coordenada com o job de atraso e com o sync**; por isso tudo é uma tarefa só.

**Código de referência:**

* `api/app/Http/Controllers/Api/MedicationScheduleController.php` (`update`)
* `api/app/Http/Controllers/Api/PrescriptionController.php` (`administerPrn`)
* `api/app/Services/MedicationScheduleGenerator.php` (`generateForDate`, `syncForPrescription`, `createMissingSchedules`)
* `api/app/Models/{Medication,MedicationSchedule,Prescription,MedicationStockAlert}.php`
* `api/app/Observers/MedicationObserver.php` e `api/app/Jobs/CheckMedicationStockJob.php` (alerta de estoque: dispara quando `stock_quantity` muda para `<= minimum_stock_threshold`)
* `api/app/Jobs/MarkOverdueMedicationSchedulesJob.php` (único lugar que deve colocar um agendamento em `late`)
* `api/app/Http/Requests/{StorePrescriptionRequest,UpdatePrescriptionRequest,UpdateMedicationScheduleRequest}.php`
* `api/tests/Feature/{MedicationScheduleApiTest,PrescriptionApiTest,MedicationScheduleGeneratorTest,MedicationStockAlertTest,MedicationAuditTest}.php`

## Tarefa: TASK-715 — Baixa de estoque e integridade dos agendamentos

### 1. Quantidade por dose na prescrição (`dose_quantity`)

`Prescription.dosage` é texto livre (`"50mg"`, `"5ml"`, `"1 comprimido"`), então não dá para saber quanto baixar. Adicione:

* **Migration:** coluna `dose_quantity` em `prescriptions`, `decimal(10, 2)`, **nullable**, sem default.
* `Prescription`: `dose_quantity` em `$fillable`, cast `decimal:2`.
* `StorePrescriptionRequest` e `UpdatePrescriptionRequest`: `dose_quantity` → `['nullable', 'numeric', 'min:0.01', 'max:99999999.99', 'decimal:0,2']`. A coluna é `decimal(10, 2)`: valores com mais de duas casas (`0.001`) ou fora do limite são **422**, para o banco nunca arredondar para `0`. Em prescrição **SOS** também é aceito (a baixa vale para PRN).
* `PrescriptionResource`: devolve `dose_quantity` como **string decimal com duas casas** (`"15.00"`) ou `null`, o mesmo formato do cast `decimal:2` já usado em `stock_quantity`. O mesmo vale para `dose_quantity` no resource do agendamento. O frontend converte para número na camada de API.

**Semântica:** `dose_quantity` está **na unidade do estoque do medicamento** (`Medication.stock_unit`). Exemplos: comprimido com estoque em `comprimidos` → `1`; xarope de 500 ml com estoque em `ml` → `15`. Não há conversão de unidades.

**Quando a unidade ou o medicamento muda (o número perderia o significado):** `dose_quantity` só faz sentido na unidade do estoque do medicamento. Duas travas na API:

* **Mudar `stock_unit` do medicamento** (`PUT /medications/{id}` com `stock_unit` diferente do atual) devolve **422** em `stock_unit` se existir qualquer prescrição não excluída desse medicamento com `dose_quantity` preenchido, ou qualquer agendamento `pending`/`late` desse medicamento com `dose_quantity` preenchido. Mensagem em inglês (`The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.`). Doses `administered`/`cancelled` são histórico e não bloqueiam. A pessoa precisa limpar a quantidade nas prescrições antes de trocar a unidade. Esta é a **única** alteração permitida em `UpdateMedicationRequest`/`MedicationController::update`.
* **Trocar o `medication_id` de uma prescrição que já tem `dose_quantity`** (`PUT/PATCH` da prescrição) exige que o payload envie `dose_quantity` explicitamente (um novo valor ou `null`); se vier ausente, 422 em `dose_quantity` (`The dose quantity must be reviewed when the medication changes.`). Isso impede carregar `1 comprimido` para um medicamento controlado em ml sem confirmação.

**Prescrições antigas** ficam com `dose_quantity = null` e **não baixam estoque**. Não preencha um valor padrão e não faça backfill.

**Coordenação transacional:** a verificação de unidade não pode ficar apenas no FormRequest. No service, criação/edição/exclusão de prescrição e seu sync formam uma única transação; falha no sync reverte também a prescrição. Alteração de unidade/status do medicamento e seu sync também são atômicos. O gerador e o PRN devem reler a prescrição antes de copiar seus valores, evitando criar doses a partir de uma versão antiga.

**Ordem comum de locks:** medicamentos por `id` crescente → prescrição → agendamentos por `id` crescente. Use essa ordem na administração, edição de unidade, escrita de prescrição, sync e geração. Ao trocar o medicamento de uma prescrição, trave o antigo e o novo antes da prescrição. Leituras preliminares servem apenas para descobrir ids; depois dos locks, recarregue e valide unidade, status, vínculos e quantidades. Se os ids tiverem mudado, desfaça e reinicie a transação com os ids atuais, com tentativas limitadas; nunca adquira outro medicamento fora da ordem. Se esgotar, devolva 409 (`The medication data changed. Reload and try again.`). Centralize o protocolo em service, sem duplicá-lo nos controllers. O job de atraso mantém sua escrita condicional e não precisa travar medicamento. Inclua teste concorrente no MySQL de troca de unidade versus criação/edição de prescrição: ou a unidade é recusada, ou a escrita usa a unidade nova devidamente revisada; nunca se grava uma quantidade na unidade errada.

**Unidade esperada na prescrição:** quando o payload informa `dose_quantity` não nulo, exija `expected_stock_unit` (string), compare com a unidade do medicamento relido sob lock e devolva 409 em divergência (`The stock unit changed. Reload the medication and review the quantity.`). Esse campo não é persistido. Quantidade omitida em edição preserva o valor atual e continua sujeita à coordenação acima; quantidade `null` dispensa unidade esperada. Isso protege também a leitura antiga do cliente, não apenas as transações simultâneas.

**Qual medicamento e qual quantidade pertencem à dose (decisão desta tarefa):** a administração usa o **valor gravado no próprio agendamento**, não o da prescrição no momento do clique.

* **Migration:** coluna `dose_quantity` em `medication_schedules`, `decimal(10, 2)`, nullable.
* `MedicationSchedule`: `dose_quantity` em `$fillable`, cast `decimal:2`.
* O gerador diário, o `syncForPrescription` e o `administerPrn` gravam `medication_id` **e** `dose_quantity` copiados da prescrição **no momento em que criam a dose**.
* A baixa usa `schedule.medication_id` e `schedule.dose_quantity`. Nunca lê a prescrição.
* Quando a prescrição é editada (`medication_id` ou `dose_quantity` mudam), o `syncForPrescription` **atualiza** `medication_id` e `dose_quantity` das doses `pending` **futuras de hoje** (ainda não vencidas) para os novos valores. Doses `pending` já vencidas, `late`, `administered` e `cancelled` mantêm o valor gravado (histórico clínico).
* Doses existentes antes desta tarefa têm `dose_quantity = null` e não baixam estoque.

### 2. Administração idempotente e transições de status

Hoje só `administered`/`cancelled` → `pending` é bloqueado. Nova tabela para `PATCH /medication-schedules/{id}`:

| Status atual | Pode ir para | Qualquer outro |
|---|---|---|
| `pending` | `administered`, `cancelled` | 422 em `status` |
| `late` | `administered`, `cancelled` | 422 em `status` |
| `administered` | nenhum | 422 em `status` |
| `cancelled` | nenhum | 422 em `status` |

* `late` e `pending` **não** são alvos válidos do PATCH: `late` só é atribuído pelo `MarkOverdueMedicationSchedulesJob`.
* `status` igual ao atual também devolve 422 (não é no-op silencioso), para que o segundo clique em "administrar" seja recusado.
* Mensagem de erro em inglês, no campo `status`, no mesmo formato JSON de erro já usado pelo controller. **Uma única mensagem genérica** para toda transição inválida (incluindo status igual ao atual e estados terminais): `This status change is not allowed for the current schedule status.` Não crie mensagens por caso.
* `cancelled` continua exigindo `notes`.
* O frontend atual só envia `administered` e `cancelled`; não deve quebrar.

**Concorrência:** a leitura do status atual, a validação da transição e a gravação acontecem **dentro de uma transação**, com `lockForUpdate()` no agendamento (recarregue-o depois do lock e valide sobre o registro recarregado, não sobre o do route model binding). Duas requisições simultâneas de "administrar": uma vence, a outra recebe 422.

**O job de atraso e o sync precisam seguir o mesmo protocolo.** Travar só o PATCH não basta: o `MarkOverdueMedicationSchedulesJob` lê doses `pending` e depois grava `late` a partir do model lido; o `syncForPrescription` lê doses `pending` e depois apaga o model. Se o PATCH administrar a dose entre a leitura e a gravação, o job a devolveria a `late` (com estoque já baixado, permitindo uma segunda administração) e o sync apagaria um registro clínico. Portanto:

* **Job (`MarkOverdueMedicationSchedulesJob`):** a transição para `late` passa a ser **condicional**, na mesma instrução: `UPDATE ... SET status = 'late' WHERE id = ? AND status = 'pending'`. Só se o número de linhas afetadas for `1` dispara `RecordModified` e `MedicationScheduleOverdue`. Extraia isso para um método testável (por exemplo `markLate(MedicationSchedule $schedule): bool`).
* **Sync (`syncForPrescription`):** a remoção também é condicional: `DELETE ... WHERE id = ? AND status = 'pending' AND scheduled_at > ?`. Só as doses efetivamente removidas (linhas afetadas = 1) são auditadas. Extraia para um método testável (por exemplo `deleteIfStillPending(MedicationSchedule $schedule): bool`). O `UPDATE` de `medication_id`/`dose_quantity` das doses futuras também filtra por `status = 'pending'`.
* **O critério de horário faz parte da condição de escrita.** Tanto o `DELETE` quanto o `UPDATE` do sync filtram `status = 'pending' AND scheduled_at > :agora`. Reavalie o relógio imediatamente antes de cada escrita, após eventuais esperas por locks; não reutilize o instante da seleção. Uma dose que venceu entre seleção e escrita deve ser preservada. O parâmetro de relógio usado em testes deve permitir controlar esses dois instantes.
* Esta é a **única** alteração permitida no job de atraso: não mude a regra de tolerância nem a seleção das doses.

`administered_at` e `administered_by` só são gravados na transição para `administered` e **nunca sobrescritos**.

### 3. Baixa automática do estoque

Crie `api/app/Services/MedicationStockService.php` (ou nome equivalente) com um método que baixa o estoque usando o medicamento e a quantidade registrados no agendamento. Regras:

* **Quando baixar:** na transição para `administered` (PATCH do agendamento) e na administração **PRN** (`PrescriptionController::administerPrn`). Nunca em `cancelled`, `late` ou na geração do agendamento.
* **Quanto:** `schedule.dose_quantity` (ver "Qual medicamento e qual quantidade pertencem à dose"). Se for `null`, **não baixa nada** e a administração segue normalmente.
* **Precisão:** sem `float`. A extensão `bcmath` **não** está declarada no `composer.json`, então não a use. Converta os valores decimais (strings com duas casas) para **inteiros em centésimos**, calcule `max(0, estoque - dose)` em inteiros e converta de volta para string com duas casas. Encapsule isso num helper pequeno com teste próprio (`15.00`, `0.01`, `99999999.99`, resultado zero). Não adicione dependências.
* **Atomicidade:** a baixa roda **na mesma transação** da gravação do agendamento. Se uma falhar, nenhuma é aplicada.
* **Concorrência:** trave o medicamento com `lockForUpdate()` antes de ler e gravar `stock_quantity`. Siga a ordem comum de locks da seção 1: **medicamento primeiro, prescrição quando necessária, agendamento depois**. O medicamento usado na baixa precisa corresponder ao agendamento recarregado sob lock.
* **Estoque insuficiente:** a administração é registrada normalmente e o estoque vai para `0`. **Nunca fica negativo e nunca bloqueia a administração** (a dose já foi dada; o saldo cadastrado provavelmente estava desatualizado).
* **Alerta:** use `$medication->update(['stock_quantity' => ...])` (não query builder direto) para que o `MedicationObserver` continue disparando o alerta de estoque baixo.
* **Depois do commit:** a conexão de fila usa `after_commit = false`, então um job ou listener enfileirado dentro da transação pode rodar antes do commit (ou depois de um rollback). Garanta:
  * `CheckMedicationStockJob` despachado pelo observer com `->afterCommit()`;
  * `RecordModified` (e `MedicationScheduleOverdue`) vinculados ao commit da **transação mais externa**: use `DB::afterCommit(fn () => ...)` (que respeita transações aninhadas) em vez de despachar logo depois de `DB::transaction(...)` retornar, pois o service pode ser chamado de dentro de outra transação (por exemplo, o sync dentro do `update` da prescrição);
  * em caso de rollback, inclusive de uma transação externa, nenhum job de alerta nem evento de auditoria é enfileirado.
* **Fora do escopo:** a janela entre o commit e o despacho (falha do processo exatamente aí perde o evento). Auditoria durável (outbox) seria uma tarefa própria; registre no PR que a garantia é "não despacha antes do commit", não "despacha sempre".
* **Auditoria:** a baixa dispara `RecordModified` (`Medication::class`, id do medicamento, `resident_id` null, usuário que administrou, ação `update`), além do evento do agendamento que já existe.
* Medicamento soft-deleted ou de outra unidade: não deve acontecer (a prescrição já valida), mas se `schedule->medication` for `null`, **não baixa e não falha**.

**Limite da garantia (documente no PR):** o lock serializa as **baixas** entre si. Ele **não** protege contra uma edição **absoluta** do saldo feita com base num valor antigo: `PUT /medications/{id}` aceita `stock_quantity` absoluto, e a tela de entrada de estoque (`StockEntryView.vue`) envia `saldo lido + quantidade`. Uma entrada de estoque baseada em saldo antigo pode sobrescrever uma baixa já confirmada. Esta tarefa **não** resolve isso; a correção é uma entrada de estoque por **delta atômico** (`stock_quantity = stock_quantity + ?`), a ser tratada em outra tarefa. Em `UpdateMedicationRequest`, altere somente a trava de unidade; não altere `StockEntryView.vue` aqui. A TASK-717 trata o saldo absoluto.
* Não converta unidades, não leia `Prescription.dosage`, não mude `Medication.stock_unit`.

### 4. Gerador tolerante ao índice único existente

A restrição `unique(['prescription_id', 'scheduled_at'])` **já existe** na migration original. **Não crie migration** para o índice nem limpeza de duplicatas. Antes de implementar, confirme no banco de desenvolvimento (`SHOW INDEX FROM medication_schedules`) que o índice está presente e registre o resultado no PR. **Se o índice não existir em algum ambiente**, pare e registre a divergência no PR; a correção da restrição (inclusive eventual limpeza de duplicatas) é tratada em tarefa separada. Não use criação tolerante a conflito sem a restrição efetiva, porque ela só evita erro, não evita duplicata.

* `MedicationScheduleGenerator::createMissingSchedules`: troque `exists()` + `create()` por uma criação que tolere o conflito (por exemplo `insertOrIgnore` seguido de contagem real do que foi criado, ou captura de `UniqueConstraintViolationException`), de modo que **duas execuções concorrentes não lancem exceção**. O valor devolvido continua sendo o número de doses efetivamente criadas. Extraia a criação de uma dose para um método testável (por exemplo `createScheduleIfAbsent(...): bool`).
* **PRN (`administerPrn`):** cada `POST` é uma administração intencional e **não é idempotente por design**, mas não pode virar erro 500. `scheduled_at` é `dateTime` sem fração de segundo, então duas administrações da mesma prescrição no mesmo segundo violam o índice. Nesse caso a transação é desfeita (sem baixa de estoque) e a API devolve **409** com mensagem em inglês (`A PRN dose for this prescription was already registered at this time.`). Não mude a precisão da coluna.
* Os testes atuais do gerador continuam passando.

### 5. Auditoria das doses removidas pelo sync

`MedicationScheduleGenerator::syncForPrescription` apaga doses `pending` futuras de hoje (remoção condicional, ver seção 2). Para cada dose **efetivamente removida**, dispare `RecordModified` (`MedicationSchedule::class`, id da dose, `resident_id`, ação `delete`), depois do commit. Preserve o segundo parâmetro existente de relógio (`?Carbon $now`); acrescente o usuário ao final da assinatura e encaminhe-o nas chamadas internas. O usuário vem como parâmetro novo e opcional de `syncForPrescription`/`syncForMedication` (`?int $userId = null`); os controllers passam o usuário autenticado. Para cada dose **efetivamente alterada** pelo sync (`medication_id` ou `dose_quantity` mudou de fato, linhas afetadas = 1), dispare `RecordModified` (`MedicationSchedule::class`, id da dose, `resident_id`, ação `update`) com o mesmo usuário, depois do commit. Dose cujo valor não mudou **não** gera evento. Doses criadas pelo sync **não** disparam evento (a geração diária também não dispara).

### Testes

**Pest:**

* **Transições:** `pending` → `administered` (200), `pending` → `cancelled` com notas (200), `late` → `administered` (200); `administered` → `administered`/`cancelled`/`late`/`pending` (422); `cancelled` → qualquer (422); `pending` → `late` (422); status igual ao atual (422). `administered_at`/`administered_by` não mudam depois de um segundo PATCH recusado.
* **Baixa:** administrar com `dose_quantity = 1` baixa 1 do estoque; com `15` e estoque `500` fica `485`; PRN também baixa; `dose_quantity = null` no agendamento não baixa; estoque `3` e dose `5` → estoque `0` e administração `200`; `cancelled` não baixa; PATCH recusado (422) não baixa; valor fracionário (`0.25`, `12.5`) preserva as duas casas.
* **Snapshot da dose:** editar `dose_quantity` ou `medication_id` da prescrição atualiza as doses `pending` futuras de hoje; dose `pending` vencida, `late` e `administered` mantêm o valor antigo; administrar baixa o medicamento e a quantidade **da dose**, não os atuais da prescrição.
* **Validação de `dose_quantity`:** `0`, `0.001`, negativo, texto e valor acima de `99999999.99` → 422; `0.01` e `null` aceitos; valor devolvido pelo resource.
* **Alerta e fila:** baixa que leva o estoque a `<= minimum_stock_threshold` enfileira `CheckMedicationStockJob` **somente depois do commit**; baixa que mantém o estoque acima não enfileira. `Queue::fake()` não prova que um worker real não consumiria o job antes do commit; por isso o teste verifica (a) que o job está marcado com `afterCommit` e (b) que ele **não** foi enfileirado quando a transação (inclusive uma externa envolvendo o service) sofre rollback. Declare essa limitação no PR.
* **Rollback:** forçar uma falha dentro da transação (por exemplo, mock do service lançando exceção depois da baixa) deixa o agendamento no status anterior, o estoque inalterado e **nenhum** job ou evento de auditoria enfileirado. Repita com o service chamado de dentro de uma `DB::transaction` externa que sofre rollback depois (cobre a baixa e o sync).
* **Auditoria:** `RecordModified` para `Medication` na baixa, `RecordModified` `delete` para cada dose removida e `RecordModified` `update` para cada dose cujo `medication_id`/`dose_quantity` mudou no sync (`Event::fake()` + `assertDispatched`, com o usuário correto); nada disparado quando não há baixa, remoção nem alteração real, e nada disparado em rollback.
* **Critério de horário no sync:** dose `pending` cujo `scheduled_at` já passou entre a leitura e a gravação não é alterada nem apagada (use `travelTo` para cruzar o limite); dose exatamente no limite segue a regra `scheduled_at > agora`.
* **Trava de unidade:** trocar `stock_unit` com prescrição ou dose aberta com `dose_quantity` → 422; com tudo limpo ou só doses `administered`/`cancelled` → 200. Trocar `medication_id` da prescrição com `dose_quantity` sem reenviá-lo → 422; reenviando `null` ou um valor → 200.
* **Helper decimal:** testes do helper em centésimos, sem `float`.
* **Coordenação:** falha no sync reverte prescrição/medicamento e doses; unidade esperada desatualizada → 409, sem escrita; unidade esperada ausente com quantidade informada → 422. Execute no MySQL o teste concorrente de unidade descrito na seção 1 e registre seu resultado separadamente dos testes sequenciais.
* **Leitura desatualizada do job:** crie uma dose `pending`, carregue o model, administre a dose por outro caminho (PATCH ou update direto no banco) e **então** chame `markLate()` com o model antigo: retorna `false`, o status continua `administered` e nenhum `RecordModified`/`MedicationScheduleOverdue` é disparado. Dose ainda `pending` vira `late` normalmente.
* **Leitura desatualizada do sync:** mesma ideia com `deleteIfStillPending()`: a dose administrada entre a leitura e a remoção **não** é apagada nem auditada; a dose ainda `pending` é removida e auditada.
* **Gerador:** `createScheduleIfAbsent()` para uma dose que já existe devolve `false` sem lançar exceção (simule a leitura antiga inserindo a linha antes da chamada); `generateForDate` duas vezes não duplica.
* **Índice único existente:** inserir duas doses iguais direto no banco lança `QueryException` (garante que a restrição continua presente).
* **PRN:** duas administrações no mesmo segundo (`travelTo` fixo) → a segunda devolve 409, o estoque é baixado **uma vez** e não há 500; em segundos diferentes, as duas passam e baixam duas vezes.
* **Isolamento:** usuário da unidade A não administra agendamento da unidade B (403) e o estoque de B não muda.
* **Policy:** os papéis que já podem administrar continuam podendo; `familiar` continua 403.

**Limite dos testes (diga no PR):** os testes sequenciais provam transições, operações condicionais e a restrição única; não provam sozinhos a ausência de corridas. O teste concorrente de unidade da seção 1 é obrigatório e deve usar conexões/processos independentes no MySQL, com sincronização explícita das etapas e sem depender de sleeps. Registre separadamente sua execução e seu limite de cobertura. Se possível, rode uma verificação manual com duas requisições simultâneas de administração da mesma dose (por exemplo dois `curl` em paralelo) e descreva o resultado no PR; essa verificação não entra no CI.

### Arquivos alterados

* `api/database/migrations/..._add_dose_quantity_to_prescriptions_table.php` (nova)
* `api/database/migrations/..._add_dose_quantity_to_medication_schedules_table.php` (nova)
* `api/app/Models/Prescription.php`, `api/app/Models/MedicationSchedule.php`, `api/app/Http/Resources/PrescriptionResource.php`, `MedicationScheduleResource.php`
* `api/app/Http/Requests/UpdateMedicationRequest.php` (trava de unidade) e service de coordenação transacional, se necessário
* `api/app/Observers/MedicationObserver.php` (somente `->afterCommit()` no despacho do job)
* `api/app/Jobs/MarkOverdueMedicationSchedulesJob.php` (somente a transição condicional e o disparo depois do commit)
* `api/app/Http/Requests/StorePrescriptionRequest.php`, `UpdatePrescriptionRequest.php`
* `api/app/Http/Controllers/Api/MedicationScheduleController.php` (transições, transação, chamada ao service)
* `api/app/Http/Controllers/Api/PrescriptionController.php` (`administerPrn`; passa o usuário ao sync)
* `api/app/Http/Controllers/Api/MedicationController.php` (passa o usuário ao `syncForMedication`)
* `api/app/Services/MedicationStockService.php` (novo)
* `api/app/Services/MedicationScheduleGenerator.php`
* `api/database/factories/PrescriptionFactory.php` (`dose_quantity` opcional, default `null`)
* testes listados acima

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] Administrar a mesma dose duas vezes: a segunda devolve 422 e o estoque é baixado **uma vez**.
* [ ] Estoque nunca fica negativo; administração nunca é bloqueada por falta de saldo.
* [ ] Agendamento sem `dose_quantity` não baixa estoque, independentemente da quantidade atual da prescrição.
* [ ] Toda baixa e toda dose removida pelo sync deixa evento de auditoria.
* [ ] O job de atraso nunca devolve a `late` uma dose já `administered`, e o sync nunca apaga uma dose já `administered` (provado com model lido antes).
* [ ] A baixa usa o medicamento e a quantidade gravados no agendamento, mesmo depois de a prescrição ser editada.
* [ ] Rollback não deixa job de alerta nem evento de auditoria enfileirado.
* [ ] Duas administrações PRN no mesmo segundo não geram 500.
* [ ] Mudar `stock_unit` ou trocar o medicamento de uma prescrição com `dose_quantity` não deixa um número com significado errado.
* [ ] Toda dose removida **ou alterada** pelo sync deixa evento de auditoria, só depois do commit da transação mais externa.
* [ ] O PR descreve o limite da garantia (edição absoluta de estoque) e o resultado de `SHOW INDEX FROM medication_schedules`.
* [ ] Nenhuma mensagem, comentário ou nome novo em português na API.

### O que NÃO fazer nesta tarefa

* Não altere o frontend (o campo `dose_quantity` no formulário e a exibição da unidade são a TASK-716).
* Não converta unidades nem interprete `dosage`.
* Não reverta estoque quando uma dose é cancelada ou corrigida (`administered` é terminal; correção de estoque continua manual pela edição do medicamento).
* Não mude a regra do `MedicationObserver`/`CheckMedicationStockJob` além do `->afterCommit()` (a melhoria dos alertas de estoque é outra tarefa).
* Não mude a tolerância nem a seleção de doses do `MarkOverdueMedicationSchedulesJob`; só a transição condicional.
* Não crie migration para o índice único nem limpeza de duplicatas: o índice já existe.
* Não altere o endpoint de estoque absoluto nem `StockEntryView.vue` (a entrada de estoque por delta atômico é outra tarefa). Em `UpdateMedicationRequest`/`MedicationController::update`, só a trava de `stock_unit` descrita acima.
* Não implemente auditoria durável (outbox) nem use `bcmath`.
* Não mude a precisão de `scheduled_at`.
* Não crie classes de evento novas nem dependências.
* Não renomeie títulos de testes existentes (a padronização para inglês é a ISSUE-002).

### Implantação coordenada

Merge não autoriza implantação. As TASK-715/716 formam um par de entrega, e as TASK-717/718 formam outro. Prepare ambos os lados de cada par antes de publicar. Em ambiente com usuários, interrompa temporariamente as escritas do módulo (incluindo scheduler/worker pertinentes), conclua operações em andamento, publique API e web compatíveis, recarregue as sessões abertas e só então retome as escritas. Verifique formulário, erros e administração antes de liberar. Não publique isoladamente a API nova para clientes antigos. A integridade contra sobrescrita de saldo só está completa após o segundo par; até lá, registre explicitamente a limitação da 715 e evite liberar baixas automáticas com edição absoluta concorrente em produção. A execução destas tarefas prepara e verifica as mudanças; implantação exige autorização própria.

### Entrega

Trabalhe na branch `feature/TASK-715-medication-stock-and-schedule-integrity`. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: decrement stock on administration and harden schedule integrity`. Na entrega, liste os arquivos alterados e o resultado de cada comando.
