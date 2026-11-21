## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend**: Laravel 13, em `api/` (**esta tarefa não deve alterar a API**)
* **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind v4, em `web/`

Respeite estritamente o `AGENTS.md`, em especial:

* **toda string visível ao usuário** vai em catálogo i18n (pt-BR e en, com paridade de chaves), nunca literal em `.vue`/`.ts`;
* chaves de mensagem em inglês; quando o texto rotula um valor de enum da API, a chave **é** o valor;
* erros da API passam por `shared/errors.ts` (`extractApiErrorLocalized` com o translator); nunca exiba `response.data.errors` cru nem deixe mensagem em inglês chegar à tela;
* lógica de domínio fica no módulo da entidade, não em `shared/`;
* não invente tokens de design; use os do `@theme` de `web/src/style.css`.

Mantenha a tarefa simples: não crie telas, rotas nem regras além das descritas aqui.

**Dependência:** a **TASK-717 (API) já está mergeada na `develop` (`722a21c`)**; crie a branch a partir dela. A **TASK-716** já está na `develop` (`e2418d1`) e as duas mexem em `MedicationEditView.vue` e nos catálogos de medicamentos.

**Dependência da ISSUE-003 (obrigatória):** a tela de Entrada de estoque escolhe o medicamento em `store.medications`, carregado por `loadStockAndCatalog()`, que hoje traz **só a primeira página (20 itens)** da API. Com 55 medicamentos, 35 deles (como a Losartana) não podem ser selecionados. Corrija a `docs/issues/ISSUE-003-catalogo-medicamentos-so-primeira-pagina.md` **antes** desta tarefa, ou como primeira parte dela. Sem isso, a tela entregue só funciona para os 20 medicamentos mais recentes. Regra do projeto: **API primeiro, frontend depois.** Se `POST /medications/{id}/stock-entries` ou `expected_stock_quantity` ainda não existirem na API, pare e avise.

**Contexto:** a TASK-717 criou a entrada de estoque por delta atômico e passou a exigir `expected_stock_quantity` quando o ajuste absoluto muda o saldo. Hoje o frontend soma no cliente (`saldo lido + quantidade`) e envia o valor absoluto, o que pode sobrescrever uma baixa feita nesse intervalo. Esta tarefa troca as duas telas para o novo contrato.

Além disso, **corrige um bug de frontend** que impede descontinuar um medicamento pela interface (seção 3).

**Contrato da API (TASK-717):**

* `POST /medications/{id}/stock-entries` com `{ quantity, expected_stock_unit, lot_number?, expiration_date?, storage_location_id? }` → **201** com o medicamento atualizado. Erros: 403 (sem permissão ou outra unidade), 422 (`quantity` inválida; `expected_stock_unit` ausente; `medication`: `Stock cannot be added to a discontinued medication.`; `storage_location_id` inválido) e **409** (`The stock unit changed. Reload the medication and review the quantity.`, quando a unidade mudou desde que o cliente a leu).
* `PUT /medications/{id}`: sempre que `stock_quantity` estiver presente, exige `expected_stock_unit`, inclusive quando o saldo for igual ao atual. Unidade divergente → **409** (`The stock unit changed. Reload the medication and review the quantity.`). Se o saldo for **diferente** do atual, exige também `expected_stock_quantity`. Saldo esperado desatualizado → **409** (`The stock changed since it was loaded. Reload the medication and try again.`); expectativa obrigatória ausente → 422. `expected_stock_quantity` enviado é sempre comparado, mesmo quando o novo saldo é igual ao atual, e sua presença sem `stock_quantity` resulta em 422. Sem expectativa de saldo e com saldo igual e unidade esperada válida, o campo de saldo é ignorado.
* O resource do medicamento devolve `stock_quantity` como string decimal (`"485.00"`); converta para número na camada de API, uma vez.
* `status` válido do medicamento: `active` ou `discontinued` (nunca `inactive`).

**Código de referência:**

* `web/src/modules/medications/views/StockEntryView.vue` (`submit`, `StockEntryPayload`)
* `web/src/modules/medications/views/MedicationEditView.vue` (`initialForm`, carga da linha 62, `submit`)
* `web/src/modules/medications/api.ts` (`updateMedication`, `MedicationPayload`) e `store.ts` (`loadStockAndCatalog`)
* `web/src/modules/medications/domain/stock.ts` (`isActiveMedication`)
* `web/src/modules/medications/messages.ts` e `web/src/i18n/catalogs/*/errors.ts`
* testes: `web/src/modules/medications/__tests__/StockEntryView.test.ts`, `MedicationEditView.test.ts`, `useMedicationsStore.test.ts`, `web/src/i18n/__tests__/locales.test.ts`

