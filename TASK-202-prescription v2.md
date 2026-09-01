## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Resident`
(TASK-101/102), `Medication` (TASK-201), eventos `App\Events\RecordAccessed`
e `App\Events\RecordModified` já existem com listener de auditoria
(TASK-104/107) — reutilize essas classes.

### Contexto de produto

Casas de repouso administram tanto medicamentos em **horário fixo
recorrente** (ex.: "Losartana 50mg, 12/12h") quanto medicamentos **sob
demanda/SOS** (ex.: "Dipirona 1g se dor, no máximo de 6 em 6h") — este
segundo tipo não tem horário previsível, é registrado no momento em que é
efetivamente dado ao residente. O formulário de criação de prescrição
("Criar Agendamento", design já aprovado) tem um campo "Frequência" que
precisa cobrir os dois casos.

## Tarefa: TASK-202 — Model + Migration `Prescription` (com suporte a horário fixo e SOS/PRN)

### Objetivo

Ligar um residente a um medicamento com os dados de posologia, suportando
dois regimes: horário fixo recorrente (gera ocorrências automaticamente,
ver TASK-203) e SOS/PRN (sem horário fixo, registrado sob demanda).

### Modelo de dados

**Migration `prescriptions`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| resident_id | foreignId, constrained | |
| medication_id | foreignId, constrained | |
| author_id | foreignId, constrained('users') | quem registrou a prescrição no sistema |
| prescribing_doctor | string, nullable | nome do médico prescritor (fora do sistema) |
| dosage | string | ex.: "50mg", "10 UI" |
| route | enum('oral','subcutaneous','intramuscular','topical','other') | |
| frequency_type | enum('fixed','sos') default 'fixed' | |
| interval_hours | tinyInteger, nullable | obrigatório quando `frequency_type = 'fixed'`; valores esperados: 4, 6, 8, 12, 24 |
| first_dose_time | time, nullable | obrigatório quando `frequency_type = 'fixed'` — horário-âncora da 1ª dose do dia |
| frequency_times | json, nullable | **calculado pelo backend**, nunca recebido do cliente — array de horários "HH:MM" gerado a partir de `interval_hours` + `first_dose_time`; sempre `null` quando `frequency_type = 'sos'` |
| start_date | date | |
| end_date | date, nullable | nulo = uso contínuo até ser suspenso |
| instructions | text, nullable | |
| status | enum('active','suspended','closed') default 'active' | |

> **Migration aditiva (v2).** A migration `prescriptions` original
> (`2026_08_27_000001_create_prescriptions_table.php`) já existe com
> `frequency_times` **NOT NULL**. A v2 aplica uma **migration aditiva**
> (`2026_09_01_000000_add_frequency_fields_to_prescriptions_table.php`) que
> adiciona `frequency_type` (enum `['fixed','sos']`, default `'fixed'`),
> `interval_hours` e `first_dose_time`, e torna `frequency_times` nullable.
> **Não** crie um novo `Schema::create('prescriptions')`. No `down()`, apenas
> remova as colunas novas — **não** restitua `frequency_times` a `NOT NULL`
> via `nullable(false)->change()`, pois o `migrate:rollback` (usado pelo
> `DatabaseMigrations` em teste a cada teardown) quebraria ao copiar linhas
> SOS existentes com `frequency_times = null`.
| timestamps | | |
| softDeletes | | |

### Escopo

1. Migration acima. Cast de `frequency_times` como `array` no model.
   Crie também o enum `App\Enums\PrescriptionFrequencyType` com casos
   `Fixed = 'fixed'` e `Sos = 'sos'` (values em **inglês**) — o mesmo vale
   para `PrescriptionRoute` e `PrescriptionStatus` (já em inglês no código:
   `['oral','subcutaneous','intramuscular','topical','other']` /
   `['active','suspended','closed']`).
