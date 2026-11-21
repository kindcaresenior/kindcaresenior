## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/`, com Pest
* **Frontend**: Vue 3 + TypeScript, em `web/` (esta tarefa é **somente backend**; a tela fica na **TASK-718**, que só começa depois desta estar mergeada: **API primeiro, frontend depois**)

Respeite estritamente o `AGENTS.md`, em especial:

* código, mensagens, comentários e valores de enum da API **somente em inglês**;
* controllers finos (Request → Service → Resource); a lógica vai em service; uma FormRequest por endpoint; autorização por Policy, nunca por checagem manual de papel no controller;
* tarefas que tocam `Medication*` **exigem** testes de Policy e verificação de auditoria (`RecordModified` com `Event::fake()` + `assertDispatched`); não crie classes de evento novas;
* `facility_id` nunca vem do payload; isolamento entre unidades é requisito de teste.

Mantenha a tarefa simples: não crie travas nem regras além das descritas aqui.

**Dependência:** a **TASK-715 precisa estar mergeada na base da branch**. Esta tarefa reaproveita o helper de aritmética decimal em centésimos, o `MedicationStockService` e o padrão `DB::afterCommit` que ela introduz.

**Contexto:** a TASK-715 faz a baixa de estoque na administração, com `lockForUpdate` no medicamento. Isso serializa as **baixas** entre si, mas deixa aberto o problema abaixo, documentado como limite da garantia na própria 715:

* `PUT /medications/{id}` aceita `stock_quantity` como valor **absoluto**.
* A entrada de estoque do frontend (`StockEntryView.vue`) faz `stock_quantity: saldo_lido + quantidade` e envia o resultado absoluto. A edição do medicamento (`MedicationEditView.vue`) também reenvia o saldo carregado ao abrir a tela.
* Se uma baixa acontece entre a leitura do saldo e o envio, o valor absoluto antigo **sobrescreve a baixa**: o estoque volta a um número que já não é verdadeiro e o alerta de estoque baixo pode não disparar.

Esta tarefa corrige as duas pontas: uma **entrada de estoque por delta atômico** e uma **trava otimista** para o ajuste absoluto.

**Código de referência:**

* `api/app/Http/Controllers/Api/MedicationController.php`, `Requests/UpdateMedicationRequest.php`
* `api/app/Policies/MedicationPolicy.php` (`create`/`update`: `admin` e `nurse`)
* `api/app/Models/Medication.php` e `api/app/Observers/MedicationObserver.php` (alerta de estoque dispara quando `stock_quantity` muda; resolve o alerta quando passa do mínimo)
* `api/app/Services/MedicationStockService.php` (TASK-715)
* `api/routes/api.php` (grupo de medicamentos)
* `api/tests/Feature/MedicationApiTest.php`, `MedicationStockAlertTest.php`, `MedicationAuditTest.php`

## Tarefa: TASK-717 — Entrada de estoque por delta atômico e trava no ajuste absoluto

### 1. Endpoint de entrada de estoque

`POST /api/medications/{medication}/stock-entries`

**Payload (FormRequest `StoreStockEntryRequest`):**

| Campo | Regra |
|---|---|
| `expected_stock_unit` | obrigatório, string; unidade carregada pelo cliente ao informar a quantidade; não persistir |
| `quantity` | obrigatório, numérico, `min:0.01`, `max:99999999.99`, `decimal:0,2` |
| `lot_number` | opcional, string, máx. 100 |
| `expiration_date` | opcional, data (`date`) |
| `storage_location_id` | opcional, inteiro, deve existir, **não excluído** e pertencer à **mesma unidade** do usuário (use `Rule::exists('storage_locations', 'id')->whereNull('deleted_at')->where('facility_id', ...)`) |

Ignore campos fora do contrato, incluindo `stock_quantity`, `facility_id`, `supplier`, `invoice`, `notes` e `manufactured_at`; nunca os use nem grave nesta operação. Não crie colunas.

**Regras:**

