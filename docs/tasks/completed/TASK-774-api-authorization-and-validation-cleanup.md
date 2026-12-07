# TASK-774 — Padronizar autorização e validação nos controllers da API

**Status:** Concluída na branch da tarefa, aguardando revisão. Opção B.\
**Branch:** `refactor/TASK-774-api-authorization-and-validation-cleanup`\
**Referências:** controllers em `api/app/Http/Controllers/Api/`: `AllergyController`, `HealthRecordController`, `NursingNoteController`, `PrescriptionController`, `HydrationLogController`, `MealIngestionLogController`, `NutritionalPrescriptionController`, `MedicationController`, `MedicationScheduleController`, `MedicationStockAlertController`, `ResidentController`, `AuditLogController`, `DashboardSummaryController`, `KitchenProductionController`, `SeniorNutriDashboardController`. Também os FormRequests citados abaixo e `web/src/shared/errors.ts`.

## Origem

Esta task junta os achados de padronização de uma análise da API feita por outro agente em 07/12/2026. Conferi a análise no código, e uma segunda revisão conferiu esta task no mesmo dia.

Os arquivos mortos (`AuthServiceProvider`, `Handler.php`) ficam na TASK-773, que deve entrar antes. Sem ela, trocar para `$this->authorize()` passaria pelo Gate com um `Gate::before` de admin pronto para ser registrado.

## Regra desta task: o contrato de status não muda

Nenhum pedido pode passar a receber outro código de status por causa desta task. Isso vale em particular para estas precedências de hoje:

| Endpoint | Ordem de hoje | Exemplo |
|---|---|---|
| `index` de residentes, medicamentos, horários e alertas de estoque | **403 antes de 422** | Usuário sem permissão com filtro inválido recebe 403 |
| Escritas clínicas aninhadas no residente (`health-records`, `nursing-notes`, `prescriptions`, alergias) | **422 antes de 403 e antes do 404 de vínculo.** O FormRequest tem `authorize(): true` e valida; o controller só depois autoriza e confere o vínculo (`assertOwned`). Se o registro da rota **não existe**, o binding devolve 404 antes do FormRequest, e isso também não muda | Usuário sem permissão, registro existente e do mesmo residente, corpo inválido: 422. `PATCH` de uma prescrição de outro residente com corpo inválido: 422 |
| Escrita e leitura de registro de outro residente | **403 antes de 404.** `authorizeResident` roda antes de `assertOwned` | Usuário sem permissão recebe 403 mesmo se o registro for de outro residente |
| Hidratação, ingestão e prescrição nutricional (`store`) | **422 em `resident_id`** quando o residente é de outra instituição. O FormRequest rejeita antes do controller | `"The resident must belong to your facility."` no campo `resident_id` |

A ordem 422 antes de 403 das escritas clínicas é discutível. Mudá-la é outra task.

O que pode mudar é o **corpo** do 403: de `""` para `"This action is unauthorized."`. O web já traduz essa mensagem.

- Nas opções A e B, muda em todo controller que trocar `abort(403)` pelo Gate.
- Em **todas** as opções, muda nas listagens de horários (`MedicationScheduleController::index`) e de alertas de estoque (`MedicationStockAlertController::index`). Hoje elas negam com `abort(403)`. Quando a autorização vai para o `authorize()` do FormRequest (escopo, item 1), um `false` ali lança `AuthorizationException`, mesmo chamando a policy direto. A task aceita essa mudança, inclusive na opção C.

## Problema

### 1. Três jeitos de autorizar

