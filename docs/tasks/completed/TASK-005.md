# TASK-005

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia, em `web/`
- **Banco de dados**: MySQL/MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission (papéis: `admin`, `enfermeiro`,
  `cuidador`, `familiar`)
- **Testes backend**: Pest
- **Padrão de código**: PSR-12 no backend; Composition API + `<script setup>`
  no frontend

Pressupostos já resolvidos em tarefas anteriores (não refaça, não questione):
- Projeto Laravel já está scaffolded (`api/`), rodando via Docker Compose.
- Sanctum já está instalado e `POST /api/login`, `POST /api/logout`,
  `GET /api/me` já funcionam.
- Spatie Laravel-Permission já está instalado, com os 4 papéis acima já
  seedados no banco.

Você vai trabalhar **apenas dentro do escopo da tarefa abaixo**. Não toque em
código de outros módulos (residentes, medicamentos, escalas, portal familiar)
— eles ainda não existem e não fazem parte desta tarefa.

## Tarefa: TASK-005 — CRUD de Instituição (Facility) e Usuário (User) vinculado a papel

### Objetivo

Toda a aplicação é multi-institucional: cada casa de repouso é uma `Facility`,
e todo `User` (funcionário do sistema — admin, enfermeiro, cuidador) pertence
a uma `Facility` e tem um papel (`role`). Esta tarefa cria a base de gestão
institucional e de usuários que todos os módulos seguintes vão depender.

### Modelo de dados

**Migration `facilities`**

| campo | tipo | observação |
|---|---|---|
| id | bigIncrements | |
| name | string | nome da instituição |
| cnpj | string, unique, nullable | |
| address | string, nullable | |
| city | string, nullable | |
| state | string(2), nullable | UF |
| phone | string, nullable | |
| email | string, nullable | |
| status | enum('active','inactive') default 'active' | |
| timestamps | | |
| softDeletes | | |

**Alteração na migration `users`** (a tabela `users` já existe, padrão do Laravel):

Adicionar via nova migration (`add_facility_id_to_users_table`):

| campo | tipo | observação |
|---|---|---|
| facility_id | foreignId, nullable, constrained('facilities') | nullable porque um super-admin do sistema pode não ter facility |
| status | enum('active','inactive') default 'active' | permite desativar usuário sem apagar |

O papel do usuário (`role`) já é gerenciado pelo Spatie Laravel-Permission
(tabela `model_has_roles`) — **não crie uma coluna `role` na tabela `users`**.

### Escopo do backend (`api/`)

1. **Migrations**: as duas descritas acima.
2. **Model `Facility`**: `$fillable`, `SoftDeletes`, relação `hasMany(User::class)`.
3. **Model `User`**: adicionar `belongsTo(Facility::class)`, trait `HasRoles`
   (Spatie), cast de `status`.
4. **`FacilityPolicy`**: apenas usuários com papel `admin` podem
   criar/editar/desativar instituições. Demais papéis podem apenas visualizar
   a própria instituição (`view`), não listar todas.
5. **`UserPolicy`**: `admin` pode criar/editar/desativar usuários **dentro da
   própria facility**. Um admin de uma facility não pode gerenciar usuários
   de outra facility (checar `facility_id` na policy, não confiar em input do
   cliente). Demais papéis só podem visualizar o próprio perfil.
6. **Controllers** (`app/Http/Controllers/Api/`):
   - `FacilityController`: `index` (só admin, lista todas — pensar aqui num
     cenário de operador da plataforma; se não existir esse conceito ainda,
     `index` retorna só a facility do usuário logado), `store`, `show`,
     `update`, `destroy` (soft delete).
   - `UserController`: `index` (escopado à facility do usuário logado),
     `store` (cria usuário + atribui role via Spatie), `show`, `update`,
     `destroy` (soft delete — nunca hard delete usuário).
