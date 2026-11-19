## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Banco de dados**: MySQL/MariaDB
* **Autenticação**: Laravel Sanctum
* **Autorização**: Spatie Laravel-Permission
* **Testes**: Pest
* **Padrão de código**: PSR-12 (`./vendor/bin/pint --test`)

Pressupostos já resolvidos (não refaça, não questione): `Facility`, `User`, `Resident` e o isolamento multi-tenant por `facility_id`. Respeite estritamente o `AGENTS.md`: **código, enums, colunas, validações e mensagens de erro 100% em inglês**.

Esta é a **primeira tarefa do módulo de Botão SOS e Gestão de Emergências**. Ela cria os dados e as APIs dos contatos rápidos da ILPI (médicos de plantão, ambulâncias, hospitais, familiares) e da escala de plantões médicos. A **TASK-706** fará o frontend: card "Médico de Plantão Atual", lista de plantão e formulário de cadastro.

**Lista de plantão:** é formada por períodos com início e fim, de até 7 dias cada. Exemplos: médico A de `15/11 07:00` a `20/11 07:00` e médico B de `20/11 07:00` a `25/11 07:00`; ou, no mesmo sábado, médico A das `07:00` às `13:00` e médico B das `13:00` às `19:00`.

**Fonte da verdade:** este documento. O template `tmp/pages/sos-cad-template.html` é apenas a referência visual da tela, e o mapeamento dos campos dele já está abaixo. A "Escala de Plantão" do template (dias + turno) foi substituída pela lista de plantão. Se encontrar alguma divergência, não altere o schema por conta própria: aponte-a na entrega.

**Código de referência (siga estes padrões):**

* `app/Models/StaffShift.php`: casts, `SoftDeletes` e normalização de horário para `H:i:s`
* `app/Policies/StaffShiftPolicy.php`: constantes de papéis e checagem de facility
* `app/Http/Controllers/Api/StaffShiftController.php`: controller fino com Service e Resource
* `app/Http/Requests/StoreStaffShiftRequest.php`: `Rule::exists` restrito à facility
* `tests/Feature/Staff/StaffShiftTest.php`: `beforeEach` com `PermissionSeeder` e `User::factory()->withRole(...)`

## Tarefa: TASK-705 — Emergency Contacts & On-Call Shifts Backend

### Objetivo

Criar tabelas, models, policies e endpoints para gerenciar contatos de emergência e plantões médicos, com isolamento por `facility_id`, controle de acesso por perfil e um endpoint que informa o plantão vigente.

### Enums (`app/Enums/`)

Use casos em PascalCase e um método estático `values()`, como em `ShiftBlockType`.

```php
enum EmergencyContactType: string
{
    case OnCallDoctor = 'on_call_doctor';
    case Ambulance = 'ambulance';
    case Hospital = 'hospital';
    case Family = 'family';
}

enum SosPriority: int
{
    case Immediate = 1;      // 1st to call
    case Intermediate = 2;   // 2nd to call
    case Complementary = 3;  // 3rd to call
}
```

### Modelo de dados

**Tabela `emergency_contacts`**

| Coluna | Tipo | Campo no template |
|---|---|---|
| `id` | `id()` | |
| `facility_id` | `foreignId`, `constrained('facilities')` | Usuário autenticado, nunca o payload |
| `type` | `string` (`EmergencyContactType`) | 1. Tipo de contato |
| `name` | `string` | 2. Nome completo ou da instituição |
| `crm` | `string`, nullable | CRM / UF |
| `medical_specialty` | `string`, nullable | Especialidade Médica |
| `phone` | `string(20)` | 3. Telefone principal |
| `whatsapp` | `string(20)`, nullable | 4. WhatsApp |
| `same_as_phone` | `boolean`, default `false` | Mesmo número do telefone principal |
| `resident_id` | `foreignId`, nullable, `constrained('residents')`, `nullOnDelete` | 5. Vínculo (`NULL` = todos os residentes) |
| `sos_priority` | `unsignedTinyInteger` (`SosPriority`) | 6. Ordem de acionamento |
| `email` | `string`, nullable | E-mail para notificações |
| `response_time_notes` | `text`, nullable | Tempo médio de chegada (ETA) |
| `contract_notes` | `text`, nullable | Nº do contrato / convênio ou apólice |
| `operational_notes` | `text`, nullable | Observações operacionais |
| `timestamps`, `softDeletes` | | |