| Jeito | Onde | Resposta quando nega |
|---|---|---|
| `$this->authorize('ability', $model)` | `EmployeeController`, `FacilityController`, `ResidentController`, `WingController`, `UserController` e outros | 403 `"This action is unauthorized."` |
| `app(XPolicy::class)->ability($user, ...)` + `abort(403)` | 20 lugares em controllers: `Allergy`, `AuditLog`, `Dashboard`, `HealthRecord`, `HydrationLog`, `KitchenProduction`, `MealIngestionLog`, `Medication`, `MedicationSchedule`, `NursingNote`, `NutritionalPrescription`, `Prescription`, `Resident`, `SeniorNutriDashboard` | 403 com `"message": ""` |
| `abort_unless(... facility_id ..., 403)` | Plantão, contato de emergência e escala | Sai na TASK-773 |

O `abort(403)` responde com mensagem vazia, e o web mostra o texto genérico em vez de "Você não tem permissão para realizar esta ação.".

Os FormRequests também chamam `app(XPolicy::class)` no `authorize()`, em 15 arquivos. Isso funciona, mas `$this->user()->can('ability', [Model::class, ...])` faz o mesmo pelo Gate. O `SyncStaffWeeklyScheduleRequest` já usa esse jeito.

### 2. Métodos copiados

- **`authorizeResident($ability, $resident, $user)`**, em `Allergy`, `HealthRecord`, `NursingNote` e `Prescription`. É sempre `app(XPolicy)->{$ability}($user, $resident)` seguido de `abort(403)`.
- **`assertOwned($resident, $record)`**, em `HealthRecord`, `NursingNote` e `Prescription`. Devolve 404 quando o registro é de outro residente.
- **`ensureSameFacility($resident)`**, em `HydrationLog`, `MealIngestionLog` e `NutritionalPrescription`. Compara a instituição à mão e devolve 403.
  - Antes dele, cada rota chama a policy só com o usuário (papel), por meio de um `authorizeAbility($ability)`, que também está copiado nesses três controllers.
  - No `store`, o FormRequest já rejeita o residente de outra instituição com 422, então o `ensureSameFacility` nunca chega a negar.
  - Em `dailyTotal` (hidratação) e `residentSummary` (ingestão), o residente vem da rota, e o `ensureSameFacility` é a única proteção de instituição.

### 3. Validação dentro do controller

Quatro listagens chamam `$request->validate([...])` dentro do controller, sempre depois de autorizar:

| Controller | Autorização feita antes |
|---|---|
| `MedicationController::index` | `$this->authorize('viewAny', Medication::class)` |
| `MedicationScheduleController::index` | `app(MedicationSchedulePolicy)->viewAny` |
| `MedicationStockAlertController::index` | `app(MedicationPolicy)->viewAny` |
| `ResidentController::index` | `$this->authorize('viewAny', Resident::class)` |

O resto da API usa um FormRequest por endpoint (ARCHITECTURE.md).

### 4. `auth()->user()` e `$request->user()`

Há 32 usos de `auth()->user()` ou `auth()->id()` em controllers: `MealIngestionLog` (8), `NursingNote` (8), `HydrationLog` (7) e outros. O resto usa `$request->user()`. O efeito é só cosmético.

## Decisão (07/12/2026): opção B para a autorização

| Opção | O que faz |
|---|---|
| **A** | Tudo pelo Gate: `$this->authorize()` nos controllers e `$this->user()->can()` nos FormRequests. Some todo `app(XPolicy::class)` da camada HTTP |
| **B (escolhida)** | Gate só nos controllers (`$this->authorize()`). Os FormRequests continuam com `app(XPolicy::class)` no `authorize()`, inclusive os quatro novos de listagem (`app(XPolicy::class)->viewAny($this->user())`). Ali o FormRequest já devolve o 403 padrão |
| **C** | Não mexer na autorização. Fazer só a validação (item 3), os métodos copiados (item 2, com o `app(Policy)` + `abort(403)` dentro de um helper único) e o `auth()->user()` (item 4) |

### O que as opções A e B exigem