* **Autorização:** `MedicationPolicy::update` (mesmos papéis e unidade de editar o medicamento). Outra unidade → 403; `familiar` e `caregiver` → 403.
* **Medicamento descontinuado** → 422 em `medication` (`Stock cannot be added to a discontinued medication.`). Medicamento excluído já devolve 404 pelo route model binding.
* **Revalidação:** depois do lock, recarregue e valide status, unidade e saldo. Compare `expected_stock_unit` com `stock_unit`; divergência → 409 (`The stock unit changed. Reload the medication and review the quantity.`), sem entrada nem alteração dos metadados. Preserve o protocolo de locks da TASK-715.
* **Atômico:** dentro de `DB::transaction` com `lockForUpdate()` no medicamento: leia o saldo **do banco** (nunca do cliente), some a `quantity` em **centésimos inteiros** (helper da TASK-715, sem `float` e sem `bcmath`) e grave com `$medication->update([...])` para o `MedicationObserver` continuar disparando o alerta e resolvendo alertas ativos. Atualize `lot_number`, `expiration_date` e `storage_location_id` na mesma operação **somente quando enviados** (campo ausente não apaga o valor atual).
* **Depois do commit:** o evento de auditoria usa `DB::afterCommit` (a mesma regra da TASK-715); em rollback nada é enfileirado.
* **Auditoria:** `RecordModified` (`Medication::class`, id do medicamento, `resident_id` null, usuário, ação `update`).
* **Resposta:** 201 com `MedicationResource` (saldo já atualizado).
* Não crie tabela de histórico de entradas nesta tarefa (livro-razão de estoque é outra discussão).

### 2. Trava otimista no ajuste absoluto e validação dos saldos no cadastro

Em `PUT /medications/{id}`:

* Valide `stock_quantity`, quando presente, como `numeric`, `min:0`, `max:99999999.99` e `decimal:0,2`.
* `expected_stock_quantity` sem `stock_quantity` → 422 em `expected_stock_quantity`, sem gravar nenhum campo.
* Sempre que houver `stock_quantity` no payload, exija `expected_stock_unit`, inclusive quando o saldo enviado for igual ao atual.
  * **Presença** é validação de formato, feita no `UpdateMedicationRequest` (por exemplo `required_with:stock_quantity`), **antes de qualquer lock**: ausência → **422** em `expected_stock_unit`, sem gravar nenhum campo.
  * **Comparação** com a unidade atual é feita no service, **sob lock**, antes de decidir se o saldo será ignorado: divergência → **409** (`The stock unit changed. Reload the medication and review the quantity.`), sem gravar nenhum campo.
* Se o payload trouxer `expected_stock_quantity`, compare-o **sempre** ao saldo relido sob lock, antes de decidir se o novo saldo é igual ao atual. Divergência → 409 e nenhuma alteração, inclusive nos demais campos. Quando `stock_quantity` for igual ao saldo atual, `expected_stock_unit` corresponder à unidade atual e não houver `expected_stock_quantity`, aceite e ignore apenas o campo de saldo; os demais campos válidos podem ser atualizados. A dispensa é somente de `expected_stock_quantity`.
* Se o payload trouxer `stock_quantity` **diferente** do saldo atual: o payload precisa trazer também `expected_stock_quantity` (`numeric`, `min:0`, `max:99999999.99`, `decimal:0,2`; zero é válido). Compare, dentro da transação e depois do `lockForUpdate`, `expected_stock_quantity` com o saldo atual em centésimos:
  * iguais → aplica o novo saldo absoluto (é uma correção de inventário consciente);
  * diferentes → **409** com mensagem em inglês (`The stock changed since it was loaded. Reload the medication and try again.`), nada é gravado.
* `stock_quantity` diferente **sem** `expected_stock_quantity` → 422 em `expected_stock_quantity`.
* `expected_stock_quantity` nunca é gravado no modelo (não entra em `$fillable`; remova-o do array antes do `update`).
* `PUT` sem `stock_quantity` (por exemplo, só `dosage`) continua funcionando como hoje.
* Execute as verificações e a atualização no fluxo de `MedicationWriteService`, sob o mesmo lock e na mesma transação, preservando a trava de unidade, a reconciliação de doses e a auditoria existentes. Reutilize `MedicationStockService` para a lógica de estoque sem abrir uma transação independente que libere o lock antes da atualização dos demais campos.
* **Limite da comparação:** `expected_stock_quantity` compara valores, não versões de movimentação. Saldo `100 → 90 → 100` passa com `expected = 100`. Isso é aceito nesta tarefa; detecção de toda movimentação exigiria versão monotônica e fica fora do escopo.
* Esta tarefa **não** muda a trava de `stock_unit` nem outras regras do `PUT` introduzidas pela TASK-715.