Índice: `(facility_id, type, sos_priority)`.

Mapeamento do tipo no template: `medico` → `on_call_doctor`, `ambulancia` → `ambulance`, `hospital` → `hospital`, `familiar` → `family`.

**Tabela `on_call_shifts`**

| Coluna | Tipo | Regra |
|---|---|---|
| `id` | `id()` | |
| `facility_id` | `foreignId`, `constrained('facilities')` | Usuário autenticado, nunca o payload |
| `emergency_contact_id` | `foreignId`, `constrained('emergency_contacts')` | Médico escalado; fonte de nome, CRM, especialidade, telefone e WhatsApp |
| `user_id` | `foreignId`, nullable, `constrained('users')`, `nullOnDelete` | O médico pode não ser usuário do sistema |
| `starts_at` | `dateTime` | Início do período, em horário local da ILPI |
| `ends_at` | `dateTime` | Fim do período, em horário local da ILPI |
| `timestamps`, `softDeletes` | | |

Índice: `(facility_id, starts_at, ends_at)`.

### Regras de negócio

1. **Telefones**: em `prepareForValidation`, remova tudo que não for dígito de `phone` e `whatsapp`, e grave só os dígitos. `phone` aceita de 3 a 15 dígitos, pois o template admite celular, fixo, 0800, 192 e 193. `whatsapp` aceita de 10 a 13 dígitos (DDD + número, com ou sem `55`).
2. **`same_as_phone = true`**: ainda em `prepareForValidation`, copie `phone` para `whatsapp`, ignorando o `whatsapp` enviado. A cópia passa pela validação de `whatsapp`, então `192` com a flag ativa retorna 422. Se `phone` mudar em um update, `whatsapp` acompanha enquanto a flag estiver ativa.
3. **Vínculo com residente**: `resident_id` é obrigatório para `family` e opcional nos demais tipos. `NULL` significa contato geral da instituição.
4. **Unicidade da prioridade SOS**: para `ambulance`, `hospital` e `family`, não pode haver dois contatos ativos com a mesma combinação `facility_id` + `type` + `resident_id` (`NULL` conta como um grupo próprio) + `sos_priority`. **`on_call_doctor` fica de fora**, porque vários médicos se revezam na escala e todos podem ser o primeiro a acionar. Registros com soft delete não contam, e o próprio registro é ignorado no update. Valide no FormRequest (422 em `sos_priority`), sem índice único no banco.
5. **Período do plantão**: início inclusivo e fim exclusivo. `ends_at` deve ser posterior a `starts_at`, e a duração máxima é de exatamente 7 dias. Para continuar a cobertura, cadastra-se outro período.
6. **Sem sobreposição**: dois períodos ativos da mesma facility não podem se sobrepor, ou seja, é conflito quando `a.starts_at < b.ends_at` e `b.starts_at < a.ends_at`. Períodos encostados são válidos (`07:00–13:00` seguido de `13:00–19:00`). Conflito retorna 422 em `starts_at`. Intervalos sem médico são permitidos.
7. **Médico do plantão**: `emergency_contact_id` deve apontar para um contato ativo, da mesma facility, do tipo `on_call_doctor`.
8. **Proteção do contato escalado**: um contato com plantão vigente ou futuro (`ends_at` depois do horário local atual) não pode ser excluído nem deixar de ser `on_call_doctor`. A exclusão retorna 409 e a troca de tipo retorna 422 em `type`.
9. **Fuso horário**: a aplicação roda em UTC, `Facility` não tem fuso, e `starts_at`/`ends_at` guardam o horário local da ILPI, sem conversão para UTC. Adicione `'on_call_timezone' => env('ON_CALL_TIMEZONE', 'America/Sao_Paulo')` em `config/app.php` e converta o instante atual para esse fuso antes de comparar. **Não altere** `app.timezone`.
10. **Papel `doctor`**: é um papel novo, somente leitura neste módulo. Ele não entra em `UserRole::staffValues()`, para não aparecer na escala de funcionários.
11. **Papel `head_nurse`** (enfermeira chefe): é um papel novo que **acumula `nurse`**, para manter todos os acessos atuais da enfermagem sem alterar as demais Policies e rotas:
    * Crie `UserRole::rolesToAssign(string $role): array`, que retorna `['head_nurse', 'nurse']` para `head_nurse` e `[$role]` para os demais.
    * `UserService` usa esse método em `assignRole` e `syncRoles`. A API continua recebendo um único campo `role`, e só `admin` pode atribuí-lo (`UserPolicy` atual).
    * `UserResource` e `StaffMemberResource` retornam `head_nurse` como **primeiro** item de `roles`, porque o frontend usa `roles[0]` para rótulo, filtro e formulário de usuário.
    * `StaffCoverageService` ignora `head_nurse` no agrupamento por papel, para a pessoa ser contada uma vez, como `nurse`.
    * Nenhum usuário é promovido automaticamente: o admin atribui o papel.

