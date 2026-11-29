# TASK-732 — Web: remover os campos indisponíveis da entrada de estoque

**Status:** Concluída (mergeada na `develop`, `a2a9353`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-732-stock-entry-remove-unavailable-fields`\
**Depende de:** nada (a API não muda).\
**Referências:** `web/src/modules/medications/views/StockEntryView.vue`, `web/src/modules/medications/messages.ts`, `web/src/modules/medications/__tests__/StockEntryView.test.ts`, [TASK-718](TASK-718-frontend-stock-entry-and-medication-edit.md) (que deixou os campos desabilitados), [TASK-717](TASK-717-stock-entry-atomic-delta.md) (contrato da API).

## Contexto

A tela **Registrar Entrada de Estoque** mostra quatro campos sempre desabilitados, cada um com o aviso "Ainda não é possível registrar este campo.":

- Data de Fabricação (`#stock-manufactured`)
- Fornecedor / Fabricante (`#stock-supplier`)
- Nota Fiscal / Documento (`#stock-invoice`)
- Observações / Conferência do Lote (`#stock-notes`)

A TASK-718 os manteve só para preservar o layout aprovado no Stitch. A API não grava nenhum deles (TASK-717), e eles não entram no envio. Na tela, parecem uma funcionalidade quebrada.

A data de fabricação não muda nenhuma decisão de uso: a validade, que já é obrigatória, diz se o medicamento pode ser usado, e o lote identifica o produto em um recolhimento. Fornecedor, nota fiscal e observações só fazem sentido com um controle de compras, que hoje não existe.

## Escopo

### Tela

- Remover de `StockEntryView.vue` os quatro campos, com seus rótulos, placeholders e avisos (`data-test="field-unavailable-hint"`).
- Remover do estado do formulário (`StockEntryPayload` e `initialForm` locais da view) as propriedades `manufactured_at`, `supplier`, `invoice` e `notes`.
- Reorganizar o layout sem deixar buracos:
  - a linha "Quantidade + Fabricação" fica só com a quantidade;
  - a linha "Fornecedor + NF" some;
  - a ordem dos campos restantes não muda: medicamento, quantidade, lote, validade, armário de destino.
- Usar só os tokens que já existem no `@theme` de `web/src/style.css`. O Stitch continua sendo a referência visual dos campos que ficam.

### Textos

- Remover de `medications.stockEntry`, nos dois idiomas (pt-BR e en): `manufacturedAtLabel`, `supplierLabel`, `supplierPlaceholder`, `invoiceLabel`, `invoicePlaceholder`, `notesLabel`, `notesPlaceholder` e `unavailableFieldHint`.
- Remover `expirationAfterManufacturing`, que não é usada em nenhum lugar.
- Antes de remover cada chave, confirmar com `grep` que nenhum outro arquivo a usa. As chaves `notesLabel`/`notesPlaceholder` de outros grupos (por exemplo, o agendamento) **ficam**.

### Envio

- Nada muda: a requisição para `POST /api/medications/{id}/stock-entries` continua com os mesmos campos.

## Testes (Vitest)

- A tela renderiza os cinco campos que ficam (`field-medication`, `field-quantity`, `field-batch`, `field-expiration`, `field-location`) e **não** renderiza `field-manufactured`, `field-supplier`, `field-invoice`, `field-notes` nem `field-unavailable-hint`.
- O teste da ISSUE-012 (campo de data sem ícone de calendário duplicado) passa a verificar só `#stock-expiration`.
- O teste do envio continua garantindo que a requisição não leva `stock_quantity`, `supplier`, `invoice`, `notes` nem `manufactured_at`.
- Os testes de validação, sucesso, erros 422 e duplo clique continuam passando sem mudança de comportamento.
- Paridade de chaves pt-BR/en (`locales.test.ts`).

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] A tela de entrada de estoque não mostra nenhum campo desabilitado nem o aviso "Ainda não é possível registrar este campo.".
- [ ] O layout fica sem espaços vazios nas linhas onde ficavam os campos removidos.
- [ ] A entrada de estoque continua funcionando igual (mesma validação e mesma requisição).
- [ ] Nenhuma chave de tradução órfã nem faltando nos dois idiomas.
- [ ] Deploy na Hostinger com `deploy/web/deploy.sh`.

## Fora do escopo

- Gravar data de fabricação, fornecedor, nota fiscal ou observações na API. Se forem necessários, entram numa task de API própria, que primeiro decida se o dado fica no medicamento ou num registro de cada entrada.
- Data de abertura do frasco e prazo de uso depois de aberto.
- Mudanças no cadastro do medicamento (TASK-730b), que já não tem esses campos.
- Mudanças na API.
