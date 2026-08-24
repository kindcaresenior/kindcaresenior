# TASK-106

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
essas mesmas classes**, não crie novas. `HealthRecord` já existe (TASK-105)
como referência de padrão a seguir (Policy, controller aninhado em
residente, disparo de eventos).

### Nota sobre auditoria

Assim como em TASK-104 e TASK-105, esta tarefa dispara os eventos de
auditoria, mas o listener que grava em `audit_logs` só existe a partir de
TASK-107. Isso é esperado e intencional.

## Tarefa: TASK-106 — Model + Migration `NursingNote`

### Objetivo

Registrar a evolução diária da enfermagem: anotações de rotina sobre o
estado do residente (diferente do `HealthRecord`, que é mais estável —
`NursingNote` é o registro do dia a dia, potencialmente várias entradas por
dia, por residente).

### Modelo de dados

**Migration `nursing_notes`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| resident_id | foreignId, constrained | |
| author_id | foreignId, constrained('users') | quem registrou |
| note | text | conteúdo da evolução |
| shift | enum('manhã','tarde','noite') | turno em que foi registrada |
| recorded_at | datetime | quando o fato observado ocorreu (pode diferir de `created_at`) |
| timestamps | | |
| softDeletes | | |

### Escopo

1. Migration acima.
2. Model `NursingNote`: `$fillable`, `SoftDeletes`, `belongsTo(Resident::class)`,
   `belongsTo(User::class, 'author_id')`, cast de `recorded_at` como
   `datetime`.
3. Atualizar `Resident`: relação `nursingNotes(): HasMany`, substituindo o
   `// TODO` da TASK-101.
4. `NursingNotePolicy` (estendendo `BasePolicy`): `admin`, `enfermeiro` e
   `cuidador` podem **criar** (evolução diária é tipicamente registrada
   também por cuidadores, não só enfermeiros — essa é a principal diferença
   de permissão em relação a `HealthRecord`); apenas `admin` e `enfermeiro`
   podem **editar/excluir** uma nota já criada (para preservar a
   confiabilidade do registro — um cuidador não deve conseguir alterar uma
   nota depois de registrada, apenas quem tem papel clínico/administrativo);
   todos os três papéis podem **visualizar**; `familiar` sem acesso. Mesmo
   isolamento por `facility_id` do residente das tarefas anteriores.
5. API aninhada em residente (`app/Http/Controllers/Api/NursingNoteController.php`):
   - `GET /api/residents/{resident}/nursing-notes` — lista paginada,
     ordenada por `recorded_at` decrescente (dispara `RecordAccessed`,
     `modelClass: NursingNote::class`)
   - `POST /api/residents/{resident}/nursing-notes` — cria, `author_id`
     sempre o usuário autenticado (dispara `RecordModified`, `action:
     'create'`)
   - `PUT /api/residents/{resident}/nursing-notes/{nursingNote}` — atualiza,
     restrito a `admin`/`enfermeiro` pela Policy (dispara `RecordModified`,
     `action: 'update'`)
   - `DELETE /api/residents/{resident}/nursing-notes/{nursingNote}` — soft
     delete, restrito a `admin`/`enfermeiro` (dispara `RecordModified`,
     `action: 'delete'`)
   - Rotas protegidas por `auth:sanctum` e pela `NursingNotePolicy`
6. `StoreNursingNoteRequest`/`UpdateNursingNoteRequest`: `note` obrigatório
   e não vazio, `shift` um dos três valores do enum, `recorded_at`
   obrigatório e não pode ser futuro.
7. `NursingNoteFactory`.
8. Testes Pest:
   - `cuidador` consegue criar nota, mas **não** consegue editar/excluir uma
     nota existente (nem a própria) — este é o ponto de permissão mais
     importante desta tarefa, cubra com teste explícito
   - `admin`/`enfermeiro` conseguem criar, editar e excluir
   - `author_id` sempre o usuário autenticado, nunca vindo do payload
   - Listagem paginada e ordenada por `recorded_at` decrescente
   - Isolamento por facility
   - Eventos `RecordAccessed`/`RecordModified` disparados corretamente
   - Soft delete não remove o registro do banco

### Critérios de aceite

- [ ] `php artisan test` — todos os testes passam
- [ ] `cuidador` consegue criar mas não editar/excluir nota (coberto por
      teste explícito, não apenas implícito na matriz genérica)
- [ ] `author_id` nunca aceito do payload do cliente
- [ ] Eventos de auditoria disparados em toda leitura/escrita

### O que NÃO fazer nesta tarefa

- Não crie a tabela `audit_logs` nem listener (TASK-107)
- Não crie tela Vue (TASK-108)
- Não crie uma nova classe de evento — reutilize as de TASK-104
- Não permita que `cuidador` edite ou exclua notas — essa restrição é
  intencional e não deve ser "flexibilizada" por conveniência

### Entrega

Abra o trabalho como um único PR com o título `TASK-106: NursingNote model
and API`, deixando explícito no corpo do PR que a diferença de permissão
entre criar (3 papéis) e editar/excluir (2 papéis) é proposital.

branch: `git checkout -b feature/TASK-106-nursing-note`