### Escopo

1. **Enums** `EmergencyContactType` e `SosPriority`, e os casos `HeadNurse = 'head_nurse'` e `Doctor = 'doctor'` em `UserRole` Crie os dois papéis também por migration, para bancos já populados, e deixe o `PermissionSeeder` idempotente (`Role::findOrCreate`). Aplique as regras 10 e 11 e atualize a lista de papéis em `AGENTS.md`.

2. **Migrations, Models e Factories** de `EmergencyContact` e `OnCallShift`:
   * Relacionamentos: `facility()`, `resident()` e `onCallShifts()` em `EmergencyContact`; `facility()`, `user()` e `emergencyContact()` em `OnCallShift`. Este último usa `withTrashed()`, para o histórico continuar legível.
   * Casts: enums, `same_as_phone` como boolean e `starts_at`/`ends_at` como `datetime`.
   * Filtre por facility com `where('facility_id', ...)`, como nos controllers existentes. Não crie global scope.

3. **Policies** `EmergencyContactPolicy` e `OnCallShiftPolicy`, estendendo `BasePolicy`:

   | Papel | `viewAny` / `view` | `create` / `update` / `delete` |
   |---|---|---|
   | `admin`, `head_nurse` | Sim | Sim |
   | `nurse`, `caregiver`, `doctor` | Sim | Não (403) |
   | `nutritionist`, `kitchen`, `familiar` | Não (403) | Não (403) |

   * `view`, `update` e `delete` exigem `$model->facility_id === $user->facility_id` **para todos os papéis, inclusive `admin`**.
   * `create` exige `facility_id` não nulo no usuário.
   * Mantenha também a checagem explícita de facility usada em `StaffShiftController::destroy` e `UpdateStaffShiftRequest`, porque esse código prevê um bypass de admin via `Gate::before`.
   * A "Enfermeira Chefe" do template é o papel `head_nurse`. Ter apenas `nurse` não permite escrever neste módulo.

4. **FormRequests** `IndexEmergencyContactRequest`, `StoreEmergencyContactRequest`, `UpdateEmergencyContactRequest`, `IndexOnCallShiftRequest`, `StoreOnCallShiftRequest`, `BulkStoreOnCallShiftRequest` e `UpdateOnCallShiftRequest`, com autorização pela Policy:

   | Campo | Validação |
   |---|---|
   | `type` | Obrigatório, `Rule::enum(EmergencyContactType::class)` |
   | `name` | Obrigatório, string, máx. 255 |
   | `crm` | Obrigatório se `type = on_call_doctor`, senão opcional; convertido para maiúsculas; regex `/^\d{1,3}(\.?\d{3})*\/[A-Z]{2}$/` |
   | `medical_specialty` | Opcional, string, máx. 255 |
   | `phone` | Obrigatório, regex `/^\d{3,15}$/` após normalizar |
   | `whatsapp` | Opcional, regex `/^\d{10,13}$/` após normalizar |
   | `same_as_phone` | Opcional, boolean |
   | `resident_id` | Regra 3; existe em `residents` na mesma facility e sem soft delete |
   | `sos_priority` | Obrigatório, `Rule::enum(SosPriority::class)` e regra 4 |
   | `email` | Opcional, e-mail, máx. 255 |
   | `response_time_notes`, `contract_notes`, `operational_notes` | Opcional, string, máx. 2000 |
   | `emergency_contact_id` | Obrigatório, regra 7 |
   | `user_id` | Opcional, existe em `users` na mesma facility e sem soft delete |
   | `starts_at` | Obrigatório, `date_format:Y-m-d H:i` |
   | `ends_at` | Obrigatório, `date_format:Y-m-d H:i`, `after:starts_at`, regra 5 |
   | `shifts` (lista) | Obrigatório, array de 1 a 31 itens; cada item usa as regras de `emergency_contact_id`, `user_id`, `starts_at` e `ends_at` |

   Nos requests de update, use `sometimes`. Em envio parcial, as regras que dependem de outro campo usam o valor já salvo quando o campo não vier no payload.