**Cadastro (`POST /medications`):** as colunas `stock_quantity` e `minimum_stock_threshold` são `decimal(10, 2)`, mas o `StoreMedicationRequest` (e o `UpdateMedicationRequest`, no caso de `minimum_stock_threshold`) validam só `numeric|min:0`. Um valor acima de `99999999.99` ou com mais de duas casas vira erro de banco (500) ou arredondamento. Aplique nos dois requests, para os dois campos, a mesma regra: `numeric`, `min:0`, `max:99999999.99`, `decimal:0,2`. Não exija `expected_*` no cadastro: não há saldo anterior a proteger.

**Unidade no ajuste absoluto:** se o payload altera `stock_unit` e também o saldo, a troca da unidade continua sujeita à trava da TASK-715; o novo saldo informado é expresso na nova unidade, sem conversão automática. Não permita troca silenciosa de unidade para um ajuste preparado em unidade antiga. Quando houver `stock_quantity` no payload, exija também `expected_stock_unit` e compare-o à unidade atual sob lock, antes de aplicar qualquer troca. Divergência → o mesmo 409 de unidade da entrada.

### Testes

**Pest:**

* **Entrada:** `quantity = 10` com saldo `5` → `15.00`; fracionário (`0.25`, `12.5`) preserva duas casas; `0`, `0.001`, negativo, texto e acima do máximo → 422; `lot_number`/`expiration_date`/`storage_location_id` enviados são gravados; ausentes não apagam os atuais.
* **Alerta:** entrada que leva o saldo acima do mínimo resolve o alerta ativo (via observer). Abaixo do mínimo, preserve a regra atual: sem alerta ativo, o job pode criá-lo; com alerta ativo, não cria outro. Não exija supressão de alerta que contrarie o observer existente.
* **Autorização:** `admin` e `nurse` da mesma unidade → 201; `caregiver` e `familiar` → 403; usuário da unidade B → 403 e o saldo de A não muda; `storage_location_id` de outra unidade ou excluído → 422.
* **Descontinuado:** 422 e saldo inalterado; medicamento excluído → 404.
* **Atomicidade sem leitura do cliente:** o saldo final = saldo do banco + `quantity`, ignorando `stock_quantity` e os demais campos fora do contrato enviados no payload da entrada, inclusive `facility_id`.
* **Baixa e entrada intercaladas:** com saldo `500`, uma baixa de `15` aplicada **depois** de o cliente ter lido `500` e **antes** da entrada de `100` resulta em `585`, não em `600` (simule aplicando a baixa direto entre a "leitura" e a chamada da entrada).
* **Trava otimista:** nos casos com `stock_quantity`, envie `expected_stock_unit` válido, salvo quando o teste tratar sua ausência ou divergência. `PUT` com saldo diferente e `expected_stock_quantity` igual ao atual → 200; com `expected_stock_quantity` desatualizado → 409 e saldo inalterado; sem `expected_stock_quantity` → 422; com saldo igual ao atual e unidade esperada válida → 200 sem exigir `expected_stock_quantity`; `PUT` só com `dosage` → 200 sem nenhum campo de expectativa.
* **Saldo igual sem unidade esperada:** saldo atual `90.00`, payload `{ "stock_quantity": 90, "dosage": "Updated dosage" }`, sem `expected_stock_quantity` nem `expected_stock_unit` → **422** em `expected_stock_unit`; saldo e dosagem permanecem inalterados e nenhum evento de auditoria é disparado. Repetindo com `expected_stock_unit` igual à unidade atual → **200**, saldo ignorado e dosagem atualizada.
* **Auditoria:** `RecordModified` na entrada e no ajuste absoluto aplicado (`Event::fake()` + `assertDispatched`); nada disparado em 409/422 e em rollback (inclusive de transação externa).
* **Unidade no ajuste:** `stock_quantity` com `expected_stock_unit` ausente → 422; unidade divergente → 409 e nenhuma alteração; unidade igual permite seguir a comparação do saldo.
* **Comparação incondicional:** saldo atual `90`, novo saldo `90`, `expected = 100` → 409; com `expected = 90` → 200. Teste rollback de todos os campos e ausência de auditoria em conflito.
* **Validação no cadastro e no limiar:** `POST /medications` com `stock_quantity` e `minimum_stock_threshold` negativos, com mais de duas casas (`0.001`) ou acima de `99999999.99` → 422 (nunca 500); `0` e `99999999.99` → 201. O `PUT` aplica a mesma regra a `minimum_stock_threshold`.
* **Presença x comparação:** payload com `stock_quantity` sem `expected_stock_unit` → 422 sem abrir transação nem travar o medicamento; com `expected_stock_unit` divergente → 409 sob lock.
* **Validação do ajuste:** `stock_quantity` aceita zero e `99999999.99`, rejeita negativo, mais de duas casas e valor acima do máximo. `expected_stock_quantity` sem `stock_quantity` → 422, sem alterar os demais campos nem disparar auditoria.
* **Unidade/status relidos:** unidade esperada divergente → 409; status descontinuado após leitura preliminar → 422; nenhuma escrita de saldo ou metadados.
* **Helper decimal:** reutilize os testes da TASK-715; acrescente somar `0.01` a `99999999.98` e o estouro do limite da coluna (resultado acima de `99999999.99` → 422 em `quantity`, saldo inalterado).

