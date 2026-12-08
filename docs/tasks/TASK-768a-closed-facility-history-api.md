# TASK-768a — API: consultar o histórico de instituições fechadas (Evoluções de Enfermagem)

**Status:** Implementada na branch, aguardando revisão.\
**Branch:** `feature/TASK-768a-closed-facility-history-api`\
**Tarefa-mãe:** [TASK-768](TASK-768-deleted-facility-history-report.md), com as decisões de 07/12/2026.\
**Referências:** `api/app/Policies/ReportPolicy.php`, `api/app/Http/Requests/Reports/NursingEvolutionReportRequest.php`, `api/app/Services/Reports/NursingEvolutionReportService.php`, `api/app/Http/Controllers/Api/Reports/NursingEvolutionReportController.php`, `api/app/Models/Facility.php` (`closed_at`, `operational()`), `api/routes/api.php` (grupo `reports`), `docs/modules/reports.md`, `AGENTS.md`.

## Decisões que esta task aplica

1. **Quem consulta outra unidade:** só quem tem o papel `admin` **e** a permissão `view closed facility history`. A permissão vale para todas as unidades fechadas. O admin sem unidade vinculada também pode, se tiver a permissão.
2. **Unidades possíveis:** a própria (pela regra atual) e as fechadas (com a permissão). Uma unidade em operação que não é a da pessoa nunca é aceita.
3. **Registros:** os mesmos da consulta atual.
4. **Auditoria:** o ID da instituição consultada vai em `model_id`.

## Escopo

### 1. Permissão e comando

- Criar a permissão `view closed facility history` (guard `web`, como os papéis) numa migration, como os papéis criados por migration. O `PermissionSeeder` também a cria, para `migrate:fresh --seed`.
- A permissão é sempre **direta** no usuário. Nenhum papel recebe essa permissão.
- Comando `php artisan reports:closed-history-access {email} {--revoke}`:
  - **conceder:** recusa, com mensagem e código de saída diferente de 0, um usuário inexistente, inativo ou que não seja admin;
  - **revogar (`--revoke`):** funciona para **qualquer usuário existente**, inclusive inativo ou que deixou de ser admin. Recusa só o e-mail inexistente;
  - limpa o cache de permissões do Spatie;
  - mostra quem tem a permissão depois da mudança.
- **Por que a revogação não tem restrição:** o `UserService` apaga os tokens ao inativar e sincroniza os papéis ao editar, mas não remove permissões diretas. Uma concessão antiga continua gravada, e voltaria a valer se a conta fosse reativada ou voltasse a ser admin. Por isso é preciso conseguir revogar de qualquer conta.
- Não há tela para conceder nesta task.

### 2. Regra única de autorização

Uma regra na `ReportPolicy`, usada por todos os pontos abaixo (lista de unidades, busca de residentes, consulta e CSV):

- `viewNursingEvolutionsOf(User $user, Facility $facility): bool`, avaliada **nesta ordem**:
  1. **unidade fechada** (`$facility->isClosed()`): `viewClosedFacilityHistory($user)`, mesmo que seja a unidade da pessoa. Assim um vínculo que tenha sobrado com uma unidade fechada nunca dispensa a permissão;
  2. **própria unidade em operação** (`$facility->id === $user->facility_id`): a regra atual, `viewNursingEvolutions`;
  3. qualquer outro caso: `false`.

  Hoje esse vínculo não deveria existir: o fechamento exige que não haja usuários ativos, e a reativação na unidade fechada é bloqueada. A ordem garante a regra mesmo assim.
- `viewClosedFacilityHistory(User $user): bool`: papel `admin` **e** `$user->hasDirectPermission('view closed facility history')`. A checagem comum do Spatie (`can`/`hasPermissionTo`) também aceitaria uma permissão herdada de papel, e a decisão é concessão individual. Serve também para saber se a pessoa sem unidade pode abrir o relatório.
- O acesso de entrada ao relatório passa a ser `viewNursingEvolutions($user) || viewClosedFacilityHistory($user)`. Hoje a regra exige unidade vinculada; a pessoa sem unidade só entra com a permissão.

### 3. Seleção da instituição (`facility_id`)

Em `NursingEvolutionReportRequest` (consulta e CSV):

