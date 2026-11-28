# TASK-731a — API: armário inicial, bloqueio de exclusão com medicamentos e realocação

**Status:** Planejada\
**Branch:** `feature/TASK-731a-storage-locations-api`\
**Depende de:** nada (pode ser feita em paralelo à [TASK-730a](TASK-730a-initial-stock-entry-api.md)).\
**Referências:** [TASK-731b](TASK-731b-storage-locations-web.md) (tela), `FacilityService::create`, `StorageLocationController`, `StorageLocationPolicy`, `StorageLocationResource`, `StorageLocationSeeder` (armários de demonstração), `api/tests/Feature/StorageLocation*`.

## Contexto

Dois problemas encontrados com a API publicada na Hostinger:

- **Instituição sem armário.** Uma instituição nova nasce sem nenhum local de armazenamento. Em produção, o primeiro medicamento foi cadastrado antes de existir um armário, e a entrada de estoque não tinha onde guardar o produto. Os armários de exemplo do `StorageLocationSeeder` são dados de demonstração e não rodam em produção.
- **Exclusão de armário com medicamentos.** `DELETE /api/storage-locations/{id}` faz a exclusão lógica sem olhar os medicamentos (`StorageLocationController::destroy`). Os medicamentos continuam com o `storage_location_id` do armário excluído, mas a API devolve o armário como vazio, e o remédio fica "sem armário" sem ninguém ter decidido isso.

## Escopo

### 1. Armário Geral da instituição

- Ao criar uma instituição pela aplicação (`FacilityService::create`), criar na mesma transação um local ativo **Armário Geral** (`code` `general`, ícone `shelves`). Se a criação do armário falhar, a instituição também não é criada.
- Para instituições já existentes: uma migration de dados cria o Armário Geral só nas instituições não excluídas que **não tenham nenhum local ativo e não excluído**. Instituições que já têm armário (como a de produção, com o "Armário Geral" cadastrado à mão) não mudam.
- Unicidade: `storage_locations` tem índice único `(facility_id, code)`, que inclui registros excluídos logicamente. Se o código `general` já estiver ocupado na instituição, usar o próximo livre (`general_2`, `general_3`…).
- O Armário Geral é um armário comum: pode ser renomeado, desativado e excluído pelas regras atuais. Não é recriado em atualizações da instituição nem em deploys seguintes (a migration roda uma vez).
- Medicamentos existentes não mudam de armário nem de saldo.

### 2. Contagem de medicamentos vinculados

- `GET /api/storage-locations` e `GET /api/storage-locations/{id}` passam a devolver `linked_medications_count` (inteiro): medicamentos não excluídos da mesma instituição com esse `storage_location_id`, incluindo os descontinuados e os de saldo zero.

### 3. Bloqueio da exclusão

- `DELETE /api/storage-locations/{id}` mantém a policy atual (só admin da mesma instituição). Depois de autorizar:
  - **com** medicamento vinculado: responder **409** com `code: "STORAGE_LOCATION_HAS_MEDICATIONS"`, mensagem em inglês e `linked_medications_count`; nada é excluído e não há evento de exclusão;
  - **sem** medicamento vinculado: exclusão lógica, resposta e auditoria (`RecordModified` `delete`) como hoje.

### 4. Realocação

- Nova rota `POST /api/storage-locations/{storageLocation}/reassign` com:
  - `target_storage_location_id` (obrigatório): armário **ativo**, não excluído, da mesma instituição e diferente da origem;
  - `medication_ids` (opcional): lista de medicamentos vinculados à origem a mover; ausente, move todos.
- Autorização: a mesma de editar armários (`StorageLocationPolicy::update` na origem e no destino).
- Efeito: troca o `storage_location_id` dos medicamentos escolhidos para o destino. Saldo, unidade, lote e validade não mudam. Medicamentos de saldo zero e descontinuados também podem ser movidos.
- Resposta: quantos medicamentos foram movidos e a contagem que restou na origem (`linked_medications_count`).
- Erros 422: destino inválido (inativo, excluído, de outra instituição ou igual à origem) e `medication_ids` com medicamento que não está na origem ou é de outra instituição.
- Auditoria: `RecordModified` (`update`) para cada medicamento movido, com os eventos existentes (regra do `AGENTS.md` para `Medication*`).

## Testes (Pest)

- Instituição criada pela aplicação recebe exatamente um Armário Geral ativo; uma falha ao criá-lo desfaz a criação da instituição.
- Migration de dados: cria o Armário Geral em instituição sem local ativo; não cria em instituição que já tem; usa `general_2` quando `general` está ocupado por um local excluído; rodar de novo não duplica.
- Atualizar a instituição não recria um Armário Geral excluído.
- `linked_medications_count`: conta descontinuados e saldo zero, não conta medicamentos excluídos nem de outra instituição.
- `DELETE`: 409 com o código e a contagem quando há vínculo, sem `RecordModified` de exclusão; exclusão normal sem vínculo; policy atual preservada (não admin e outra instituição recebem 403).
- Realocação: move todos ou só os escolhidos; preserva saldo, unidade, lote e validade; 422 para cada destino inválido e para medicamento fora da origem; 403 para papel sem permissão e para armário de outra instituição; `RecordModified` por medicamento movido; depois de mover tudo, o `DELETE` exclui o armário.
- Isolamento entre instituições em todas as rotas e `RecordAccessed` nas consultas, como já fazem os testes do módulo.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Toda instituição nova tem um Armário Geral, e as existentes sem armário ganham um no deploy.
- [ ] Não é possível excluir um armário com medicamentos vinculados; a API diz quantos são.
- [ ] Os medicamentos podem ser realocados para outro armário ativo, sem mudar o saldo, e depois o armário vazio pode ser excluído.
- [ ] Deploy na Hostinger com `deploy/api/deploy.sh` (a migration de dados roda no deploy) antes da TASK-731b.

## Fora do escopo

- Tratamento de concorrência (travas para exclusão e vínculo simultâneos): fora do MVP, salvo pedido explícito.
- Transferência parcial de quantidade e saldo separado por armário ou por lote.
- Armário na edição do medicamento.
