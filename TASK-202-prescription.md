# TASK-202

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Resident`
(TASK-101/102), `Medication` (TASK-201), eventos `App\Events\RecordAccessed`
e `App\Events\RecordModified` já existem e têm listener gravando em
`audit_logs` (TASK-104/107) — **reutilize essas mesmas classes de evento**,
não crie novas. Prescrição é dado clínico, então segue o mesmo padrão de
auditoria de `HealthRecord`/`NursingNote`.

## Tarefa: TASK-202 — Model + Migration `Prescription`

### Objetivo

Ligar um residente a um medicamento com os dados de posologia: dose,
frequência, via de administração, período de vigência. É a partir da
`Prescription` que a TASK-203 vai gerar os horários de administração.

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
| route | enum('oral','subcutânea','intramuscular','tópica','outra') | |
| frequency_times | json | array de horários no formato "HH:MM", ex.: `["08:00","20:00"]` |
| start_date | date | |
| end_date | date, nullable | nulo = uso contínuo |
| instructions | text, nullable | observações adicionais |
| status | enum('ativa','suspensa','encerrada') default 'ativa' | |
| timestamps | | |
| softDeletes | | |

### Escopo

1. Migration acima. Cast do campo `frequency_times` como `array` no model.
2. Model `Prescription`: `$fillable`, `SoftDeletes`, `belongsTo(Resident::class)`,
   `belongsTo(Medication::class)`, `belongsTo(User::class, 'author_id')`.
3. Atualizar `Resident`: relação `prescriptions(): HasMany`. Atualizar
   `Medication`: relação `prescriptions(): HasMany` (substituindo o `//
   TODO` deixado pela TASK-201).
4. **Validação de integridade entre facilities**: uma prescrição só pode
   ligar um residente e um medicamento que pertençam à **mesma
   `facility_id`** (não faz sentido prescrever a um residente da Facility A
   um medicamento do catálogo da Facility B). Validar isso na
   `StorePrescriptionRequest`/`UpdatePrescriptionRequest`, retornando 422 se
   as facilities não baterem — não é um erro 403 de permissão, é um erro de
   dado inconsistente.
5. `PrescriptionPolicy` (estendendo `BasePolicy`): `admin` e `enfermeiro`
   podem criar/editar/suspender; `cuidador` só visualiza; `familiar` sem
   acesso. Isolamento por `facility_id` do residente, mesmo padrão das
   Policies anteriores.
6. API aninhada em residente (`app/Http/Controllers/Api/PrescriptionController.php`):
   - `GET /api/residents/{resident}/prescriptions` — lista (dispara
     `RecordAccessed`, `modelClass: Prescription::class`)
   - `POST /api/residents/{resident}/prescriptions` — cria, `author_id`
     sempre o usuário autenticado (dispara `RecordModified`, `action:
     'create'`)
   - `PUT /api/residents/{resident}/prescriptions/{prescription}` —
     atualiza (dispara `RecordModified`, `action: 'update'`)
   - `DELETE /api/residents/{resident}/prescriptions/{prescription}` — soft
     delete (dispara `RecordModified`, `action: 'delete'`) — prefira, quando
     fizer sentido no fluxo de uso real, que o usuário **suspenda**
     (`status: 'suspensa'`) em vez de excluir; documente no PR qual dos dois
     fluxos ficou disponível
   - Rotas protegidas por `auth:sanctum` e pela `PrescriptionPolicy`
7. `StorePrescriptionRequest`/`UpdatePrescriptionRequest`: `dosage` e
   `frequency_times` obrigatórios, `frequency_times` deve ser um array não
   vazio de strings no formato `HH:MM`, `start_date` obrigatório,
   `end_date` (quando informado) não pode ser anterior a `start_date`,
   `route` e `status` restritos aos valores dos enums, mais a validação de
   facility cruzada do item 4.
8. `PrescriptionFactory`.
9. Testes Pest:
   - Criação de prescrição válida, vinculando residente e medicamento da
     mesma facility
   - Rejeição (422) ao tentar vincular residente e medicamento de
     facilities diferentes
   - `author_id` sempre o usuário autenticado, nunca vindo do payload
   - Matriz de permissão (mesmo padrão das tarefas anteriores)
   - Isolamento por facility do residente
   - Eventos `RecordAccessed`/`RecordModified` disparados corretamente
     (`Event::fake()` + `assertDispatched`)
   - `end_date` anterior a `start_date` é rejeitado (422)

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam
- [ ] Prescrição cruzando facilities diferentes (residente de uma,
      medicamento de outra) é sempre rejeitada com 422
- [ ] `author_id` nunca aceito do payload do cliente
- [ ] Eventos de auditoria disparados em toda leitura/escrita

### O que NÃO fazer nesta tarefa

- Não implemente `MedicationSchedule` (TASK-203) — esta tarefa só cria a
  prescrição, a geração de horários de administração é a próxima
- Não implemente o job de alerta de estoque (TASK-204)
- Não crie uma nova classe de evento — reutilize as já existentes
- Não crie tela Vue

### Entrega

Abra o trabalho como um único PR com o título `TASK-202: Prescription model
and API`, documentando no corpo do PR se `destroy` faz soft delete puro ou
se você optou por expor a suspensão (`status: 'suspensa'`) como fluxo
principal.

---

use branch: `git checkout -b feature/TASK-202-prescription`