## Tarefa: TASK-718 — Entrada de estoque e edição de medicamento no novo contrato

### 1. Tela de entrada de estoque

Em `StockEntryView.vue`:

* `submit` deixa de ler o saldo do catálogo e de somar no cliente. Passa a chamar `POST /medications/{id}/stock-entries` (nova função em `api.ts`, ex. `createStockEntry`) com `quantity`, `expected_stock_unit` (unidade do medicamento selecionado carregada ao preencher a entrada), `lot_number` (vem de `batch_number` do formulário, aparado, vazio vira omitido), `expiration_date` (vazio omitido) e `storage_location_id` (zero/vazio omitido).
* Os campos `manufactured_at`, `supplier`, `invoice` e `notes` ficam **desabilitados**, com explicação visível via i18n de que ainda não podem ser registrados. Não permita preenchê-los nem os envie. Mantenha a estrutura visual; não crie persistência nesta tarefa.
* Depois do sucesso, recarregue o catálogo (`store.loadStockAndCatalog()`), mostre o toast de sucesso e navegue como hoje.
* **409 de unidade alterada:** mostre o erro traduzido, recarregue os dados do medicamento, limpe a quantidade e exija revisão na unidade atual antes de uma nova tentativa; não reenvie automaticamente.
* **Erros traduzidos** (catálogos pt-BR e en, via `extractApiErrorLocalized`): medicamento descontinuado (422 em `medication`), `quantity` inválida, `storage_location_id` inválido, 403.
* Anti clique duplo: o botão já usa `submitting`; mantenha e cubra com teste.
* A lista de medicamentos da tela deve oferecer só medicamentos ativos (já usa `isActiveMedication`); mantenha.

### 2. Tela de edição do medicamento (ajuste absoluto)

Em `MedicationEditView.vue`:

* Ao carregar o medicamento, guarde o saldo carregado (`loadedStockQuantity`, número).
* Em `submit`, envie `stock_quantity` **somente se o usuário alterou o campo** (valor diferente de `loadedStockQuantity`). Nesse caso envie também `expected_stock_quantity = loadedStockQuantity` e `expected_stock_unit` com a unidade carregada junto do saldo (guarde-a separadamente da unidade editável). Se não alterou, **não envie `stock_quantity`** (evita o 409 por um campo que a pessoa nunca tocou).
* **409** (saldo mudou): mostre a mensagem traduzida, **recarregue o medicamento** e atualize apenas `loadedStockQuantity` e o campo de saldo com o valor atual, além da unidade de referência carregada; preserve todas as outras edições locais, como nome, lote, unidade e status; **preserve** o texto do erro depois da recarga; não salve nada. Se a recarga falhar, mostre a mensagem do erro original.
* **409 de unidade no ajuste absoluto:** preserve as demais edições e peça revisão explícita da unidade e do saldo; não reenvie automaticamente.
* **422 em `expected_stock_quantity`**: mensagem traduzida genérica (não deve ocorrer com o fluxo acima, mas não pode aparecer em inglês).
* Depois de salvar com sucesso, atualize `loadedStockQuantity` e a unidade de referência com os valores devolvidos pela API.
* Texto de ajuda curto no campo de saldo: alterar o saldo aqui é uma **correção de inventário**; para registrar uma entrada de compra, use "Entrada de estoque".

### 3. Correção: descontinuar medicamento pela interface

Hoje `MedicationEditView.vue` carrega `active: medication.status !== "inactive"` e salva `status: form.active ? "active" : "inactive"`. O enum da API só tem `active` e `discontinued`, então:

* desativar o medicamento envia `"inactive"` e a API devolve **422**, ou seja, **não é possível descontinuar um medicamento pela tela**;
* um medicamento `discontinued` é carregado com o interruptor **ligado** (`"discontinued" !== "inactive"`), mostrando o estado errado.

**Correção:**

* carregar: `active: medication.status === "active"` (use `isActiveMedication` de `domain/stock.ts` se couber, sem criar helper novo);
* salvar: `status: form.active ? "active" : "discontinued"`;
* o rótulo/aviso do interruptor deve deixar claro que descontinuar **para de gerar doses** do medicamento nas prescrições (texto via i18n, curto);
* procure outros usos de `"inactive"` ligados a medicamento no módulo e corrija; **não** altere `inactive` de outras entidades (funcionário, residente etc.).

