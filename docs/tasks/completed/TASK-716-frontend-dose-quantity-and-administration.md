## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/` (**esta tarefa não deve alterar a API**)
* **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind v4, em `web/`

Respeite estritamente o `AGENTS.md`, em especial:

* **toda string visível ao usuário** vai em catálogo i18n (pt-BR e en, com paridade de chaves), nunca literal em `.vue`/`.ts`;
* chaves de mensagem em inglês; quando o texto rotula um valor de enum da API, a chave **é** o valor;
* erros da API passam por `shared/errors.ts` (`extractApiErrorLocalized` com o translator); nunca exiba `response.data.errors` cru nem deixe mensagem em inglês chegar à tela;
* lógica de domínio (labels de status, regras) fica no módulo da entidade, não em `shared/`;
* não invente tokens de design; use os do `@theme` de `web/src/style.css`.

Mantenha a tarefa simples: não crie telas, rotas nem regras além das descritas aqui.

**Dependência:** a **TASK-715 (API) já está mergeada na `develop`** (merge `37e0166`). Crie o branch a partir da `develop`. Esta tarefa consome o que ela entrega: o campo `dose_quantity` da prescrição, o `expected_stock_unit`, as transições estritas do PATCH de agendamento e os 409/422 abaixo. Se algum desses campos não existir no código da `develop`, pare e avise. Regra do projeto: **API primeiro, frontend depois.**

**Contexto:** a TASK-715 passa a baixar o estoque automaticamente quando uma dose é administrada. A quantidade baixada vem de `Prescription.dose_quantity`, expressa **na unidade do estoque do medicamento** (`Medication.stock_unit`; ex.: `1` comprimido, `15` ml). Doses criadas sem quantidade não baixam estoque. Limpar a quantidade da prescrição atualiza apenas doses futuras ainda pendentes; doses vencidas preservam a quantidade registrada e podem continuar baixando estoque. O frontend precisa permitir informar o valor e tratar as novas respostas da API.

**Contrato da API (TASK-715):**

* `dose_quantity`: enviado como número (positivo, no máximo duas casas, `0.01` a `99999999.99`) ou `null`; **devolvido como string decimal com duas casas** (`"15.00"`) ou `null`. Aceito em prescrição fixa e SOS.
* Trocar o `medication_id` de uma prescrição que já tem `dose_quantity` exige reenviar `dose_quantity` (valor ou `null`), senão 422 em `dose_quantity`.
* `PUT /medications/{id}` com `stock_unit` diferente devolve 422 em `stock_unit` enquanto houver prescrição ou dose aberta com `dose_quantity`.
* `expected_stock_unit` (string): **obrigatório** em `POST`/`PUT`/`PATCH` de prescrição sempre que `dose_quantity` for não nulo; não é persistido nem devolvido. Se a unidade do medicamento mudou desde que o cliente a leu, a API devolve **409**. O cliente deve enviar a unidade do medicamento **selecionado no formulário**.
* `PATCH /medication-schedules/{id}`: só aceita `administered` e `cancelled`. Qualquer transição inválida (inclusive dose já `administered` ou `cancelled`) devolve **422** em `status` com **uma única mensagem genérica**: `This status change is not allowed for the current schedule status.`
* `POST /residents/{id}/prescriptions/{id}/administer-prn`: duas administrações no mesmo segundo devolvem **409** com `A PRN dose for this prescription was already registered at this time.`.

**Mensagens exatas da API que o frontend precisa traduzir** (todas em inglês; a tela nunca deve exibi-las cruas). Os erros 422 vêm como `{ "message": "The given data was invalid.", "errors": { campo: [mensagem] } }`; os 409 e o 422 de PRN vêm só com `message`.

| Status | Campo / origem | Mensagem |
|---|---|---|
| 422 | `errors.status` (PATCH do agendamento) | `This status change is not allowed for the current schedule status.` |
| 422 | `errors.notes` (cancelar sem notas) | `The notes field is required when status is cancelled.` |
| 422 | `errors.stock_unit` (PUT do medicamento) | `The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity.` |
| 422 | `errors.dose_quantity` (trocar o medicamento da prescrição) | `The dose quantity must be reviewed when the medication changes.` |
| 422 | `errors.medication_id` (medicamento inativo, excluído ou de outra unidade) | `The medication must be active and belong to the same facility as the resident.` |
| 422 | `message` (PRN em prescrição que não é SOS ativa) | `PRN administration is only allowed for active SOS prescriptions.` |
| 409 | `message` (unidade mudou depois da leitura) | `The stock unit changed. Reload the medication and review the quantity.` |
| 409 | `message` (dados do medicamento/prescrição mudaram durante a operação) | `The medication data changed. Reload and try again.` |
| 409 | `message` (PRN duplicada no mesmo segundo) | `A PRN dose for this prescription was already registered at this time.` |

