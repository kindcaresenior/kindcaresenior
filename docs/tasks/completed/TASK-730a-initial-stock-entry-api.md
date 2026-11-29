# TASK-730a — API: estoque inicial do cadastro registrado como entrada de estoque

**Status:** Concluída (mergeada na `develop`, `441682c`). Publicada na Hostinger (`c26c61c`).\
**Branch:** `feature/TASK-730a-initial-stock-entry-api`\
**Referências:** [TASK-717](TASK-717-stock-entry-atomic-delta.md) (entrada atômica), [TASK-718](TASK-718-frontend-stock-entry-and-medication-edit.md) (tela de entrada), [TASK-730b](TASK-730b-initial-stock-entry-web.md) (tela de cadastro), `StoreMedicationRequest`, `MedicationController::store`, `MedicationStockService::addEntry`, `StoreStockEntryRequest`, `api/tests/Feature/MedicationStockEntryTest.php`.

## Contexto

O cadastro do medicamento (`POST /api/medications`) aceita `stock_quantity` e grava o saldo direto no medicamento, sem lote, validade nem armário. A entrada de estoque (`POST /api/medications/{id}/stock-entries`) é o caminho certo para o saldo entrar, mas o cadastro passa por fora dela.

Fluxo combinado com o usuário (a tela fica na [TASK-730b](TASK-730b-initial-stock-entry-web.md)): no cadastro, um interruptor "Registrar entrada de estoque". Desligado, o medicamento nasce com saldo 0. Ligado, o usuário informa a quantidade inicial (maior que zero) e os campos obrigatórios da entrada de estoque, e a API registra essa entrada pelo mesmo serviço da tela "Registrar Entrada de Estoque".

## Escopo

### Validação do cadastro (`StoreMedicationRequest`)

- `stock_quantity` continua opcional, com padrão 0.
- Com `stock_quantity` maior que 0, passam a ser **obrigatórios**, com as mesmas regras de `StoreStockEntryRequest`:
  - `lot_number` (texto, até 100);
  - `expiration_date` (data);
  - `storage_location_id` (armário **ativo**, não excluído, da instituição do usuário, mesma regra `exists` da entrada de estoque).
- Faltando qualquer um, responder 422 por campo, em inglês, sem criar o medicamento.
- Com `stock_quantity` maior que 0, o medicamento não pode ser criado como `discontinued`: 422 no campo `status` ("A medication with initial stock cannot be created as discontinued."), a mesma regra da entrada de estoque, que recusa estoque em medicamento descontinuado. Sem estoque inicial, cadastrar como descontinuado continua permitido.
- A autorização (`MedicationPolicy::create`) roda no `authorize()` do `StoreMedicationRequest`, **antes** da validação: quem não pode cadastrar recebe 403 com qualquer payload, inclusive com quantidade e sem os campos da entrada.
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

Se a entrada falhar (validação do serviço, saldo acima do máximo), nada é gravado: nem o medicamento, nem o saldo.

**Auditoria:** depois do commit, `RecordModified` `create` e, se houve estoque, `RecordModified` `update`, **nessa ordem**, num único callback de pós-commit (o `addEntry` usa uma transação aninhada, e o Laravel roda os callbacks dela antes dos da externa). Em rollback, nenhum dos dois é emitido. Para isso, a regra da entrada (lock, checagens, novo saldo) fica num método sem transação nem evento (`applyEntry`), usado tanto pelo `addEntry` quanto pelo cadastro.

### Armário ativo para guardar estoque

Ajuste feito junto com a TASK-730b, depois da revisão: o estoque só entra num armário **ativo**.

- `StoreMedicationRequest` (estoque inicial) e `StoreStockEntryRequest` (entrada de estoque) passam a exigir `is_active = true` no `exists` do `storage_location_id`.
- Na entrada de estoque vale o armário que **fica vinculado** ao medicamento depois da entrada: `storage_location_id` informado precisa ser um armário ativo (`null` não é aceito, porque desvincularia o armário somando saldo); omitido, mantém o atual, e então o atual precisa existir, não estar excluído e estar ativo. Caso contrário, 422 em `storage_location_id`.
- Na edição, um `storage_location_id` que já falhou na validação (ex.: lista) não chega à consulta do armário: responde 422, nunca 500.
- `UpdateMedicationRequest`: trocar o medicamento para outro armário exige um armário ativo, não excluído e da mesma instituição ("The storage location must be active." / "The storage location must belong to the same facility as the user."). Manter o armário atual é sempre permitido, mesmo que ele tenha sido desativado depois.
- O bloqueio da desativação de armário com medicamentos é da [TASK-731a](TASK-731a-storage-locations-api.md).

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
- `facility_id` enviado no payload é ignorado; usuário sem permissão de criar recebe 403, inclusive com quantidade e sem os campos da entrada, e com payload vazio (autorização antes da validação).
- Quantidade maior que 0 com `status` `discontinued`: 422 em `status` e nada criado; descontinuado sem estoque inicial continua sendo criado.
- Auditoria: `create` antes de `update` na ordem de emissão e em `audit_logs`; nenhum evento em rollback.
- Revisar os testes que criam medicamento com saldo pelo `POST /api/medications` (há 10 arquivos de teste que usam `stock_quantity`): os que enviam quantidade maior que 0 passam a enviar lote, validade e armário.
- Manter verdes `MedicationStockEntryTest`, `MedicationDoseStockTest` e os testes do relatório de estoque.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Nenhum medicamento nasce com saldo maior que 0 sem lote, validade e armário, nem pela tela nem por chamada direta à API.
- [ ] O estoque inicial é gravado pelo mesmo serviço da entrada de estoque, na mesma transação do cadastro.
- [ ] Cadastro sem estoque inicial continua funcionando como hoje.
- [ ] Publicação coordenada com a TASK-730b (ver abaixo).

## Publicação coordenada com a TASK-730b

A SPA publicada hoje envia a quantidade inicial sem lote, validade e armário. Assim que esta API entra no ar, esse formulário passa a receber 422 ao cadastrar com quantidade maior que 0 (o cadastro sem quantidade continua funcionando). Por isso, 730a e 730b vão para produção juntas:

1. Mergear 730a e 730b na `develop` e validar as duas localmente.
2. Num horário de pouco uso, rodar `deploy/api/deploy.sh` e, logo em seguida, `deploy/web/deploy.sh`. A janela entre os dois é de poucos minutos (o build do frontend pode ser feito antes, com `deploy/web/deploy.sh --dry-run`).
3. **Abas abertas na versão anterior:** continuam com o formulário antigo até recarregar. Nelas, cadastrar com quantidade inicial recebe 422; o cadastro sem quantidade funciona. Avisar a equipe para recarregar a página (F5) depois da publicação. O `index.html` não é cacheado de forma persistente, então a recarga já traz a versão nova.
4. Conferir em produção: cadastro sem quantidade, cadastro com quantidade e os três campos, e cadastro com quantidade e um campo faltando (422).

## Fora do escopo

- Histórico de entradas (`medication_stock_entries`) e os campos hoje desabilitados na entrada de estoque: data de fabricação, fornecedor, nota fiscal e observações.
- Tornar lote, validade e armário obrigatórios na rota de entrada de estoque (`StoreStockEntryRequest` continua como está).
- Armário inicial da instituição, bloqueio de exclusão de armário com medicamentos e realocação: [TASK-731a](TASK-731a-storage-locations-api.md).
- Medicamentos já cadastrados com saldo sem lote (ex.: o primeiro cadastrado em produção): acerto manual, por ajuste de saldo e nova entrada.