- **Policies sem model:** `DashboardPolicy`, `KitchenProductionPolicy` e `SeniorNutriDashboardPolicy` são chamadas em controllers e não têm um model com o mesmo nome; a descoberta automática do Laravel não as encontra. Registrar cada ability com `Gate::define()` no `AppServiceProvider`, com **um nome por recurso**:

  | Policy | Ability no Gate |
  |---|---|
  | `DashboardPolicy::view` | `dashboard.view` |
  | `KitchenProductionPolicy::viewAny` | `kitchen-production.view` |
  | `SeniorNutriDashboardPolicy::viewAny` | `senior-nutri-dashboard.view` |

  Não usar a chave `viewAny` para as duas de nutrição: elas aceitam papéis diferentes, e o segundo registro sobrescreveria o primeiro.
- **`ReportPolicy`:** só é chamada em FormRequests, então só entra na opção A, com o mesmo padrão de nomes (`report.nursing-evolutions`, `report.stock` etc.).
- **Policy de um model com outro model como argumento:** `HealthRecordPolicy::view(User, Resident)` recebe o residente, não o registro.
  - Pelo Gate, a chamada é `$this->authorize('view', [HealthRecord::class, $resident])`.
  - `$this->authorize('view', $resident)` iria para a `ResidentPolicy`, que tem outra regra.
  - O mesmo vale para `Allergy`, `NursingNote` e `Prescription`.

## Escopo

1. **FormRequests de listagem:** criar `IndexMedicationRequest`, `IndexMedicationScheduleRequest`, `IndexMedicationStockAlertRequest` e `IndexResidentRequest`, com as mesmas regras de hoje. O comentário sobre `withTrashed` vai junto.
   - **A autorização da listagem vai para o `authorize()` do FormRequest**, para manter o 403 antes do 422.
   - Os alertas de estoque continuam autorizados por `MedicationPolicy::viewAny`.
   - Na opção A, o `authorize()` usa `$this->user()->can('viewAny', XModel::class)`. Nas opções B e C, usa `app(XPolicy::class)->viewAny($this->user())`, como os FormRequests de hoje.
   - Nas três opções, o 403 de horários e de alertas de estoque passa a ter a mensagem `"This action is unauthorized."` (ver "Regra desta task").
2. **Métodos copiados:**
   - **`authorizeResident`:** nas opções A e B, troca direta por `$this->authorize('ability', [XModel::class, $resident])`, na mesma posição, sem helper. Na opção C, vira um helper único (trait ou método no `Controller` base) que recebe a classe da policy.
   - **`assertOwned`:** vira um helper único, chamado **na mesma posição de hoje** (depois da validação e da autorização).
     - **Não** usar `->scopeBindings()` nessas rotas: o binding roda antes do FormRequest e trocaria 422 e 403 por 404.
   - **`ensureSameFacility` e `authorizeAbility`:** levar a comparação de instituição para a policy, com o residente como argumento, como `EmergencyAccessPolicy` faz. O controller passa a chamar só a policy, na mesma posição.
     - Os papéis aceitos não mudam.
     - A validação de `resident_id` dos FormRequests de `store` fica como está e continua dando 422 no campo `resident_id`.
3. **`auth()->user()`/`auth()->id()`:** trocar por `$request->user()` nos controllers da API.
4. **Autorização:** aplicar a opção escolhida, com o que a seção "O que as opções A e B exigem" pede.

## Testes

- **Precedência:** um teste para cada linha da tabela "Regra desta task":
  - 403 antes de 422 nas quatro listagens;
  - 422 antes de 403: usuário sem permissão, registro existente e do mesmo residente, corpo inválido, em `PATCH` de prescrição, registro de saúde e nota de enfermagem;
  - 422 antes do 404 de vínculo: `PATCH` de prescrição de outro residente com corpo inválido;
  - 404 de binding antes de 422: `PATCH` de prescrição que não existe, com corpo inválido;
  - 403 antes de 404 com usuário sem permissão;
  - 422 em `resident_id` no `store` de hidratação, ingestão e prescrição nutricional.

  Conferir se algum desses já existe antes de criar.
