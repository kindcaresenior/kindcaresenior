# TASK-105

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Resident` já existe
com API CRUD e Policy (TASK-101/102). Os eventos `App\Events\RecordAccessed`
e `App\Events\RecordModified` já existem, criados na TASK-104 — **reutilize
essas mesmas classes**, não crie novas.

### Nota sobre auditoria

Assim como na TASK-104, esta tarefa dispara os eventos de auditoria, mas o
listener que grava em `audit_logs` só existe a partir de TASK-107. Isso é
esperado e intencional — não é um bug desta tarefa.

## Tarefa: TASK-105 — Model + Migration `HealthRecord`

### Objetivo

Registrar o histórico de saúde do residente: condições preexistentes,
diagnósticos, informações relevantes para o cuidado (diferente da evolução
diária, que é a `NursingNote` da TASK-106 — `HealthRecord` é mais estável,
atualizado com menos frequência).

### Modelo de dados

**Migration `health_records`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| resident_id | foreignId, constrained | |
| author_id | foreignId, constrained('users') | quem registrou/atualizou |
| condition | string | ex.: "Hipertensão", "Diabetes tipo 2" |
| description | text, nullable | detalhes, observações clínicas |
| diagnosed_at | date, nullable | |
| status | enum('ativo','resolvido','em acompanhamento') default 'ativo' | |
| timestamps | | |
| softDeletes | | histórico de saúde não deve ser apagado de verdade |

### Escopo

1. Migration acima.
2. Model `HealthRecord`: `$fillable`, `SoftDeletes`, `belongsTo(Resident::class)`,
   `belongsTo(User::class, 'author_id')`.
3. Atualizar `Resident`: relação `healthRecords(): HasMany`, substituindo o
   `// TODO` da TASK-101.
4. `HealthRecordPolicy` (estendendo `BasePolicy`): `admin` e `enfermeiro`
   podem criar/editar; `cuidador` só visualiza; `familiar` sem acesso; mesmo
   isolamento por `facility_id` do residente das tarefas anteriores.
5. API aninhada em residente (`app/Http/Controllers/Api/HealthRecordController.php`):
   - `GET /api/residents/{resident}/health-records` — lista (dispara
     `RecordAccessed`, `modelClass: HealthRecord::class`)
   - `POST /api/residents/{resident}/health-records` — cria, `author_id`
     sempre o usuário autenticado, nunca vindo do payload (dispara
     `RecordModified`, `action: 'create'`)
   - `PUT /api/residents/{resident}/health-records/{healthRecord}` —
     atualiza (dispara `RecordModified`, `action: 'update'`)
   - `DELETE /api/residents/{resident}/health-records/{healthRecord}` — soft
     delete (dispara `RecordModified`, `action: 'delete'`)
   - Rotas protegidas por `auth:sanctum` e pela `HealthRecordPolicy`
6. `StoreHealthRecordRequest`/`UpdateHealthRecordRequest`: `condition`
   obrigatório, `status` um dos três valores do enum, `diagnosed_at` não
   pode ser data futura.
7. `HealthRecordFactory`.
8. Testes Pest:
   - CRUD completo com sucesso
   - `author_id` é sempre o usuário autenticado, mesmo se o payload tentar
     forçar outro valor
   - Matriz de permissão (mesmo padrão das tarefas anteriores)
   - Isolamento por facility
   - Eventos `RecordAccessed`/`RecordModified` disparados corretamente
     (`Event::fake()` + `assertDispatched`)
   - Soft delete não remove o registro do banco

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam
- [ ] `author_id` nunca aceito do payload do cliente
- [ ] Eventos de auditoria disparados em toda leitura/escrita

### O que NÃO fazer nesta tarefa

- Não crie a tabela `audit_logs` nem listener (TASK-107)
- Não implemente `NursingNote` (TASK-106)
- Não crie tela Vue (TASK-108)
- Não crie uma nova classe de evento — reutilize as de TASK-104

### Entrega

Abra o trabalho como um único PR com o título `TASK-105: HealthRecord model
and API`.

branch: `git checkout -b feature/TASK-105-health-record`