7. **FormRequests**: `StoreFacilityRequest`, `UpdateFacilityRequest`,
   `StoreUserRequest` (validar `role` como um dos 4 papéis válidos, `email`
   único, senha com regras mínimas), `UpdateUserRequest`.
8. **Resources**: `FacilityResource`, `UserResource` (o `UserResource` deve
   incluir o(s) `role(s)` do usuário no JSON de resposta, mas nunca o campo
   `password`).
9. **Rotas** em `routes/api.php`, protegidas por `auth:sanctum`:
   - `apiResource('facilities', FacilityController::class)`
   - `apiResource('users', UserController::class)`
10. **Factories**: `FacilityFactory`, ajustar `UserFactory` para vincular
    `facility_id` e atribuir um papel via Spatie.
11. **Testes Pest** (`tests/Feature/`):
    - `FacilityTest`: CRUD completo testando a matriz de permissão por papel
      (admin passa, os outros 3 papéis recebem 403 nas ações de escrita).
    - `UserTest`: CRUD completo, incluindo o teste explícito de que um admin
      da Facility A não consegue editar/ver usuário da Facility B (deve
      retornar 403 ou 404 — escolha um e documente no PR).
    - Teste de que criar um usuário sem `role` válido retorna 422.
    - Teste de que `destroy` faz soft delete (usuário não aparece em
      `User::all()` mas continua no banco).

### Escopo do frontend (`web/`)

Criar módulo `src/modules/facilities/` e `src/modules/users/`, cada um com:

- `api.ts`: funções de chamada à API (list/create/update/delete)
- `store.ts` (Pinia): estado da lista + item selecionado
- `views/`: `FacilityListView.vue`, `FacilityFormView.vue`,
  `UserListView.vue`, `UserFormView.vue`
- No formulário de usuário, o campo de papel (`role`) deve ser um `<select>`
  com as 4 opções fixas (`admin`, `enfermeiro`, `cuidador`, `familiar`)
- Ocultar as telas/ações inteiras do menu se o usuário logado não for `admin`
  (usar composable `usePermission`, criando-o de forma simples se ainda não
  existir)
- Rotas: `/instituicoes`, `/instituicoes/nova`, `/instituicoes/:id/editar`,
  `/usuarios`, `/usuarios/novo`, `/usuarios/:id/editar`
- Testes Vitest: renderização da lista, submissão do formulário chamando a
  API com o payload correto, campo de papel exibindo as 4 opções

### Critérios de aceite (checklist final antes de abrir o PR)

- [x] `php artisan migrate` roda sem erro a partir de um banco limpo
- [x] `php artisan test` — todos os testes passam, incluindo a matriz de
      permissão e o isolamento entre facilities
- [x] `npm run test` (frontend) passa
- [x] `npm run lint` e `npm run build` passam sem erro
- [x] Nenhum endpoint retorna o campo `password` no JSON
- [x] Um admin não consegue, via API, editar usuário de outra facility
      (mesmo manipulando o `facility_id` no payload — a policy deve ignorar
      isso e usar a facility do usuário autenticado)
- [x] Fluxo manual funciona: logar como admin, criar instituição, criar
      usuário vinculado com papel `cuidador`, ver na listagem

### O que NÃO fazer nesta tarefa

- Não crie os módulos de residentes, medicamentos, escalas ou portal familiar
- Não implemente recuperação de senha / convite por e-mail (fica para uma
  tarefa futura de "gestão de conta")
- Não crie um conceito de "super-admin multi-facility" além do mínimo descrito
  acima — se isso for necessário, é escopo de outra tarefa
- Não adicione dependências novas (frontend ou backend) sem justificar
  explicitamente no PR

### Entrega

Abra o trabalho como um único PR com o título `TASK-005: Facility and User CRUD`,
descrevendo no corpo do PR qualquer decisão de design que você tomou onde a
especificação acima deixou espaço de interpretação (ex.: 403 vs 404 no
isolamento entre facilities).
