# TASK-104

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione): `Resident` já existe
com API CRUD e Policy funcionando (TASK-101/102). Convenção de `BasePolicy`
definida em TASK-006.

### Nota importante sobre auditoria (leia antes de começar)

Esta tarefa mexe em **dado de saúde sensível** (alergia é dado clínico). A
tabela `audit_logs` e o listener que efetivamente grava os registros de
auditoria só serão criados na **TASK-107**, que vem depois desta na ordem do
roadmap. Para não bloquear o paralelismo entre tarefas, o desenho é o
seguinte: **você cria e dispara os eventos de domínio aqui**, mesmo sem
nenhum listener ouvindo-os ainda. Isso é intencional — eventos disparados
sem listener no Laravel não geram erro, apenas não têm efeito até que
TASK-107 registre o listener. Assim, quando TASK-107 for concluída, a
auditoria de tudo que TASK-104 fez passa a funcionar retroativamente, sem
precisar alterar o código desta tarefa.

## Tarefa: TASK-104 — Model + Migration `Allergy` (N:N com Resident)

### Objetivo

Registrar as alergias de cada residente. Um residente pode ter várias
alergias, e uma alergia (ex.: "Dipirona", "Látex") pode estar associada a
vários residentes — por isso a relação é N:N, com dados extras no pivot
(severidade, observação).

### Modelo de dados

**Migration `allergies`** (catálogo de alergias conhecidas)

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| name | string, unique | ex.: "Dipirona", "Látex", "Amendoim" |
| category | string, nullable | ex.: "medicamento", "alimento", "outro" |
| timestamps | | |

**Migration `allergy_resident`** (pivot)

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| resident_id | foreignId, constrained | |
| allergy_id | foreignId, constrained | |
| severity | enum('leve','moderada','grave') | |
| notes | text, nullable | |
| timestamps | | |
| unique | (`resident_id`, `allergy_id`) | não permitir a mesma alergia duplicada para o mesmo residente |

### Escopo

1. Migrations acima.
2. Model `Allergy`: `$fillable`, `belongsToMany(Resident::class)->using(...)`
   ou relação padrão do Eloquent com `withPivot('severity', 'notes')`.
3. Model pivot `AllergyResident` (estendendo `Pivot`), se optar por pivot
   model customizado (recomendado para manter os campos extras tipados).
4. Atualizar `Resident`: adicionar a relação `allergies(): BelongsToMany`
   (substituindo o `// TODO` deixado pela TASK-101).
5. **Eventos de domínio** (`app/Events/`):
   - `RecordAccessed` — payload: `modelClass` (string, ex.:
     `Allergy::class`), `modelId`, `residentId` (o residente ao qual o dado
     pertence, para facilitar consulta futura no audit log), `userId`,
     `action` (string, ex.: `'view'`)
   - `RecordModified` — mesmo payload, mas `action` sendo `'create'`,
     `'update'` ou `'delete'`
   - Ambos são classes de evento simples (não precisam de broadcast, apenas
     `Illuminate\Foundation\Events\Dispatchable`)
6. `AllergyPolicy` (estendendo `BasePolicy`): `admin` e `enfermeiro` podem
   criar/editar/remover a associação residente↔alergia; `cuidador` só
   visualiza; `familiar` sem acesso — sempre respeitando o isolamento por
   `facility_id` do residente (mesma lógica da `ResidentPolicy`).
7. API mínima aninhada em residente (`app/Http/Controllers/Api/AllergyController.php`):
   - `GET /api/residents/{resident}/allergies` — lista as alergias do
     residente (dispara `RecordAccessed` para cada leitura da coleção, um
     único evento por request é suficiente, não precisa um por item)
   - `POST /api/residents/{resident}/allergies` — associa uma alergia
     existente (ou cria uma nova no catálogo, se não existir — decida e
     documente no PR) com severidade/observação, dispara `RecordModified`
     com `action: 'create'`
   - `DELETE /api/residents/{resident}/allergies/{allergy}` — remove a
     associação (não a alergia do catálogo), dispara `RecordModified` com
     `action: 'delete'`
   - Rotas protegidas por `auth:sanctum` e pela `AllergyPolicy`
8. `AllergyFactory` e seed mínimo opcional de um catálogo básico de alergias
   comuns (ex.: 10-15 itens), via seeder próprio (`AllergySeeder`), **não**
   obrigatório para os testes passarem, mas recomendado para facilitar o uso
   manual do sistema.
9. Testes Pest:
   - Associação de alergia a residente com sucesso, incluindo severidade
   - Constraint de unicidade (mesma alergia duas vezes no mesmo residente é
     rejeitada)
   - Matriz de permissão básica (`admin`/`enfermeiro` podem escrever,
     `cuidador` só lê, `familiar` 403)
   - Isolamento por facility (mesmo padrão das tarefas anteriores)
   - **Os eventos `RecordAccessed`/`RecordModified` são de fato disparados**
     nas ações de leitura/escrita — usar `Event::fake()` e `Event::assertDispatched(...)`

### Critérios de aceite

- [x] `php artisan test` — todos os testes passam, incluindo a asserção de
       que os eventos são disparados
- [x] Constraint de unicidade `(resident_id, allergy_id)` funciona
- [x] Nenhum listener foi criado nesta tarefa — apenas os eventos e seus
       disparos (o listener é escopo de TASK-107)

### O que NÃO fazer nesta tarefa

- Não crie a tabela `audit_logs` nem nenhum listener (TASK-107)
- Não implemente `HealthRecord` ou `NursingNote` (TASK-105/106)
- Não crie tela Vue (TASK-108)

### Entrega

Abra o trabalho como um único PR com o título `TASK-104: Allergy model and
API`, documentando a decisão sobre criação automática de alergia nova no
catálogo via `POST`.

branch: `git checkout -b feature/TASK-104-allergy`