**Limite dos testes (diga no PR):** os testes provam o resultado depois do lock e a comparação do `expected`; não executam processos paralelos.

### Arquivos alterados

* `api/routes/api.php` (rota nova)
* `api/app/Http/Controllers/Api/MedicationStockEntryController.php` (novo, fino)
* `api/app/Http/Requests/StoreStockEntryRequest.php` (novo)
* `api/app/Http/Requests/UpdateMedicationRequest.php` (validação do saldo, do limiar e das expectativas)
* `api/app/Http/Requests/StoreMedicationRequest.php` (validação de `stock_quantity` e `minimum_stock_threshold`)
* `api/app/Services/MedicationWriteService.php` (trava otimista integrada ao fluxo de atualização existente)
* `api/app/Services/MedicationStockService.php` (método de entrada e de ajuste com `expected`)
* testes listados acima

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.
* [ ] Uma entrada de estoque nunca desfaz uma baixa feita entre a leitura do saldo e o envio.
* [ ] Um ajuste absoluto com saldo desatualizado devolve 409 e não grava.
* [ ] Entrada em medicamento descontinuado ou de outra unidade é recusada.
* [ ] Toda entrada e todo ajuste absoluto aplicado deixa evento de auditoria, só depois do commit.
* [ ] `POST /medications` e `PUT /medications` recusam saldo e limiar fora de `0` a `99999999.99` ou com mais de duas casas, com 422 e sem erro de banco.
* [ ] Nenhuma mensagem, comentário ou nome novo em português na API.

### O que NÃO fazer nesta tarefa

* Não altere o frontend (a tela de entrada e a edição de medicamento são a TASK-718).
* Não crie tabela de histórico/livro-razão de movimentações nem colunas novas (`supplier`, `invoice`, `notes`, `manufactured_at`).
* Não remova nem desative o `stock_quantity` absoluto do `PUT`: ele continua existindo como correção de inventário, agora protegida por `expected_stock_quantity`.
* Não mude o `MedicationObserver` nem o `CheckMedicationStockJob`.
* Não implemente auditoria durável (outbox), conversão de unidades nem dependências novas.
* Não renomeie títulos de testes existentes (a padronização para inglês é a ISSUE-002).

### Implantação

A API desta tarefa e a web da TASK-718 devem ser publicadas de forma coordenada, conforme o plano da TASK-715. Antes da 718, clientes antigos podem reenviar saldo absoluto sem `expected_stock_quantity` e receber 422 em edições comuns. Não libere esse estado intermediário para usuários. A proteção contra sobrescrita de baixas só é declarada completa após API e web do segundo par estarem ativas e os clientes abertos terem sido atualizados.

### Entrega

Trabalhe na branch `feature/TASK-717-stock-entry-atomic-delta`, **criada a partir da base que já contém a TASK-715**. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: add atomic stock entry and optimistic check for absolute stock edits`. Na entrega, liste os arquivos alterados e o resultado de cada comando.