2. Model `Prescription`: `$fillable` (não inclua `frequency_times` nos
   campos preenchíveis diretamente pelo request — ele é sempre calculado,
   nunca atribuído em massa a partir do payload), `SoftDeletes`,
   `belongsTo(Resident::class)`, `belongsTo(Medication::class)`,
   `belongsTo(User::class, 'author_id')`.
3. Atualizar `Resident`: relação `prescriptions(): HasMany`. Atualizar
   `Medication`: relação `prescriptions(): HasMany`.
4. **Serviço de cálculo de horários**
   (`app/Services/PrescriptionFrequencyCalculator.php`), método
   `calculate(int $intervalHours, string $firstDoseTime): array`:
   - Gera os horários do dia inteiro a partir de `first_dose_time`,
     repetindo a cada `interval_hours`, até completar 24h
   - Exemplo: `interval_hours = 8`, `first_dose_time = "08:00"` →
     `["08:00", "16:00", "00:00"]`
   - Exemplo: `interval_hours = 24`, `first_dose_time = "09:00"` →
     `["09:00"]`
   - Validar que `interval_hours` divide 24 igualmente (aceitar apenas 4, 6,
     8, 12, 24 — rejeitar outros valores na validação do request, não
     apenas no service)
5. **Validação de integridade entre facilities**: prescrição só pode ligar
   residente e medicamento da **mesma `facility_id`** — 422 se não baterem
   (mesma regra já prevista na versão anterior desta tarefa).
6. `PrescriptionPolicy` (estendendo `BasePolicy`): `admin` e `nurse`
   podem criar/editar/suspender; `caregiver` só visualiza (e, em uma ação
   separada, registra administração SOS — ver item 8); `familiar` sem
   acesso. Isolamento por `facility_id` do residente.
7. API aninhada em residente (`app/Http/Controllers/Api/PrescriptionController.php`):
   - `GET /api/residents/{resident}/prescriptions` (dispara
     `RecordAccessed`)
- `POST /api/residents/{resident}/prescriptions` — cria. `author_id`
      sempre o usuário autenticado. Se `frequency_type = 'fixed'`,
      calcula `frequency_times` via `PrescriptionFrequencyCalculator` e
      ignora qualquer `frequency_times` vindo no payload. Se `frequency_type
      = 'sos'`, força `interval_hours`, `first_dose_time` e
      `frequency_times` para `null`, independente do que vier no payload
      (dispara `RecordModified`, `action: 'create'`)
    - `PUT /api/residents/{resident}/prescriptions/{prescription}` —
      atualiza, recalculando `frequency_times` se `interval_hours` ou
      `first_dose_time` mudarem (dispara `RecordModified`, `action: 'update'`)
    - `DELETE /api/residents/{resident}/prescriptions/{prescription}` — soft
      delete (dispara `RecordModified`, `action: 'delete'`); prefira, no
      fluxo de uso, suspender (`status: 'suspended'`) em vez de excluir —
      documente no PR qual fluxo ficou disponível
   - Rotas protegidas por `auth:sanctum` e pela `PrescriptionPolicy`
8. **Novo endpoint — registro de dose SOS/PRN**:
`POST /api/residents/{resident}/prescriptions/{prescription}/administer-prn`
    - Só permitido se `prescription.frequency_type === 'sos'` e
      `prescription.status === 'active'` — retornar 422 caso contrário (não é
      erro de permissão, é uso incorreto do endpoint)
    - Cria um registro em `medication_schedules` (tabela da TASK-203) com:
      `scheduled_at = now()`, `status = 'administered'`,
      `administered_at = now()`, `administered_by` = usuário autenticado,
      `notes` = opcional, vindo do payload
    - Permitido para `admin`, `nurse` **e** `caregiver` (é o cuidador,
      tipicamente, quem administra a dose SOS no momento em que o residente
      precisa)
    - Dispara `RecordModified`, `action: 'create'`, `modelClass:
      MedicationSchedule::class`