`facility_id` é só uma **seleção a autorizar**: o valor do cliente nunca amplia o acesso. O `authorize()` do FormRequest roda antes das regras, então o contrato é definido em passos, sem consultar o banco com um valor malformado:

| Passo | Situação | Resposta |
|---|---|---|
| 1 | A pessoa não passa no acesso de entrada (seção 2). Inclui o admin sem unidade e sem a permissão | **403**, como hoje |
| 2 | **Ausente:** sem a chave, ou vazia (`facility_id=` vira `null` pelo `ConvertEmptyStringsToNull`) | Usa a unidade da pessoa, se tiver uma, com `viewNursingEvolutionsOf`. Pessoa sem unidade, mas com acesso ao piloto: **422 no campo `facility_id`** |
| 3 | **Malformado:** o que a regra `integer` do Laravel recusa (array como `facility_id[]=1`, texto, `1.0`), além de zero e negativo | **422 no campo `facility_id`**. Nenhuma busca de unidade é feita |
| 4 | **Bem formado**, mas a unidade não existe, está em operação e é de outra pessoa, ou está fechada sem a permissão | **A mesma recusa, 403** `"This action is unauthorized."`, com o mesmo corpo nos três casos. A resposta não diz se a unidade existe |
| 5 | Bem formado e permitido | Segue para as outras regras (período, residente etc.) |

**Mesmo critério nos dois passos, sem regra própria.** A validação usa a regra padrão `integer` com `min:1`. O `authorize()` usa o mesmo teste que essa regra faz por dentro (`filter_var($value, FILTER_VALIDATE_INT)`), e só resolve e autoriza a unidade quando ele passa; caso contrário, ignora o campo e deixa a validação recusar. O serviço e o controller usam sempre a unidade resolvida pelo request, nunca o valor cru de `facility_id`. Assim, um valor que passe pela validação (por exemplo `+1`, que vale 1) é sempre o mesmo que foi autorizado.

O `prepareForValidation` atual já lê o fuso horário das configurações; isso continua. "Nenhuma busca de unidade" vale para a tabela `facilities`.

**IDs sequenciais.** Os IDs das unidades são inteiros sequenciais, fáceis de adivinhar. O que impede a exploração é a recusa idêntica do passo 4: o ID não revela se a unidade existe. Trocar por UUID seria o ideal, mas fica para depois da validação do produto no mercado (decisão de 07/12/2026), e não entra nesta task.

**Auditoria:** respostas 403 ou 422 não geram evento. A consulta válida do passo 2 (própria unidade, sem `facility_id`) gera, como a seção 7 descreve.
- `resident_id` passa a ser validado na **unidade selecionada** (vínculo atual, `residents.facility_id`), não mais na unidade da pessoa.
- O request expõe a instituição resolvida, por exemplo `$request->facility(): Facility`. Serviço e controller usam só ela, nunca `$request->user()->facility_id`.

### 4. Lista de unidades do relatório

`GET /api/reports/nursing-evolutions/facilities`:

- Devolve as unidades que a pessoa pode consultar: a própria, se a regra atual permitir, e as fechadas, se ela tiver a permissão. Ordenadas por nome, com a própria primeiro.
- Cada item: `id`, `name`, `closed` (bool), `closed_at` (ou `null`), `is_own` (bool).
- Quem não passa no acesso de entrada recebe 403.
- Não muda `GET /api/facilities`, que continua sendo a lista operacional.

### 5. Busca de residentes do relatório

`GET /api/reports/nursing-evolutions/residents?facility_id=&search=`:

- Mesma resolução e mesma autorização da seção 3: sem ID e sem unidade dá 422; ID não permitido dá 403.
- Devolve só `id` e `name`, até 20 itens, filtrando pelo nome. Inclui residentes que saíram, sem os excluídos, como a consulta (decisão 3).
- Não muda `GET /api/residents`, que continua presa à unidade da pessoa.

### 6. Consulta e CSV

- `NursingEvolutionReportService` usa a instituição resolvida em `forReportPeriod(...)` e no resto da consulta.
- A resposta da consulta ganha `facility: { id, name, closed }` em `data`.
- **CSV:** duas colunas novas **no fim**, `facility_id` e `facility_name`, em todas as linhas e em toda exportação deste relatório, inclusive da própria unidade. As colunas atuais mantêm a ordem e o nome do arquivo não muda.
- A unidade fechada continua só para leitura: nada nesta task reabre, edita ou cria registros nela.

