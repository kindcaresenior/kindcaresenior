## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Esta tarefa é **somente de API** (`api/`, Laravel 13, Pest, MySQL em produção e SQLite `:memory:` nos testes). O frontend é a **TASK-721**.

Respeite estritamente o `AGENTS.md`, em especial:

* **API só em inglês**: nomes de colunas, chaves JSON, mensagens e comentários;
* controllers finos (Request → Service → Resource), um `FormRequest` por endpoint, **Policy** para autorização (nunca checar papel no controller);
* `facility_id` nunca vem do cliente; o isolamento entre unidades passa pelo residente;
* tarefas que tocam `NursingNote` **devem** ter testes de Policy e de auditoria (`RecordAccessed`/`RecordModified` via `Event::fake()` + `assertDispatched`), sem criar classe de evento nova;
* "hoje"/"dia" é o dia no **fuso do sistema** (`SystemSettingsService::timezone()`), com datas gravadas em UTC; veja `DashboardSummaryService` e o filtro `date` de `NursingNoteController::index`.

**Fonte da verdade:** este documento. Se algo aqui divergir do código, siga o código existente e aponte a divergência na entrega.

## Tarefa: TASK-720 — Sinais vitais estruturados (API)

### Por que

Hoje os sinais vitais **não existem como dado**. O formulário da aba de evoluções (`NursingNotesSection.vue`) monta, dentro do texto livre da nota, um bloco assim:

```
[SINAIS_VITAIS]
PA: 120/80
FC: 72
Temp: 36.5
SpO2: 98
[/SINAIS_VITAIS]
Texto livre da evolução…
```

e o frontend o lê com expressões regulares (`web/src/modules/nursing-notes/domain/vitals.ts` e uma cópia dentro de `NursingNotesSection.vue`). A API não sabe que isso existe. Consequências: valores são texto sem validação (`PA: 12080`, `Temp: 365` entram); não há consulta por período nem série histórica; relatórios e gráficos de evolução do residente são impossíveis; o card "Sinais vitais" da ficha só olha as evoluções já carregadas (primeira página de 15), podendo omitir uma aferição válida mais antiga (ISSUE-011, achado 3).

Esta tarefa cria a **tabela de sinais vitais**, grava na mesma transação da evolução, e expõe a leitura. Ela **não** altera o frontend (TASK-721), **não** cria gráficos nem relatórios (tarefa futura sobre estes dados) e **não** define limites clínicos de alerta.

### Decisões de produto já tomadas

* Cada aferição é **uma linha** em `vital_signs`, com colunas tipadas e **todas opcionais** (nem toda aferição mede tudo).
* Sinais desta versão: pressão arterial (sistólica e diastólica), frequência cardíaca, temperatura, saturação de oxigênio, frequência respiratória e glicemia.
* Quem grava: o mesmo que cria/edita a evolução (`NursingNotePolicy`: criar = `admin`, `nurse`, `caregiver`; editar/excluir = `admin`, `nurse`). Quem lê: `admin`, `nurse`, `caregiver`.
* O horário da aferição (`measured_at`) é, nesta versão, o `recorded_at` da evolução. A coluna existe para uma tarefa futura permitir editá-lo.
* A importação dos sinais já gravados em texto nas notas antigas **faz parte desta tarefa** (comando Artisan, seção 5).

### 1. Banco

Migration `create_vital_signs_table`, model `VitalSign` (com `SoftDeletes`), factory e relação `NursingNote::vitalSign()` (hasOne) / `VitalSign::nursingNote()`.

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | id | |
| `resident_id` | FK `residents` (`constrained()`) | obrigatória |
| `nursing_note_id` | FK `nursing_notes`, **única**, nullable | uma aferição por evolução |
| `recorded_by` | FK `users`, nullable | autor da evolução |
| `measured_at` | datetime (UTC) | obrigatória |
| `systolic_pressure` | unsigned smallint, nullable | mmHg |
| `diastolic_pressure` | unsigned smallint, nullable | mmHg |
| `heart_rate` | unsigned smallint, nullable | bpm |
| `temperature` | decimal(4,1), nullable | °C |
| `oxygen_saturation` | unsigned tinyint, nullable | % |
| `respiratory_rate` | unsigned tinyint, nullable | rpm |
| `blood_glucose` | unsigned smallint, nullable | mg/dL |
| timestamps + `deleted_at` | | |

