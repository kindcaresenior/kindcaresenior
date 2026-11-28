# TASK-730a — API: estoque inicial do cadastro registrado como entrada de estoque

**Status:** Planejada\
**Branch:** `feature/TASK-730a-initial-stock-entry-api`\
**Referências:** [TASK-717](completed/TASK-717-stock-entry-atomic-delta.md) (entrada atômica), [TASK-718](completed/TASK-718-frontend-stock-entry-and-medication-edit.md) (tela de entrada), [TASK-730b](TASK-730b-initial-stock-entry-web.md) (tela de cadastro), `StoreMedicationRequest`, `MedicationController::store`, `MedicationStockService::addEntry`, `StoreStockEntryRequest`, `api/tests/Feature/MedicationStockEntryTest.php`.

## Contexto

O cadastro do medicamento (`POST /api/medications`) aceita `stock_quantity` e grava o saldo direto no medicamento, sem lote, validade nem armário. A entrada de estoque (`POST /api/medications/{id}/stock-entries`) é o caminho certo para o saldo entrar, mas o cadastro passa por fora dela.

Fluxo combinado com o usuário (a tela fica na [TASK-730b](TASK-730b-initial-stock-entry-web.md)): no cadastro, um interruptor "Registrar entrada de estoque". Desligado, o medicamento nasce com saldo 0. Ligado, o usuário informa a quantidade inicial (maior que zero) e os campos obrigatórios da entrada de estoque, e a API registra essa entrada pelo mesmo serviço da tela "Registrar Entrada de Estoque".

## Escopo

### Validação do cadastro (`StoreMedicationRequest`)

- `stock_quantity` continua opcional, com padrão 0.
- Com `stock_quantity` maior que 0, passam a ser **obrigatórios**, com as mesmas regras de `StoreStockEntryRequest`:
  - `lot_number` (texto, até 100);
  - `expiration_date` (data);
  - `storage_location_id` (armário não excluído da instituição do usuário, mesma regra `exists` da entrada de estoque).
- Faltando qualquer um, responder 422 por campo, em inglês, sem criar o medicamento.
- Com `stock_quantity` 0 ou ausente, o cadastro não exige nem usa `lot_number`, `expiration_date` e `storage_location_id`: se vierem, são ignorados (o medicamento nasce sem lote, validade e armário).

### Gravação (`MedicationController::store` ou um método de serviço chamado por ele)

Numa única transação:

1. Criar o medicamento com `stock_quantity = 0` (os demais campos do cadastro como hoje; `facility_id` do usuário).
2. Se a quantidade informada for maior que 0, chamar `MedicationStockService::addEntry` com:
   - `quantity` = a quantidade informada;
   - `expected_stock_unit` = a unidade do medicamento recém-criado;
   - `lot_number`, `expiration_date` e `storage_location_id` vindos do formulário;
   - o usuário autenticado.
3. Responder 201 com o medicamento como hoje (`MedicationResource`, com `storageLocation` carregado), já com o saldo, o lote, a validade e o armário gravados pela entrada.

Se a entrada falhar (validação do serviço, saldo acima do máximo), nada é gravado: nem o medicamento, nem o saldo. A auditoria continua: `RecordModified` de criação do medicamento e o `RecordModified` que o `addEntry` já dispara depois do commit.

### O que não muda

- `POST /api/medications/{id}/stock-entries` mantém o contrato atual.
- `PUT/PATCH /api/medications/{id}` mantém o ajuste de saldo atual.
- Factories e seeders não mudam.

## Testes (Pest)

- Cadastro sem `stock_quantity` ou com 0: cria o medicamento com saldo 0, sem lote, validade e armário, mesmo que esses campos venham no payload.
- Cadastro com quantidade maior que 0 e os três campos: cria o medicamento com o saldo, o lote, a validade e o armário; o saldo veio pelo `addEntry` (por exemplo, o evento `RecordModified` de `update` disparado depois do commit, além do de criação).
- Cadastro com quantidade maior que 0 e sem lote, sem validade ou sem armário: 422 no campo que falta e nenhum medicamento criado.
- Armário de outra instituição ou excluído: 422 e nenhum medicamento criado.
- Quantidade acima do máximo aceito pela entrada: 422 e nenhum medicamento criado.
- `facility_id` enviado no payload é ignorado; usuário sem permissão de criar recebe 403.
- Revisar os testes que criam medicamento com saldo pelo `POST /api/medications` (há 10 arquivos de teste que usam `stock_quantity`): os que enviam quantidade maior que 0 passam a enviar lote, validade e armário.
- Manter verdes `MedicationStockEntryTest`, `MedicationDoseStockTest` e os testes do relatório de estoque.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Nenhum medicamento nasce com saldo maior que 0 sem lote, validade e armário, nem pela tela nem por chamada direta à API.
- [ ] O estoque inicial é gravado pelo mesmo serviço da entrada de estoque, na mesma transação do cadastro.
- [ ] Cadastro sem estoque inicial continua funcionando como hoje.
- [ ] Deploy na Hostinger com `deploy/api/deploy.sh` antes do deploy da TASK-730b.

## Fora do escopo

- Histórico de entradas (`medication_stock_entries`) e os campos hoje desabilitados na entrada de estoque: data de fabricação, fornecedor, nota fiscal e observações.
- Tornar lote, validade e armário obrigatórios na rota de entrada de estoque (`StoreStockEntryRequest` continua como está).
- Armário inicial da instituição, bloqueio de exclusão de armário com medicamentos e realocação: [TASK-731a](TASK-731a-storage-locations-api.md).
- Medicamentos já cadastrados com saldo sem lote (ex.: o primeiro cadastrado em produção): acerto manual, por ajuste de saldo e nova entrada.