- **Mensagem do 403:**
  - nas opções A e B, para cada controller que trocou `abort(403)` pelo Gate, um teste confere `"This action is unauthorized."`;
  - em todas as opções, o mesmo teste para as listagens de horários e de alertas de estoque;
  - na opção C, os demais controllers continuam com `""`.
- **Endpoints clínicos alterados** (`HealthRecord`, `Allergy`, `NursingNote`, `Medication*`, `Prescription`), conforme o AGENTS.md:
  - RBAC: os papéis aceitos e os negados continuam os mesmos;
  - isolamento entre instituições: um usuário da instituição A não alcança dados da B;
  - auditoria: os eventos `RecordAccessed`/`RecordModified` continuam sendo disparados.

  Os testes atuais já cobrem isso. Eles têm de continuar passando sem mudança.
- **Isolamento da nutrição:** `dailyTotal` e `residentSummary` com residente de outra instituição continuam devolvendo 403, agora pela policy.

## Fora do escopo

- Mudar o que cada papel pode fazer.
- Mudar a ordem 422 antes de 403 das escritas clínicas.
- `scopeBindings()` nas rotas aninhadas no residente.
- Trocar o `abort(404)` de vínculo por `ModelNotFoundException`. A TASK-773 padroniza a mensagem do 404 de model ausente, e as respostas de vínculo preservam o corpo anterior.
- Raw queries, comentários em português e `down()` das migrations: não se confirmaram (ver TASK-773).
- Novos endpoints.

## Critérios de aceite

- [x] Nenhum `index` de controller chama `$request->validate()`. A autorização das quatro listagens roda no `authorize()` do FormRequest.
- [x] `authorizeResident`, `assertOwned`, `ensureSameFacility` e `authorizeAbility` não estão mais copiados em vários controllers.
- [x] Nenhum controller da API usa `auth()->user()` ou `auth()->id()`.
- [x] A autorização segue a opção escolhida:
  - na **A**, nenhum `app(XPolicy::class)` na camada HTTP, e a `ReportPolicy` também está registrada no Gate;
  - na **B**, nenhum `app(XPolicy::class)` + `abort(403)` em controllers;
  - na **C**, `app(XPolicy::class)` + `abort(403)` só dentro do helper único.
- [x] Nas opções A e B, um 403 de policy responde `"This action is unauthorized."` em todos os controllers alterados. Em todas as opções, também nas listagens de horários e de alertas de estoque.
- [x] Nas opções A e B, as policies sem model estão registradas com um nome de ability por recurso (`dashboard.view`, `kitchen-production.view`, `senior-nutri-dashboard.view`).
- [x] As precedências da tabela "Regra desta task" continuam iguais, com teste para cada uma.
- [x] Os testes de RBAC, de isolamento entre instituições e de auditoria dos endpoints clínicos passam. Os testes de 403 foram ampliados para conferir a mensagem padrão.
- [x] Pest e Pint passam.

## Implementação

- As três escritas de nutrição mantêm a checagem do papel antes da busca do residente. Depois da busca, a policy confere a instituição. Os testes cobrem a precedência de 403 para papel sem permissão e 404 para papel autorizado quando o residente foi excluído logicamente.
- `HealthRecordController`, `NursingNoteController` e `PrescriptionController` compartilham `ChecksResidentRecordOwnership`. Os pontos de chamada foram preservados após a autorização.
- O teste `admin of facility A updates facility A prescription` passou a criar a prescrição com status `active`. A factory sorteava o status e podia gerar uma prescrição `closed`, cuja alteração é recusada com `PrescriptionClosed`. O teste continua verificando que o admin pode editar uma prescrição ativa da própria instituição.

## Resultado da validação

- Pest passou com 1.866 testes e 8.982 asserções.
- Pint aprovou 565 arquivos.