### 7. Auditoria

- `RecordAccessed::dispatch('report.nursing-evolutions', (string) $facility->id, null, (string) $user->id, $action)` na consulta (`view`) e no CSV (`export`), inclusive da própria unidade.
- A lista de unidades e a busca de residentes não geram evento: elas não abrem dado clínico além do nome.
- Uma requisição recusada (403 ou 422) não gera evento.

### 8. Documentação

- `docs/modules/reports.md`:
  - a exceção à regra "nenhum relatório aceita `facility_id` do cliente", com a regra de autorização;
  - os dois endpoints novos;
  - as colunas novas do CSV;
  - o `model_id` na auditoria;
  - o comando de concessão.
- `AGENTS.md`: na seção de `facility_id` derivado do usuário, acrescentar a exceção deste relatório, ao lado das exceções do admin.

## Testes (Pest)

- **Testes do contrato antigo que mudam, em `tests/Feature/Reports/NursingEvolutionReportTest.php`:**
  - o teste da linha 36 espera 200 ao enviar o ID de outra unidade em operação, porque hoje o filtro é ignorado. Ele vira dois: a regressão da própria unidade sem `facility_id` (200, igual a hoje) e a nova recusa com o ID de outra unidade (403);
  - o teste da linha 43 espera `modelId === null`. Passa a esperar o ID da unidade.
- **Por papel e permissão**, para a lista de unidades, a busca de residentes, a consulta e o CSV:
  - admin com a permissão, com e sem unidade vinculada;
  - admin sem a permissão, com e sem unidade vinculada. Sem unidade, recebe 403, não 422;
  - enfermagem e cuidador com a permissão concedida à força no teste. A permissão sem o papel admin não abre a unidade fechada;
  - admin cujo **papel** recebeu a permissão (não direta): não abre a unidade fechada;
  - familiar, nutricionista, cozinha e médico continuam recebendo 403, como hoje.
- **Recusas iguais:** uma unidade inexistente, uma em operação de outra pessoa e uma fechada sem a permissão recebem a mesma resposta, com o mesmo corpo.
- **Formato de `facility_id`:** `facility_id[]=1`, texto e zero dão 422 no campo `facility_id`; `facility_id=` (vazio) se comporta como ausente. Um caso com `%2B1` confere que o valor aceito pela validação é o mesmo que foi autorizado.
- **Sem `facility_id`, própria unidade:** consulta e CSV continuam gerando `RecordAccessed` com o ID da própria unidade.
- **Sem unidade:** com acesso ao piloto, consulta, CSV e busca de residentes sem `facility_id` dão 422 no campo `facility_id`, e nenhum `RecordAccessed` é disparado.
- **Precedência da unidade fechada:** um admin com permissão ainda vinculado a uma unidade que foi fechada (estado montado no teste) só consulta com a permissão; sem ela, recebe 403.
- **Isolamento:** com duas unidades com evoluções no mesmo período, o resumo, a tabela, a paginação, o CSV e a busca de residentes trazem só a selecionada.
- **Residente de outra unidade:** `resident_id` de outra unidade dá 422, também quando a unidade selecionada é a fechada.
- **CSV:** toda linha traz `facility_id` e `facility_name` no fim; as colunas anteriores estão na mesma ordem; o nome do arquivo não muda.
- **Auditoria:**
  - com `Event::fake()`: `RecordAccessed` com `modelId` = ID da unidade em `view` e `export`, inclusive para a própria unidade;
  - **sem** `Event::fake()`, como em `tests/Feature/Reports/ReportExportAuditTest.php`: a linha gravada em `audit_logs` tem `model_id` igual ao ID da unidade **selecionada**, diferente da unidade do ator.
- **Sem regressão:** a consulta da própria unidade, sem `facility_id`, devolve o mesmo de hoje para admin, enfermagem e cuidador, com o campo `facility` a mais.
- **Somente leitura:** consultar e exportar não alteram `closed_at`.
- **Comando:**
  - concede a um admin ativo e recusa conceder a usuário inexistente, inativo ou sem o papel admin;
  - revoga de um usuário inativo e de um que deixou de ser admin; recusa só o e-mail inexistente;
  - uma concessão revogada não volta a valer ao reativar a conta ou devolver o papel admin.

## Fora do escopo