### Testes

**Vitest:**

* **Entrada de estoque:** `submit` chama `POST .../stock-entries` com o payload correto (sem somar saldo no cliente, sem `supplier`/`invoice`/`notes`/`manufactured_at`); campos vazios são omitidos; sucesso recarrega o catálogo e mostra o toast; 422 de descontinuado, de quantidade e de local mostram mensagem traduzida; duplo clique dispara **uma** requisição.
* **Mais de 20 medicamentos:** com 55 medicamentos ativos (3 páginas da API), todos aparecem e podem ser selecionados na Entrada de estoque, inclusive os que ficam fora da primeira página (dependência da ISSUE-003).
* **Edição:** sem mudar o saldo, o `PUT` **não** envia `stock_quantity` nem `expected_stock_quantity`; mudando o saldo, envia saldo, saldo esperado e unidade esperada carregados; 409 mostra a mensagem traduzida, recarrega o formulário e **mantém a mensagem** depois da recarga, inclusive se a recarga falhar; sucesso atualiza `loadedStockQuantity`.
* **Conflito:** após 409 de saldo, os demais campos editados permanecem intactos; falha de recarga preserva o formulário e o erro original. Após 409 de unidade na entrada, a quantidade é limpa e a nova unidade aparece antes do reenvio.
* **Campos indisponíveis:** fornecedor, nota fiscal, observações e fabricação estão desabilitados, explicados e ausentes do payload.
* **Status:** desligar o interruptor envia `status: "discontinued"` (nunca `"inactive"`); medicamento `discontinued` carrega com o interruptor **desligado**; `active` carrega ligado.
* **i18n:** paridade de chaves pt-BR/en (`locales.test.ts`) e nenhuma string literal nova em componente.
* Os testes existentes continuam passando; ajuste apenas fixtures que dependiam do comportamento antigo (soma no cliente, `"inactive"`).

### Arquivos alterados

* `web/src/modules/medications/api.ts` (`createStockEntry`, `expected_stock_quantity` e `expected_stock_unit` no payload, conversão de `stock_quantity` string para número)
* `web/src/modules/medications/views/StockEntryView.vue`
* `web/src/modules/medications/views/MedicationEditView.vue`
* catálogos i18n (`messages.ts` do módulo e `errors.ts`, pt-BR e en)
* testes listados acima

### Critérios de aceite

* [ ] `npm run test` e `npm run lint` passam em `web/`.
* [ ] A paridade de chaves pt-BR/en continua verde.
* [ ] Registrar uma entrada de estoque nunca envia um saldo absoluto calculado no cliente.
* [ ] Todos os medicamentos ativos da unidade podem ser escolhidos na Entrada de estoque, inclusive quando há mais de 20.
* [ ] Editar o medicamento sem mexer no saldo não envia `stock_quantity`; mexendo, envia `expected_stock_quantity` e trata o 409 sem perder a mensagem.
* [ ] É possível descontinuar e reativar um medicamento pela tela, e o estado do interruptor reflete o status real.
* [ ] Nenhuma mensagem em inglês da API chega à interface e nenhuma string literal visível nova em `.vue`/`.ts`.

### O que NÃO fazer nesta tarefa

* Não altere a API (`api/`) nem os contratos das TASK-715 e 717.
* Não persista `supplier`, `invoice`, `notes` nem `manufactured_at`; mantenha-os desabilitados com explicação visível.
* Não crie tela de histórico de entradas nem relatório de movimentação.
* Não mude `MedicationCreateView.vue` (o cadastro inicial continua enviando o saldo inicial).
* Não altere o uso de `inactive` em outras entidades.
* Não adicione dependências.

### Implantação

Publique junto à API da TASK-717, seguindo o plano coordenado da TASK-715. Verifique edição sem alteração de saldo, ajuste com conflito, entrada por delta e clientes recarregados antes de retomar escritas.

### Entrega

Trabalhe na branch `feature/TASK-718-frontend-stock-entry-and-medication-edit`, **criada a partir da base que já contém as TASK-716 e 717**. Não coloque alterações em staging, não faça commit, push ou PR sem autorização. Mensagem sugerida: `feat: use atomic stock entry and fix medication discontinue toggle`. Na entrega, liste os arquivos alterados e o resultado de cada comando.