* Índice `(resident_id, measured_at)`.
* Pelo menos um sinal deve estar preenchido (a linha vazia nunca é gravada; ver seção 2).
* Nomes e unidades são em inglês e fixos (a unidade vai na documentação, não em coluna). Valores nunca são traduzidos.

### 2. Gravação junto da evolução

`POST` e `PUT /residents/{resident}/nursing-notes[/{nursingNote}]` passam a aceitar, **opcionalmente**, `vital_signs`:

```json
{ "note": "…", "shift": "morning", "recorded_at": "…",
  "vital_signs": { "systolic_pressure": 120, "diastolic_pressure": 80, "heart_rate": 72,
                   "temperature": 36.5, "oxygen_saturation": 98,
                   "respiratory_rate": 16, "blood_glucose": 95 } }
```

* Regras de validação (limites de **plausibilidade**, para barrar erro de digitação; não são limites clínicos): `systolic_pressure` 40–300; `diastolic_pressure` 20–200 e **menor** que a sistólica quando ambas vierem (e uma não vem sem a outra); `heart_rate` 20–250; `temperature` 30–45 (uma casa decimal); `oxygen_saturation` 50–100; `respiratory_rate` 4–80; `blood_glucose` 10–1500. Todos `nullable|numeric`; inteiros onde a coluna é inteira. Mensagens em inglês (`Illuminate` padrão) para o frontend traduzir.
* **Forma exata das regras.** Centralize os limites numa classe `App\Http\Requests\Rules\VitalSignRules` (ou trait equivalente) com constantes públicas (`SYSTOLIC_MIN = 40`, …) e um método `rules(): array` usado pelos dois FormRequests:

  ```php
  'vital_signs'                    => ['sometimes', 'nullable', 'array'],
  'vital_signs.systolic_pressure'  => ['nullable', 'integer', 'between:40,300', 'required_with:vital_signs.diastolic_pressure'],
  'vital_signs.diastolic_pressure' => ['nullable', 'integer', 'between:20,200', 'required_with:vital_signs.systolic_pressure', 'lt:vital_signs.systolic_pressure'],
  'vital_signs.heart_rate'         => ['nullable', 'integer', 'between:20,250'],
  'vital_signs.temperature'        => ['nullable', 'numeric', 'decimal:0,1', 'between:30,45'],
  'vital_signs.oxygen_saturation'  => ['nullable', 'integer', 'between:50,100'],
  'vital_signs.respiratory_rate'   => ['nullable', 'integer', 'between:4,80'],
  'vital_signs.blood_glucose'      => ['nullable', 'integer', 'between:10,1500'],
  ```

  Confira que `lt` com a sistólica ausente/nula não quebra (a regra `required_with` já cobre a ausência; se `lt` falhar com valor nulo do outro lado, aplique-a só quando ambas vierem, via `Rule::when` ou `sometimes`).