Os dois 409 de dados alterados (unidade e `The medication data changed...`) pedem a mesma conduta: mostrar a mensagem traduzida, **recarregar** o medicamento/prescrição e exigir que a pessoa **revise a quantidade** antes de salvar de novo; nunca reenviar sozinho.

**Código de referência:**

* `web/src/modules/prescriptions/api.ts` (`Prescription`, `PrescriptionPayload`, `createPrescription`, `updatePrescription`)
* `web/src/modules/prescriptions/store.ts` (`registerSosDose`)
* `web/src/modules/medications/api.ts` e `store.ts` (administrar e cancelar agendamento)
* `web/src/modules/medications/views/ScheduleCreateView.vue` e `ScheduleEditView.vue` (formulário de prescrição)
* `web/src/modules/medications/views/components/MedicationScheduleCard.vue` e `web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue` (administração)
* `web/src/modules/medications/messages.ts`, `web/src/modules/prescriptions/messages.ts` (se existir) e `web/src/i18n/catalogs/*/errors.ts`
* testes: `web/src/modules/medications/__tests__/ScheduleCreateView.test.ts`, `ScheduleEditView.test.ts`, `useMedicationsStore.test.ts`, `web/src/modules/prescriptions/__tests__/store.test.ts`, `web/src/i18n/__tests__/locales.test.ts`

## Tarefa: TASK-716 — Quantidade por dose e administração no frontend

### 1. Tipos e payload

* O tipo bruto da API (`PrescriptionDto`) tem `dose_quantity: string | null` (`"15.00"`). O tipo usado pela aplicação, `Prescription`, tem `dose_quantity: number | null`. A conversão (`Number(...)`) acontece **uma vez**, na camada de api/mapper, nunca no componente.
* `PrescriptionPayload` ganha `dose_quantity?: number | null` e `expected_stock_unit?: string`.
* O resource do agendamento expõe `dose_quantity: string | null`; normalize para `number | null` na camada de API, como na prescrição.
* O payload de prescrição inclui `expected_stock_unit` sempre que `dose_quantity` for não nulo. Envie a unidade do medicamento selecionado, lida junto aos dados usados pelo formulário; não persista esse campo. Trate o 409 de unidade alterada e o 409 de dados concorrentes da TASK-715 com mensagem traduzida e revisão da seleção/quantidade antes de reenviar.

### 2. Campo "Quantidade por dose" no formulário de prescrição

Em `ScheduleCreateView.vue` e `ScheduleEditView.vue`, ao lado do campo de dosagem:

* Campo numérico opcional "Quantidade por dose (baixa de estoque)", com `step="0.01"` e `min="0.01"`.
* **Mostra a unidade do estoque do medicamento selecionado** ao lado do campo (ex.: "15 ml"), usando o mesmo helper que o formulário já usa para a unidade (`getStockUnitLabelKey` / `enumLabel`). Quando nenhum medicamento está selecionado, o campo fica desabilitado.
* Texto de ajuda curto explicando que a quantidade é na **unidade do estoque** e que, se ficar vazia, novas doses são criadas sem baixa automática; doses anteriores já vencidas mantêm a quantidade registrada.
* Validação no cliente: vazio é aceito; se preenchido, deve estar entre `0.01` e `99999999.99` e ter no máximo duas casas decimais. Mensagem via i18n.
* Envia `dose_quantity: null` quando vazio; no modo edição, carrega o valor existente da prescrição.
* Vale para prescrição fixa e SOS.
* **Trocar o medicamento:** se a **unidade do estoque do novo medicamento for diferente** da do anterior, o campo é **limpo** e aparece um aviso de que a quantidade precisa ser informada de novo na nova unidade; se a unidade for igual, o valor é mantido. No modo edição, ao salvar uma prescrição cujo medicamento mudou, o payload **sempre** inclui `dose_quantity` (valor ou `null`), como a API exige.

### 3. Erros novos da API

* Em `shared/errors.ts` / catálogos `errors.ts` (pt-BR e en), traduza as mensagens novas:
  * transição recusada (422 em `status`, mensagem genérica da API): "Esta dose não pode mudar para esse status (ela pode já ter sido administrada ou cancelada).";
  * trava de unidade (422 em `stock_unit`), `dose_quantity` a revisar (422 em `dose_quantity`) e medicamento não elegível (422 em `medication_id`);
  * PRN não permitido (422) e os dois 409 de dados alterados (tabela acima);
  * PRN duplicada (409): "Esta dose SOS já foi registrada neste instante.";
  * `dose_quantity` inválido.
  Use os mecanismos existentes de tradução de mensagens da API; confira o texto exato das mensagens no código da API mergeado.