5. **Services** `EmergencyContactService` e `OnCallShiftService`:
   * `EmergencyContactService`: criação, atualização e exclusão, aplicando a regra 8.
   * `OnCallShiftService`: criação, criação em lista e atualização com a regra 6, e `current(int $facilityId, CarbonInterface $at): ?OnCallShift`.
   * Toda escrita de plantão roda em `DB::transaction` com `lockForUpdate` na linha da facility, para duas requisições simultâneas não gravarem períodos sobrepostos. Sob a trava, releia o registro em atualização e repita a regra 7, pois o contato pode ter sido excluído ou mudado de tipo depois da validação do FormRequest. Plantão já encerrado pode manter um médico removido, desde que o médico não seja trocado.
   * A criação em lista verifica conflitos com o banco e entre os próprios itens, e não grava nada se algum item falhar.
   * `current()` converte `$at` para `app.on_call_timezone` e retorna o período em que `starts_at <= agora < ends_at`.

6. **Resources** `EmergencyContactResource` e `OnCallShiftResource`:
   * `OnCallShiftResource` retorna `id`, `emergency_contact_id`, `user_id`, `contact_name`, `crm`, `specialty`, `phone`, `whatsapp`, `starts_at` e `ends_at`. Os dados do médico vêm de `emergencyContact`; carregue a relação com eager loading.
   * `starts_at` e `ends_at` saem em `Y-m-d H:i`, sem sufixo de fuso, pois são horário local.
   * Não exponha `deleted_at`.

7. **Controllers e rotas** em `routes/api.php`, dentro do grupo `auth:sanctum`. Registre `current` **antes** do `apiResource`, para não ser capturada por `{on_call_shift}`:

   ```php
   Route::apiResource('emergency-contacts', EmergencyContactController::class);
   Route::get('/on-call-shifts/current', [OnCallShiftController::class, 'current'])
       ->name('on-call-shifts.current');
   Route::post('/on-call-shifts/bulk', [OnCallShiftController::class, 'bulkStore'])
       ->name('on-call-shifts.bulk');
   Route::apiResource('on-call-shifts', OnCallShiftController::class);
   ```

   * `GET /api/emergency-contacts`: filtros opcionais `type`, `resident_id` e `general_only` (boolean, só contatos sem residente). Ordenado por `sos_priority` e `name`, sem paginação.
   * `GET /api/on-call-shifts`: filtros opcionais `from` e `to` (`Y-m-d`), que trazem os períodos com alguma parte dentro do intervalo. Ordenado por `starts_at`, paginado com `per_page` (padrão 20, máx. 50). A lista de plantão usa este endpoint.
   * `POST /api/on-call-shifts/bulk`: recebe `{"shifts": [...]}`, autorizado por `create`, e retorna 201 com os períodos criados. Erros usam o caminho do item (ex.: `shifts.1.starts_at`).
   * `DELETE`: soft delete, retornando `{"message": "..."}` em inglês.
   * `GET /api/on-call-shifts/current`: autorizado por `viewAny`. Sempre HTTP 200, com `{"data": { ...plantão... }}` ou `{"data": null}` quando não houver plantão vigente.