* **Chaves desconhecidas são ignoradas, não rejeitadas.** Atenção: com `'vital_signs' => 'array'`, o `validated()` do Laravel devolve o array **inteiro**, inclusive chaves sem regra. O service deve filtrar com `Arr::only($data['vital_signs'], VitalSignRules::FIELDS)` antes de gravar. Não use `array:campo1,campo2…` (isso transformaria chave desconhecida em 422).
* **Mensagens esperadas** (a TASK-721 vai mapeá-las em `web/src/shared/errors.ts`): `between` → `The vital signs.systolic pressure field must be between 40 and 300.`; `lt` → `The vital signs.diastolic pressure field must be less than 120.`; `required_with` → `The vital signs.systolic pressure field is required when vital signs.diastolic pressure is present.`; `decimal` → `The vital signs.temperature field must have 0-1 decimal places.`; `integer`/`numeric` já existentes. Não customize as mensagens; **copie as mensagens reais** de um teste 422 para a entrega, para a TASK-721 usar sem adivinhar. A chave do erro no JSON é `vital_signs.<campo>`.
* **"Vazio" é definido assim:** depois do `Arr::only`, todos os valores são `null` (ou o objeto é `null`/`[]`). Num `POST`, vazio é igual a ausente (nenhuma linha é criada).
* **Service de escrita.** Hoje a criação e a edição das notas ficam dentro de `NursingNoteController`. Mova a escrita para `App\Services\NursingNoteWriteService` (`create(Resident, User, array)`, `update(Resident, NursingNote, User, array)`, `delete(Resident, NursingNote, User)`), deixando o controller só com Request → Policy → Service → Resource. Siga `MedicationStockService` como padrão: `DB::transaction(...)` em volta da gravação e **`DB::afterCommit(fn () => RecordModified::dispatch(...))`** para todos os eventos de auditoria (das notas e dos sinais vitais), para que um rollback nunca deixe auditoria de linha inexistente. Os eventos e a ordem que as notas disparam hoje não mudam.
* **Concorrência (edição, exclusão e importação).** A transação e a chave única não bastam: o importador pode selecionar uma nota ativa, outra requisição excluí-la, e o importador gravar a aferição de uma nota já excluída. Regras:
  * `update` e `delete` do service começam a transação **travando a nota**: `NursingNote::whereKey($id)->lockForUpdate()->first()`. Se ela não existir mais (excluída no meio), responda `404`. Depois travam a linha de sinais vitais da nota (`VitalSign::withTrashed()->where('nursing_note_id', $id)->lockForUpdate()->first()`) antes de criar, atualizar, restaurar ou excluir.
  * O importador processa **cada nota na sua própria transação**: trava a nota com `lockForUpdate()` (a consulta padrão já exclui as excluídas logicamente), **revalida** dentro da transação que ela continua ativa, que o texto ainda tem o bloco e que não existe linha (`withTrashed()`), e só então insere. Se a revalidação falhar, a nota é contada como `skipped` com motivo (`note_deleted`, `already_has_row`).
  * Capture `Illuminate\Database\UniqueConstraintViolationException` na inserção (importador ou criação por edição) e trate como "já existe linha": o importador conta como `skipped`, e a escrita relê a linha travada e segue como atualização/restauração.
  * Ordem de travamento sempre **nota → linha de sinais vitais**, nos três caminhos, para não haver deadlock.
  * O SQLite dos testes ignora `lockForUpdate`, então os testes cobrem a **revalidação**: extraia `importNote(int $noteId): ImportResult` e chame-o depois de excluir a nota (nada é gravado, resultado `note_deleted`) e depois de criar a linha por outra via (nenhuma segunda linha, resultado `already_has_row`).
* **Criar:** nota e `vital_signs` na **mesma transação**; falha em um desfaz o outro. `measured_at = recorded_at` da nota; `recorded_by = autor`.
* **Editar:** chave **ausente** = não mexe nas medições; objeto com valores = cria ou atualiza a linha da nota; objeto todo nulo/vazio = **exclui** a linha (soft delete). Distinga "ausente" de "vazio" com `array_key_exists('vital_signs', $validated)`, não com `filled()`. Ao atualizar a nota com `recorded_at` novo, a linha existente acompanha (`measured_at = recorded_at`), mesmo sem `vital_signs` no corpo.
* Na atualização, a linha de sinais vitais é **substituída por inteiro** pelos valores enviados: campo omitido ou `null` dentro do objeto vira `null` na coluna (o formulário sempre envia o retrato completo). Documente isso no PHPDoc do service.
* **Excluir a nota** também exclui (soft delete) a sua linha de sinais vitais, na mesma transação, com `RecordModified(VitalSign::class, $vital->id, …, 'delete')`.
* **Recriar após exclusão lógica:** como `nursing_note_id` é único, adicionar de novo sinais vitais a uma evolução cuja linha foi excluída **restaura** a linha existente (`restore()` + atualização dos valores, `recorded_by` e `measured_at`), nunca insere uma segunda linha. Use `withTrashed()` ao procurar a linha da nota. Teste: criar, remover (objeto vazio), readicionar e conferir que há uma única linha, não excluída, com os novos valores e eventos de auditoria `delete` e depois `update`/`create` coerentes.
* Auditoria: além dos eventos que as notas já disparam, dispare `RecordModified(VitalSign::class, $vital->id, $resident->id, $userId, 'create'|'update'|'delete')`. **Id da linha**, nunca texto (a coluna `audit_logs.model_id` é inteira).
* **Não** altere `NursingNotePolicy`. Os novos campos entram nos `FormRequest` existentes (`StoreNursingNoteRequest`, `UpdateNursingNoteRequest`), preferencialmente numa regra compartilhada (trait ou classe de regras) para não duplicar os limites.
* `NursingNoteResource` ganha `vital_signs` (objeto ou `null`, só quando a relação estiver carregada) com os mesmos sete campos, **numéricos** (temperatura como número, não como string), mais `measured_at`. As listagens de notas passam a carregar a relação sem N+1.
  * O cast `decimal:1` do Eloquent devolve **string** (`"36.5"`): no resource use `(float)` para `temperature` e `(int)` para os inteiros, preservando `null`. Crie um `VitalSignResource` reaproveitado pelo `NursingNoteResource` (aninhado) e pelos endpoints de leitura, para os campos saírem iguais nos dois lugares.
  * `measured_at` em ISO 8601 (`toISOString()`/`toISO8601String()`, mesmo formato de `recorded_at`).
  * `index`, `store` e `update` de notas carregam a relação **incluindo as linhas excluídas logicamente**: `->with(['author', 'vitalSign' => fn ($q) => $q->withTrashed()])`. O campo `vital_signs` deve aparecer como `null` nas notas sem aferição ativa (relação carregada, valor nulo ou linha excluída), e **ausente** só quando a relação não foi carregada (`whenLoaded`).
  * **`vital_signs_status`** (novo, sempre presente quando a relação está carregada): `"recorded"` (linha ativa), `"removed"` (linha excluída logicamente: alguém removeu a aferição de propósito) ou `"none"` (a nota nunca teve linha). É assim que o frontend distingue "aferição removida" de "nota antiga ainda não importada": o bloco `[SINAIS_VITAIS]` do texto só pode ser lido como aferição quando o status é `"none"`. Em `"recorded"` e `"removed"` o bloco é apenas histórico do texto.
