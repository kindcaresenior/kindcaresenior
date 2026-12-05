# TASK-731a — API: armário inicial, bloqueio de exclusão com medicamentos e realocação

**Status:** Concluída (mergeada na `develop`, `4e391c7`). Publicada na Hostinger (`c26c61c`).\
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
- Unicidade: `storage_locations` tem índice único `(facility_id, code)`, que inclui registros excluídos logicamente. Se o código `general` já estiver ocupado na instituição, usar o próximo livre (`general_2`, `general_3`…). A comparação ignora maiúsculas, como a collation padrão do MySQL/MariaDB (`GENERAL` ocupa `general`).
- O Armário Geral é um armário comum: pode ser renomeado, desativado e excluído pelas regras atuais. Não é recriado em atualizações da instituição nem em deploys seguintes (a migration roda uma vez).
- Medicamentos existentes não mudam de armário nem de saldo.

### 2. Contagem de medicamentos vinculados

- `GET /api/storage-locations` e `GET /api/storage-locations/{id}` passam a devolver `linked_medications_count` (inteiro): medicamentos não excluídos da mesma instituição com esse `storage_location_id`, incluindo os descontinuados e os de saldo zero.

### 3. Bloqueio da exclusão

- `DELETE /api/storage-locations/{id}` mantém a policy atual (só admin da mesma instituição). Depois de autorizar:
  - **com** medicamento vinculado: responder **409** com `code: "STORAGE_LOCATION_HAS_MEDICATIONS"`, mensagem em inglês e `linked_medications_count`; nada é excluído e não há evento de exclusão;
  - **sem** medicamento vinculado: exclusão lógica, resposta e auditoria (`RecordModified` `delete`) como hoje.

### 3b. Bloqueio da desativação

Um armário só pode ser **desativado** se estiver vazio, pela mesma regra da exclusão. A regra vale só na **transição de ativo para inativo** (`is_active` atual `true` e o payload com `is_active: false`). A tela sempre envia `is_active`, inclusive quando só o nome muda: um `PATCH` com `is_active: false` num armário que já estava inativo (por exemplo, com vínculos antigos) não é bloqueado, para que ele continue podendo ser renomeado.

- **com** medicamento vinculado: **409** com `code: "STORAGE_LOCATION_HAS_MEDICATIONS"`, mensagem em inglês e `linked_medications_count`; o armário continua ativo e não há evento de alteração;
- **sem** medicamento vinculado: desativa como hoje;
- outras alterações (nome, descrição, ícone) e a reativação continuam livres.

Desde a TASK-730a, o estoque só entra em armário ativo (cadastro com estoque inicial, entrada de estoque e troca de armário na edição). Com este bloqueio, um armário inativo nunca fica com medicamentos.

### 3c. Sempre um armário ativo

A instituição precisa ter **pelo menos um armário ativo** o tempo todo. Desativar ou excluir um armário **ativo** só é permitido se ele estiver vazio **e** a instituição tiver outro armário ativo (na prática: dois armários ativos, um deles vazio, para remover o vazio).

- Desativar (transição de ativo para inativo) ou excluir o **último** armário ativo da instituição: **409** com `code: "STORAGE_LOCATION_LAST_ACTIVE"` e mensagem em inglês; nada muda e não há evento.
- Ordem das checagens: primeiro os vínculos (`STORAGE_LOCATION_HAS_MEDICATIONS`, seção 3), depois o último ativo. Um armário com medicamentos responde com a contagem; um vazio que é o último ativo responde `STORAGE_LOCATION_LAST_ACTIVE`.
- Excluir um armário **inativo** e vazio não muda a quantidade de armários ativos e continua permitido.
- A contagem considera só armários não excluídos, ativos e da mesma instituição.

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
- Último armário ativo: desativar ou excluir o único armário ativo (vazio) responde 409 `STORAGE_LOCATION_LAST_ACTIVE` sem alterar nada; com um segundo armário ativo, o vazio pode ser desativado e excluído; excluir um armário inativo vazio continua permitido mesmo com um só ativo; armários de outra instituição não contam.
- Desativação: 409 com o código e a contagem quando há vínculo, sem alterar `is_active` nem emitir evento; desativa sem vínculo; renomear e reativar continuam livres; renomear um armário já inativo com vínculos (payload com `is_active: false`) é aceito.
- `DELETE`: 409 com o código e a contagem quando há vínculo, sem `RecordModified` de exclusão; exclusão normal sem vínculo; policy atual preservada (não admin e outra instituição recebem 403).
- Realocação: move todos ou só os escolhidos; preserva saldo, unidade, lote e validade; 422 para cada destino inválido e para medicamento fora da origem; 403 para papel sem permissão e para armário de outra instituição; `RecordModified` por medicamento movido; depois de mover tudo, o `DELETE` exclui o armário.
- Isolamento entre instituições em todas as rotas e `RecordAccessed` nas consultas, como já fazem os testes do módulo.

### Comandos

`docker compose exec api php artisan test` e `docker compose exec api ./vendor/bin/pint --test`.

## Critérios de aceite

- [ ] Toda instituição nova tem um Armário Geral, e as existentes sem armário ganham um no deploy.
- [ ] Não é possível excluir nem desativar um armário com medicamentos vinculados; a API diz quantos são.
- [ ] A instituição nunca fica sem armário ativo: o último armário ativo não pode ser desativado nem excluído.
- [ ] Os medicamentos podem ser realocados para outro armário ativo, sem mudar o saldo, e depois o armário vazio pode ser excluído.
- [ ] Deploy na Hostinger com `deploy/api/deploy.sh` (a migration de dados roda no deploy) antes da TASK-731b.

## Fora do escopo

- Tratamento geral de concorrência (ex.: exclusão de armário ao mesmo tempo que um medicamento é vinculado a ele): fora do MVP. Exceções feitas na revisão, por serem baratas e protegerem regras desta task: a checagem de remoção trava os armários ativos da instituição (`lockForUpdate`) na mesma transação da gravação, para que duas remoções simultâneas não deixem a instituição sem armário ativo; e a realocação trava os medicamentos da origem e só move (e conta) os que continuam nela. As travas não têm efeito no SQLite dos testes, então a corrida em si não é testada.
- Transferência parcial de quantidade e saldo separado por armário ou por lote.
- Armário na edição do medicamento.
