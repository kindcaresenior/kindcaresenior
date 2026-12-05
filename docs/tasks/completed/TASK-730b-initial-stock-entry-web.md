# TASK-730b — Web: interruptor "Registrar entrada de estoque" no cadastro do medicamento

**Status:** Concluída (mergeada na `develop`, `9dd7af2`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-730b-initial-stock-entry-web`\
**Depende de:** [TASK-730a](TASK-730a-initial-stock-entry-api.md) mergeada na `develop`.\
**Referências:** [TASK-718](TASK-718-frontend-stock-entry-and-medication-edit.md), `web/src/modules/medications/views/MedicationCreateView.vue`, `web/src/modules/medications/views/StockEntryView.vue`, `web/src/modules/medications/api.ts`, `web/src/modules/medications/messages.ts`.

## Contexto

Em `/medicamentos/novo`, a seção **"2. Controle de Estoque & Armazenamento"** tem quatro campos: **Quantidade Inicial em Estoque**, **Unidade de Medida / Dispensação**, **Estoque Mínimo para Alerta** e **Condições de Armazenamento**. A quantidade vai direto para o saldo, sem lote, validade nem armário.

Nem sempre o usuário tem todos os dados da entrada no momento do cadastro: às vezes só sabe que o medicamento existe. Por isso a entrada de estoque no cadastro é opcional e controlada por um interruptor.

## Escopo

### Interruptor "Registrar entrada de estoque"

- Na seção 2, acima dos quatro campos, um interruptor on/off **"Registrar entrada de estoque"**, **desligado por padrão**. Acessível: `role="switch"`, `aria-checked`, rótulo associado e operável por teclado.

### Interruptor desligado

- **Quantidade Inicial em Estoque** fica com **0** e **somente leitura**.
- Ao passar de ligado para desligado, a quantidade **volta para 0** e fica somente leitura de novo, e os campos da entrada de estoque somem e são limpos.
- Os campos da entrada de estoque não aparecem e não vão no payload.
- Unidade, estoque mínimo e condições de armazenamento funcionam como hoje.
- O cadastro envia `stock_quantity: 0`, e o medicamento nasce com saldo 0.

### Interruptor ligado

- **Quantidade Inicial em Estoque** fica editável e **obrigatória, maior que zero**.
- Aparecem os campos obrigatórios do formulário "Registrar Entrada de Estoque", com os mesmos rótulos, a mesma aparência e as mesmas regras de `StockEntryView.vue`:
  - **Número do Lote \***;
  - **Data de Validade \***;
  - **Local de Armazenamento de Destino \*** (armários ativos devolvidos pela API).
- Os campos hoje desabilitados na entrada de estoque (Data de Fabricação, Fornecedor / Fabricante, Nota Fiscal e Observações) não entram no cadastro: só serão incluídos quando a API passar a gravá-los.
- Sem nenhum armário ativo: mostrar o mesmo aviso da entrada de estoque, com o link para "Locais de Armazenamento", e bloquear o envio. Falha ao carregar os armários: mensagem com nova tentativa.
- O botão de salvar fica bloqueado (com os erros nos campos) até a quantidade ser maior que 0 e os três campos estarem preenchidos.
- O cadastro envia, num único `POST /api/medications`, `stock_quantity`, `lot_number`, `expiration_date` e `storage_location_id`. A API registra a entrada pelo serviço de entrada de estoque (TASK-730a).

### Implementação

- Extrair os três campos obrigatórios da entrada de estoque (com a lista de armários, o aviso sem armários e a validação) para um componente compartilhado, usado por `StockEntryView.vue` e por `MedicationCreateView.vue`, em vez de duplicar o markup.
- Erros 422 da API aparecem traduzidos no campo certo (`lot_number`, `expiration_date`, `storage_location_id`, `stock_quantity`, `status`).
- **Medicamento inativo:** o cadastro tem o interruptor **"Medicamento Ativo no Catálogo"** (`form.active`; desligado envia `status: "discontinued"`). A API recusa estoque inicial em medicamento descontinuado (422 em `status`). Com "Registrar entrada de estoque" ligado e "Medicamento Ativo no Catálogo" desligado, mostrar um aviso junto ao interruptor de ativo ("Para registrar estoque inicial, o medicamento precisa estar ativo.") e bloquear o envio até um dos dois mudar.
- Textos novos (rótulo e ajuda do interruptor) nos catálogos pt-BR e en.

## Testes (Vitest)

- Interruptor começa desligado, com a quantidade em 0 e somente leitura, e sem os campos da entrada.
- Ligar: a quantidade fica editável; os três campos aparecem; o envio é bloqueado com quantidade 0 ou vazia e com cada um dos três campos vazio.
- Ligar, preencher tudo e desligar: a quantidade volta a 0 e somente leitura, os campos somem, e o payload sai com `stock_quantity: 0` e sem lote, validade e armário.
- Ligado e preenchido: o payload leva quantidade, lote, validade e armário num único `POST`.
- Sem armários ativos: aviso com link e envio bloqueado; erro ao carregar armários: nova tentativa.
- 422 da API mostrado no campo certo, inclusive em `status`.
- "Registrar entrada de estoque" ligado com "Medicamento Ativo no Catálogo" desligado: aviso e envio bloqueado; religar o ativo libera.
- Interruptor operável por teclado e com `aria-checked` correto.
- `StockEntryView` continua passando nos testes atuais com o componente compartilhado.
- Paridade de chaves pt-BR/en.

### Comandos

Em `web/`: `npm run test`, `npm run lint` e `npm run build`.

## Critérios de aceite

- [ ] Com o interruptor desligado, a quantidade inicial é 0 e somente leitura, inclusive depois de ligar e desligar.
- [ ] Com o interruptor ligado, o cadastro exige quantidade maior que 0, lote, validade e armário, e grava a entrada de estoque.
- [ ] A tela "Registrar Entrada de Estoque" continua funcionando como hoje.
- [ ] Publicação coordenada com a TASK-730a: API e frontend em seguida, no mesmo horário (ver a seção "Publicação coordenada" da [TASK-730a](TASK-730a-initial-stock-entry-api.md)).

## Fora do escopo

- Data de fabricação, fornecedor, nota fiscal e observações (dependem de a API gravá-los).
- Armário na edição do medicamento.
- Armário inicial, modal de exclusão de armário e realocação: [TASK-731b](TASK-731b-storage-locations-web.md).