* **O texto da nota nunca é alterado pela API por causa dos sinais vitais.** O bloco legado é histórico: nem a escrita, nem a importação o removem. (A TASK-721 também não o remove; a exibição decide pelo `vital_signs_status`.)

### 3. Leitura

* `GET /residents/{resident}/vital-signs` (Policy `NursingNotePolicy::view`): paginada (15), mais recente primeiro (`measured_at` desc, `id` desc), filtro opcional `from` e `to` (`Y-m-d`, **dia no fuso do sistema**, `to` inclusivo; mesma técnica de intervalo `[início, fim)` em UTC do filtro `date` das evoluções, correta na mudança de horário de verão). Cada item: os sete campos, `measured_at`, `nursing_note_id` e `recorded_by` (`{ id, name }`, nunca outros campos de `User`).
* `GET /residents/{resident}/vital-signs/latest`: a **aferição mais recente** do residente (um objeto, ou `data: null` se não houver). É um retrato único, não "o último valor de cada sinal".
* Registre as rotas dentro do grupo `residents/{resident}` e **antes** de qualquer parâmetro que colida com `latest`.
* Auditoria de leitura: `RecordAccessed(VitalSign::class, null, $resident->id, $userId, 'view')` nos dois endpoints.
* Isolamento: residente de outra unidade → 403/404 como nas demais rotas do residente.

### 4. Texto de erro e rótulos no frontend (aviso para a TASK-721)

O `VitalSign` aparece no feed/histórico de atividades pelo nome da classe. Não faz parte desta tarefa, mas registre na entrega que a TASK-721 precisa acrescentar o rótulo `App\Models\VitalSign` em `home.activity.models` (a ausência de rótulo mostra o nome cru da classe).

### 5. Importação dos sinais vitais antigos

Comando `php artisan vital-signs:import-legacy {--dry-run} {--resident=}`:

* Percorre as `NursingNote` **não excluídas** que ainda não têm linha em `vital_signs` e cujo `note` contém `[SINAIS_VITAIS]…[/SINAIS_VITAIS]`.
* Lê `PA:` (formato `120/80` ou `120x80`, tolerando espaços), `FC:`, `Temp:` (aceitando vírgula decimal), `SpO2:`, e também `FR:` e `Glicemia:` se existirem. Valores com unidade colada (`98%`, `36,5 °C`, `72 bpm`, `120/80 mmHg`) são normalizados. Linhas vazias (`FC:` sem valor) são ignoradas, não são erro.
* A extração fica numa classe pura e testável (`App\Support\LegacyVitalSignsParser::parse(string $note): array{values: array, errors: list<string>}`), não dentro do comando.
* Aplica **as mesmas regras de plausibilidade da seção 2** (reuse `VitalSignRules` com `Validator::make`, sem duplicar os limites). Aferição com algum valor inválido **não é importada** e é listada (id da nota e motivo); não corrija valores automaticamente.
* **Caso esperado no banco real:** PA em cmHg (`12x8`, `12/8`), comum no Brasil. Sai como `systolic_pressure` 12, fora da faixa, e a nota é listada com erro. **Não** multiplique por 10. A contagem desses casos no `--dry-run` é um dado que a entrega deve informar.
* Motivos de erro como códigos fixos em inglês (`invalid_format:<campo>`, `out_of_range:<campo>`, `diastolic_not_lower`, `pressure_incomplete`), impressos numa tabela (`note_id`, `resident_id`, `reason`, valor bruto).
* **Idempotente** (a coluna `nursing_note_id` é única) e processa em blocos (`chunkById`). A busca de notas sem linha considera também as linhas **excluídas logicamente** (`withTrashed()`): uma aferição removida de propósito **não** é recriada ao reexecutar a importação. Com `--dry-run` não grava nada e imprime o resumo (importadas, ignoradas, com erro).
* `measured_at = recorded_at` da nota, `recorded_by = author_id`. **Não altera** o texto da nota.
* Sem eventos de auditoria por linha na importação (os dados já são auditados como notas); informe o resumo na saída e documente a decisão na entrega.
* Testes com blocos válidos, vírgula decimal, PA mal formada, valor fora da faixa, nota sem bloco, nota excluída, `--dry-run` e reexecução (sem duplicar) e reexecução após a linha ter sido excluída logicamente (não recria).