9. `StorePrescriptionRequest`/`UpdatePrescriptionRequest`:
    - `dosage`, `route`, `start_date`, `frequency_type` obrigatórios
    - `frequency_times` e `author_id` como `prohibited` no payload (422 se o
      cliente tentar enviá-los) — `frequency_times` é sempre calculado ou
      forçado a `null`; `author_id` é sempre o usuário autenticado
    - Quando `frequency_type = 'fixed'`: `interval_hours` obrigatório
      e um dos valores `[4, 6, 8, 12, 24]`; `first_dose_time` obrigatório,
      formato `HH:MM`
    - Quando `frequency_type = 'sos'`: `interval_hours` e `first_dose_time`
      não podem ser enviados (rejeitar com 422 via `prohibited_if` — evita
      ambiguidade de intenção do usuário)
    - `end_date` (quando informado) não pode ser anterior a `start_date`
    - Validação cruzada de facility (item 5)
10. `PrescriptionFactory` — gerar tanto exemplos `horario_fixo` quanto
    `sos` (usar states do factory, ex.: `Prescription::factory()->sos()`).
11. Testes Pest:
    - `PrescriptionFrequencyCalculator`: casos de 4, 6, 8, 12, 24 horas
      geram os arrays de horário corretos
    - Criar prescrição `horario_fixo` calcula e persiste `frequency_times`
      corretamente, ignorando qualquer valor enviado manualmente no payload
      para esse campo
    - Criar prescrição `sos` sempre persiste `interval_hours`,
      `first_dose_time` e `frequency_times` como `null`, mesmo se o payload
      tentar enviar valores para esses campos
    - Enviar `frequency_type: 'sos'` junto com `interval_hours` preenchido
      retorna 422
    - Enviar `frequency_type: 'horario_fixo'` sem `interval_hours` ou sem
      `first_dose_time` retorna 422
    - `interval_hours` fora de `[4, 6, 8, 12, 24]` retorna 422
    - `POST .../administer-prn` cria o registro esperado em
      `medication_schedules`, apenas para prescrições `sos` e `ativa`
    - `POST .../administer-prn` em prescrição `horario_fixo` retorna 422
    - `cuidador` consegue chamar `administer-prn`, mas não consegue criar
      ou editar a prescrição em si
    - Rejeição (422) ao vincular residente e medicamento de facilities
      diferentes
    - Matriz de permissão geral e isolamento por facility (mesmo padrão das
      tarefas anteriores)
    - Eventos de auditoria disparados corretamente em todas as ações acima

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam
- [ ] `frequency_times` nunca é aceito diretamente do payload do cliente,
      em nenhum cenário — sempre calculado ou forçado a `null`
- [ ] `administer-prn` só funciona para prescrições `sos` ativas
- [ ] `cuidador` consegue registrar dose SOS mas não criar/editar prescrição

### O que NÃO fazer nesta tarefa

- Não implemente a geração de ocorrências para `horario_fixo` (isso é a
  TASK-203 — mas leia a nota abaixo se a TASK-203 já foi executada)
- Não crie tela Vue

### Nota para quando a TASK-203 (geração de ocorrências) já existir ou for feita depois

O gerador de ocorrências (`MedicationScheduleGenerator::generateForDate`)
deve **pular prescrições com `frequency_type = 'sos'`** — elas nunca geram
ocorrência automática, só através do endpoint `administer-prn` desta
tarefa. Se a TASK-203 já foi implementada antes desta versão da TASK-202,
adicione essa checagem a ela como parte deste PR. Se a TASK-203 ainda não
existe, inclua essa regra como requisito explícito quando ela for
implementada (adicione um teste aqui mesmo, nesta tarefa, se o gerador já
existir no código: "gerar ocorrências não cria nada para prescrições SOS").

### Entrega

Abra o trabalho como um único PR com o título `TASK-202 (v2): Prescription
model with fixed-schedule and PRN/SOS support`, documentando no corpo do PR:
(a) se este PR substituiu uma implementação anterior da TASK-202 ou foi
feito do zero, e (b) se a TASK-203 já existia e precisou de ajuste para
pular prescrições SOS.

---

branch use: `git checkout -b feature/TASK-202-v2-prescription-prn`