- A tela (TASK-768b).
- Outros relatórios.
- Concessão por unidade ou tela para conceder a permissão.
- Atribuição das evoluções por período (TASK-769).
- Trocar os IDs sequenciais por UUID: depois da validação no mercado.

## Critérios de aceite

- [x] A permissão existe por migration e no seeder. O comando concede só a admin ativo e revoga de qualquer usuário existente.
- [x] A policy exige a permissão direta, e a regra da unidade fechada vem antes da regra da unidade própria.
- [x] Uma única regra na `ReportPolicy` decide a lista de unidades, a busca de residentes, a consulta e o CSV.
- [x] Admin com a permissão consulta e exporta as evoluções de uma unidade fechada; sem a permissão, ou sem o papel admin, recebe 403.
- [x] Unidade inexistente, em operação de outra pessoa ou fechada sem permissão: a mesma recusa.
- [x] Sem unidade e sem `facility_id`, com acesso ao piloto: 422 no campo `facility_id`, sem auditoria. Sem acesso ao piloto: 403.
- [x] O `authorize()` e a validação usam o mesmo critério de inteiro. Malformado dá 422; bem formado e não permitido dá o mesmo 403; o serviço usa só a unidade resolvida pelo request.
- [x] Respostas 403 e 422 não geram auditoria; a consulta e o CSV da própria unidade sem `facility_id` geram.
- [x] Com duas unidades no mesmo período, tudo mostra só a selecionada.
- [x] O CSV traz `facility_id` e `facility_name` no fim de toda linha, sem mudar as colunas anteriores.
- [x] A auditoria grava o ID da unidade selecionada em `model_id`, na consulta e no CSV, com teste do evento e da linha em `audit_logs`.
- [x] Os dois testes do contrato antigo foram atualizados como descrito.
- [x] A consulta da própria unidade continua igual para todos os papéis.
- [x] `docs/modules/reports.md` e `AGENTS.md` descrevem a exceção.
- [x] Pest e Pint passam.

## Implementação

- A permissão `view closed facility history` (guard `web`) é criada pela migration `2026_12_07_000001_create_view_closed_facility_history_permission` e pelo `PermissionSeeder`. O nome fica em `ReportPolicy::CLOSED_FACILITY_HISTORY_PERMISSION`.
- O comando `reports:closed-history-access` (`ClosedFacilityHistoryAccess`) concede só a admin ativo e revoga de qualquer usuário existente. A revogação também alcança uma conta excluída logicamente, para que uma restauração não traga a concessão de volta. Ao fim, limpa o cache do Spatie e lista quem tem a permissão, inclusive contas excluídas que ainda a tenham (ajuste da revisão).
- A `ReportPolicy` ganhou `viewNursingEvolutionsReport` (acesso de entrada), `viewNursingEvolutionsOf` (unidade fechada primeiro, depois a própria em operação) e `viewClosedFacilityHistory` (papel `admin` e `hasDirectPermission`).
- A seleção da unidade fica no trait `Requests/Reports/Concerns/SelectsNursingEvolutionFacility`, usado pela consulta, pelo CSV e pela busca de residentes. O `authorize()` só busca a unidade quando `filter_var(..., FILTER_VALIDATE_INT)` passa e o valor é maior que zero; a validação usa `integer` e `min:1`, e `required` quando a pessoa não tem unidade. O request expõe `facility()`, e o `resident_id` é validado nessa unidade.
- O serviço e o controller usam só `$request->facility()`. A consulta devolve `data.facility`, o CSV ganha `facility_id` e `facility_name` no fim e a auditoria grava o ID da unidade em `model_id`.
- Endpoints novos: `GET /api/reports/nursing-evolutions/facilities` (lista filtrada pela mesma regra da policy) e `GET /api/reports/nursing-evolutions/residents` (até 20, por nome). Nenhum dos dois audita.
- Testes: os dois testes do contrato antigo foram atualizados, os cabeçalhos de CSV esperados ganharam as colunas novas, e foram criados `ClosedFacilityHistoryReportTest` e `ClosedFacilityHistoryAccessCommandTest`.
- Documentação: `docs/modules/reports.md` e `AGENTS.md`.

## Resultado da validação

- Pest passou com 1.890 testes e 9.274 asserções (`--parallel --processes=4`).
- Pint aprovou 572 arquivos.