* `medications/store.ts` (administrar/cancelar) e `prescriptions/store.ts` (`registerSosDose`): em 422/409, mostre o erro traduzido e **recarregue o agendamento/lista** para refletir o estado real (a dose pode ter sido administrada por outra pessoa).
* **A recarga não pode apagar a mensagem original.** Se a recarga for bem-sucedida, a mensagem do erro original continua visível; se a recarga também falhar, mostre a mensagem do erro original (não a da recarga) e não deixe o estado de carregamento preso.
* Em `MedicationEditView.vue`, o 422 de `stock_unit` aparece traduzido junto ao campo da unidade.

### 4. Evitar clique duplo

* Nos botões de administrar, cancelar e registrar dose SOS, desabilite o botão enquanto a requisição está em andamento (estado `loading`/`submitting` por dose). Isso evita o 422/409 no caso comum de clique duplo; o tratamento da seção 3 cobre o caso de duas pessoas.

### Testes

**Vitest:**

* Formulário (criar e editar): o campo aparece, mostra a unidade do medicamento selecionado, aceita vazio, rejeita `0`, negativo e mais de duas casas; envia `dose_quantity: null` quando vazio e o número quando preenchido; no modo edição carrega o valor existente; desabilitado sem medicamento.
* Formulário: trocar para medicamento de outra unidade limpa o campo e mostra o aviso; trocar para medicamento da mesma unidade mantém o valor; no modo edição, salvar com medicamento trocado envia `dose_quantity` (valor ou `null`).
* Mapper: `"15.00"` vira `15`; `null` continua `null`, em prescrição e agendamento.
* Unidade esperada: payload com quantidade inclui `expected_stock_unit`; 409 de unidade/dados alterados aparece traduzido e não reenvia automaticamente a quantidade antiga.
* Store de medicamentos: 422 ao administrar/cancelar mostra mensagem traduzida e recarrega a agenda; **a mensagem original é preservada** depois da recarga, inclusive quando a recarga falha; o estado de carregamento termina.
* Store de prescrições: 409 no PRN mostra mensagem traduzida e preserva a mensagem na recarga.
* **Clique duplo dispara uma única requisição** em administrar, **cancelar** e **registrar dose SOS** (três testes).
* `MedicationEditView`: 422 em `stock_unit` aparece traduzido.
* i18n: paridade de chaves pt-BR/en (`locales.test.ts`) e nenhuma string literal nova em componente.
* Os testes existentes continuam passando; ajuste apenas fixtures que precisem do campo novo.

### Arquivos alterados

* `web/src/modules/prescriptions/api.ts`, `store.ts`
* `web/src/modules/medications/api.ts`, `store.ts`
* `web/src/modules/medications/views/ScheduleCreateView.vue`, `ScheduleEditView.vue`, `MedicationEditView.vue` (somente exibir o erro de `stock_unit`)
* `web/src/modules/medications/views/components/MedicationScheduleCard.vue` e `web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue` (estado de carregamento nos botões)
* catálogos i18n (`messages.ts` dos módulos e `errors.ts`, pt-BR e en)
* testes listados acima

### Critérios de aceite

* [ ] `npm run test` e `npm run lint` passam em `web/`.
* [ ] A paridade de chaves pt-BR/en continua verde.
* [ ] É possível informar, editar e limpar `dose_quantity` nas duas telas de prescrição, com a unidade do estoque visível.
* [ ] Nenhuma mensagem em inglês da API chega à interface.
* [ ] Clique duplo em administrar, cancelar ou registrar dose SOS não gera erro visível para o usuário.
* [ ] Trocar o medicamento para outra unidade nunca mantém a quantidade antiga sem aviso.
* [ ] A mensagem de erro original sobrevive à recarga da lista, mesmo se a recarga falhar.
* [ ] Nenhuma string literal visível nova em `.vue`/`.ts`.

### O que NÃO fazer nesta tarefa

* Não altere a API (`api/`) nem os contratos da TASK-715.
* Não mude a tela de entrada de estoque (`StockEntryView.vue`); a entrada por delta atômico é outra tarefa.
* Não converta unidades nem tente interpretar o texto de `dosage`.
* Não adicione tela de histórico de baixas nem relatório de consumo.
* Não adicione dependências.

### Implantação

Siga o plano coordenado da TASK-715: prepare API e web antes de publicar, bloqueie escritas durante a troca e atualize clientes abertos antes da retomada. Merge da API é dependência de desenvolvimento, não autorização para publicação isolada.

### Entrega

Trabalhe na branch `feature/TASK-716-frontend-dose-quantity-and-administration`, **criada a partir da base que já contém a TASK-715**. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: add dose quantity to prescription form and handle administration conflicts`. Na entrega, liste os arquivos alterados e o resultado de cada comando.
