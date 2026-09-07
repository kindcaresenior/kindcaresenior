# TASK-102


Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Banco de dados**: MySQL/MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission
- **Testes**: Pest
- **Padrão de código**: PSR-12

Pressupostos já resolvidos (não refaça, não questione):
- Model `Resident` e migration `residents` já existem (TASK-101).
- Model `User` tem `facility_id` e papel via Spatie (TASK-005).
- Convenção de autorização definida em TASK-006: `app/Policies/BasePolicy.php`
  com o método `hasRole()`, e `Gate::before` dando bypass a `admin` **dentro
  da mesma facility** (a checagem de facility deve ser feita explicitamente
  em cada Policy que usa dado com `facility_id`, não confiar cegamente no
  bypass global).
- Erros de autorização (403) e autenticação (401) retornam JSON padronizado
  sem stack trace (TASK-006).

## Tarefa: TASK-102 — API CRUD de `Resident` (com Policy)

### Objetivo

Expor `Resident` via API REST, com controle de acesso por papel **e**
isolamento por instituição (um usuário de uma facility nunca pode ver ou
editar residente de outra facility, independentemente do papel).

### Escopo

1. **`ResidentPolicy`** (`app/Policies/ResidentPolicy.php`, estendendo
   `BasePolicy`):
   - `viewAny`/`view`: `admin`, `enfermeiro`, `cuidador` podem, **desde que**
     o residente pertença à mesma `facility_id` do usuário autenticado
   - `create`/`update`: apenas `admin` e `enfermeiro`, mesma checagem de
     facility
   - `delete` (soft delete): apenas `admin`, mesma checagem de facility
   - `familiar`: **negar tudo** por enquanto — o vínculo familiar↔residente
     só existe a partir da Fase 4; até lá, retornar 403 para esse papel em
     qualquer ação
2. **`StoreResidentRequest`/`UpdateResidentRequest`**: validação dos campos
   definidos na TASK-101 (`name` obrigatório, `birth_date` data válida no
   passado, `cpf` formato válido quando informado, `status` um dos dois
   valores do enum). O `facility_id` do residente criado **não vem do
   payload do cliente** — deve ser sempre atribuído a partir da
   `facility_id` do usuário autenticado, no controller/service, ignorando
   qualquer valor enviado no request.
3. **`ResidentResource`**: formatar a resposta JSON com todos os campos de
   `residents`, exceto dados internos (`deleted_at` só aparece se
   `withTrashed` for explicitamente solicitado por um `admin`).
4. **`ResidentController`** (`app/Http/Controllers/Api/ResidentController.php`):
   `index` (paginado, **escopado automaticamente à facility do usuário
   logado** — nunca listar residentes de outras instituições, mesmo que o
   usuário manipule query params), `store`, `show`, `update`, `destroy`
   (soft delete).
5. **Rotas** em `routes/api.php`: `apiResource('residents',
   ResidentController::class)`, protegidas por `auth:sanctum`.
6. **Testes Pest** (`tests/Feature/ResidentApiTest.php`):
   - Matriz de permissão completa: para cada um dos 4 papéis, testar
     `index`, `store`, `update`, `destroy` (o que deve passar e o que deve
     retornar 403)
   - Teste explícito de isolamento: usuário `admin` da Facility A **não
     consegue ver nem editar** residente da Facility B (esperar 403 ou 404 —
     escolher um e documentar a decisão no PR, seguindo o mesmo padrão
     usado em TASK-005 para consistência)
   - Teste de que enviar `facility_id` diferente no payload de `store` é
     ignorado — o residente criado sempre fica vinculado à facility do
     usuário autenticado
   - Teste de validação: campos obrigatórios ausentes retornam 422
   - Teste de que `destroy` faz soft delete (não aparece em `index`, mas
     continua no banco)

### Critérios de aceite

- [x] `php artisan test` — todos os testes passam, incluindo a matriz de
       permissão e o isolamento entre facilities
- [x] `index` é paginado
- [x] `facility_id` nunca é aceito diretamente do payload do cliente
- [x] Papel `familiar` recebe 403 em toda ação deste endpoint

### O que NÃO fazer nesta tarefa

- Não crie a tela Vue (TASK-103)
- Não implemente `Allergy`, `HealthRecord` ou `NursingNote` (TASK-104/105/106)
- Não implemente eventos de auditoria ainda (TASK-107) — se quiser deixar um
  `// TODO` no controller apontando para onde a auditoria vai entrar, tudo
  bem, mas não implemente o disparo do evento nesta tarefa
- Não implemente filtro/busca avançada além de paginação simples

### Entrega

Abra o trabalho como um único PR com o título `TASK-102: Resident API CRUD
with Policy`, documentando no corpo do PR a decisão de 403 vs 404 no
isolamento entre facilities.

branch: `git checkout -b feature/TASK-102-resident-api-crud`