8. **Testes Pest** em `tests/Feature/Emergency/EmergencyContactTest.php` e `tests/Feature/Emergency/OnCallShiftTest.php`, usando `Carbon::setTestNow()` nos testes de horário:
   * Autenticação: sem token retorna 401.
   * CRUD completo dos dois recursos, incluindo soft delete e filtros.
   * Matriz de papéis: todos os oito papéis, em leitura e escrita, incluindo `current` e `bulk`.
   * `doctor` não aparece em `GET /api/staff/members`.
   * `head_nurse`: criar ou promover usuário grava `head_nurse` e `nurse`, com `head_nurse` em `roles[0]`; voltar para `nurse` remove `head_nurse`; a pessoa mantém um acesso existente de `nurse` (ex.: criar residente); é contada uma vez na cobertura; `nurse` não consegue se promover (403).
   * Isolamento: listagem não traz dados de outra facility; `show`, `update` e `delete` de outra facility retornam 403, **inclusive para `admin`**; `current` ignora plantões de outra facility.
   * `facility_id` enviado no payload é ignorado.
   * `resident_id`, `user_id` e `emergency_contact_id` de outra facility retornam 422.
   * Telefones: `(11) 98765-4321`, `0800 123 4567` e `192` são aceitos e gravados só com dígitos; `whatsapp` curto retorna 422.
   * `same_as_phone`: copia o número, acompanha a mudança de `phone` e retorna 422 com `192`.
   * CRM obrigatório para `on_call_doctor`; `resident_id` obrigatório para `family`.
   * Prioridade duplicada retorna 422 para `ambulance`; é aceita para `on_call_doctor`, após soft delete do contato anterior, com `resident_id` diferente e no update do próprio registro.
   * `emergency_contact_id` de contato que não é `on_call_doctor` retorna 422.
   * Contato com plantão vigente ou futuro: exclusão retorna 409 e troca de tipo retorna 422.
   * Duração: exatamente 7 dias é aceito; 7 dias e 1 minuto retorna 422; `ends_at` igual ou anterior a `starts_at` retorna 422.
   * Sobreposição retorna 422; períodos encostados são aceitos, inclusive dois médicos no mesmo dia.
   * `bulk`: cria a lista completa; conflito entre itens ou com o banco retorna 422 e não grava nenhum item.
   * `current`: no sábado com A `07:00–13:00` e B `13:00–19:00`, retorna A às `12:59` e B às `13:00`; período de vários dias; resposta `null` em intervalo sem médico; dados do médico, incluindo `phone` e `whatsapp`; conversão de fuso (`2026-11-18 01:00 UTC` equivale a `2026-11-17 22:00` em São Paulo).

### Critérios de aceite

* [ ] `docker compose exec api php artisan test` — todos os testes passam.
* [ ] `docker compose exec api ./vendor/bin/pint --test` — código em conformidade com PSR-12.
* [ ] `GET /api/on-call-shifts/current` retorna o período ativo no horário local da ILPI, com os dados necessários para ligar e abrir o WhatsApp.
* [ ] Somente `admin` e `head_nurse` alteram contatos e a lista de plantão, com períodos de até 7 dias e sem sobreposição.
* [ ] Somente `admin`, `head_nurse`, `nurse`, `caregiver` e `doctor` veem contatos e plantões; nenhum papel acessa dados de outra facility.
* [ ] `head_nurse` mantém todos os acessos atuais de `nurse`.

### O que NÃO fazer nesta tarefa

* Não crie telas ou componentes Vue nem altere `web/`. A TASK-706 adiciona `head_nurse` e `doctor` ao formulário de usuários e seus rótulos em `common.roles`.
* Não persista "Escala de Plantão" (dias + turno) no contato nem gere plantões recorrentes.
* Não integre gateway de SMS/WhatsApp nem dispare mensagens. A API apenas guarda os números que o frontend usará em `tel:` e `https://wa.me/`.
* Não altere `StaffShift`, suas tabelas ou o `app.timezone`. A única mudança no módulo de escala é a da regra 11 em `StaffCoverageService` e `StaffMemberResource`.
* Não registre `AuthServiceProvider` nem altere o `Gate::before`.
* Não dispare eventos de auditoria: estes models não estão na lista obrigatória do `AGENTS.md`.
* Não adicione dependências.

### Entrega

Prepare as alterações para commit seguindo Conventional Commits (`feat: add emergency contacts and on-call shifts API`) e aguarde aprovação antes de commitar, fazer push ou abrir o PR. Quando aprovado, abra um único PR com o título `TASK-705: Emergency contacts and on-call shifts backend API`.

branch: `feature/TASK-705-emergency-backend`