### Arquivos esperados

| Tipo | Arquivo |
|---|---|
| Migration | `api/database/migrations/<data>_create_vital_signs_table.php` |
| Model / factory | `api/app/Models/VitalSign.php`, `api/database/factories/VitalSignFactory.php`; `NursingNote::vitalSign()` e `Resident::vitalSigns()` |
| Regras | `api/app/Http/Requests/Rules/VitalSignRules.php`; `StoreNursingNoteRequest` e `UpdateNursingNoteRequest` passam a usá-la |
| Requests de leitura | `IndexVitalSignRequest` (`from`, `to`: `nullable|date_format:Y-m-d`, `to` `after_or_equal:from`) e `LatestVitalSignRequest` (sem parâmetros) |
| Service | `api/app/Services/NursingNoteWriteService.php` (escrita); `api/app/Services/VitalSignQueryService.php` (leitura e intervalo de datas) |
| Controller | `api/app/Http/Controllers/Api/VitalSignController.php` (`index`, `latest`), autorizando pela `NursingNotePolicy::view` |
| Resource | `api/app/Http/Resources/VitalSignResource.php` |
| Importação | `api/app/Support/LegacyVitalSignsParser.php`, `api/app/Console/Commands/ImportLegacyVitalSigns.php` |
| Testes | `api/tests/Feature/VitalSignApiTest.php`, `api/tests/Feature/NursingNoteVitalSignsTest.php`, `api/tests/Feature/ImportLegacyVitalSignsTest.php`, `api/tests/Unit/LegacyVitalSignsParserTest.php`; `NursingNoteApiTest.php` continua passando sem alteração de expectativas (só acréscimos) |

### Ordem sugerida

1. Migration, model, factory e relações; `migrate:fresh` e `migrate:rollback`.
2. `VitalSignRules` + FormRequests + testes de validação.
3. `NursingNoteWriteService` (transação + `afterCommit`), controller enxuto e testes de gravação/auditoria. Rode `NursingNoteApiTest` para garantir zero regressão.
4. Resource aninhado e eager loading, com o teste de N+1.
5. Endpoints de leitura com intervalo no fuso do sistema.
6. Parser legado (testes unitários primeiro) e comando.
7. `php artisan test` e `./vendor/bin/pint --test`.

### Testes (Pest)

* **Policy:** `admin`, `nurse`, `caregiver` leem; `familiar`, `kitchen`, `nutritionist` recebem 403; criar/editar/excluir seguem a policy das notas (`caregiver` cria, só `admin`/`nurse` editam e excluem).
* **Isolamento:** nada de outra unidade em nenhuma resposta, inclusive na listagem e no `latest`.
* **Gravação:** nota com e sem `vital_signs`; transação (falha na validação não deixa nota nem linha); atualização, remoção e exclusão da nota; objeto vazio tratado como ausente.
* **Validação:** cada faixa, diastólica maior que a sistólica, uma pressão sem a outra, temperatura com duas casas, `vital_signs` com chave desconhecida ignorada.
* **Leitura:** ordenação estável, paginação, `from`/`to` no fuso do sistema (inclusive 23:30 locais e a transição de horário de verão), `latest` com e sem dados.
* **Auditoria:** `RecordModified` com o id da linha e `RecordAccessed` nas leituras. Nenhum evento é disparado quando a transação falha (simule uma exceção dentro do service e confira `Event::assertNotDispatched`).
* **Chave ausente × vazia no `PUT`:** sem `vital_signs` não altera a linha; `vital_signs: null` e `vital_signs: {}` excluem; mudar `recorded_at` atualiza `measured_at`.
* **`vital_signs_status`:** `none` numa nota sem linha, `recorded` com linha ativa, `removed` depois de `PUT` com `vital_signs: null`, e de volta a `recorded` ao readicionar (linha restaurada).
* **Sequência completa remoção × importação:** nota antiga com bloco válido → importação cria a linha (`recorded`) → `PUT` com `vital_signs: null` (`removed`) → reexecução do importador **não** recria (`removed` continua) → o texto da nota é idêntico ao original em todos os passos.
* **Concorrência (revalidação):** `importNote` sobre nota excluída depois da seleção não grava; sobre nota que ganhou linha depois da seleção não duplica; `PUT`/`DELETE` sobre nota excluída no meio respondem 404 sem tocar em `vital_signs`.
* **Parser legado** (unitário): `120/80`, `120 x 80`, `12x8` (fora da faixa), `36,5 °C`, `98%`, linha vazia, bloco sem fechamento, texto sem bloco.
* **N+1:** número de queries constante ao listar notas com sinais vitais.
* **Resource:** números (não strings), `vital_signs` ausente quando a relação não está carregada, nenhum campo extra de `User`.
* `docker compose exec api php artisan test` e `./vendor/bin/pint --test` passam.

### Critérios de aceite

* [ ] Tabela, model, factory e relações criados; `migrate:fresh` e `migrate:rollback` funcionam.
* [ ] Criar/editar nota com sinais vitais grava nas duas tabelas na mesma transação; valores impossíveis dão 422 com mensagem em inglês.
* [ ] `GET .../vital-signs` e `.../vital-signs/latest` respeitam policy, isolamento, fuso do sistema e auditoria.
* [ ] `NursingNoteResource` devolve `vital_signs` sem N+1; as notas existentes continuam respondendo como antes (campo `null`).
* [ ] O comando de importação é idempotente, tem `--dry-run` e lista o que não importou.
* [ ] `NursingNoteResource` devolve `vital_signs_status` (`recorded`/`removed`/`none`), e uma aferição removida nunca volta por importação.
* [ ] Edição, exclusão e importação travam e revalidam a nota dentro da transação.
* [ ] O texto das notas nunca é alterado por causa dos sinais vitais.

### Implantação

A importação é **pré-requisito para liberar a TASK-721**: o card da ficha passa a ler só `/vital-signs/latest`, então uma aferição antiga válida só aparece nele depois de importada. Documente no PR (e em `docs/modules/` ou no README de operação, se houver) o passo `php artisan vital-signs:import-legacy --dry-run` seguido da execução real, logo depois do `migrate`, em cada ambiente.
* [ ] Nenhuma alteração em `NursingNotePolicy` nem em eventos de auditoria novos.

### O que NÃO fazer nesta tarefa

* Não altere o frontend (TASK-721) nem remova o bloco `[SINAIS_VITAIS]` das notas existentes.
* Não crie endpoint de criação avulsa de aferição (a gravação é pela evolução).
* Não implemente séries, gráficos, relatórios, card no dashboard, faixas de referência nem alertas clínicos.
* Não permita editar `measured_at` separado da evolução.
* Não aceite `facility_id` nem `resident_id` do cliente no corpo.
* Não adicione dependências.

### Melhorias futuras (fora do escopo)

1. Série por dia (mínimo, máximo, média), gráfico de tendência na ficha, relatório e card no dashboard.
2. Faixas de referência configuráveis pela instituição e alerta de valor fora da faixa.
3. Aferição avulsa e `measured_at` editável.
4. Peso, dor (escala) e outros sinais, como novas colunas.

### Entrega

Trabalhe numa branch `feature/TASK-720-vital-signs-api` criada a partir da `develop`. Prepare as alterações para commit seguindo Conventional Commits (`feat: add structured vital signs api`) e **aguarde aprovação antes de commitar, fazer push ou abrir o PR**. Na entrega informe: resultado dos testes e do Pint, o resumo de uma execução do comando de importação com `--dry-run` no banco de desenvolvimento (sem gravar, incluindo quantas notas falharam por PA em cmHg), **as mensagens 422 reais** de cada regra de sinais vitais (para a TASK-721), e o que ficou só em testes automatizados.
