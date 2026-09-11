# TASK-505

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS v4, em `web/`
- **Testes**: Pest (backend), Vitest (frontend)
- **Padrão de código**: PSR-12 (backend), Composition API + `<script setup>` (frontend)

Pressupostos já resolvidos (não refaça, não questione):

- Model `User` já existe com `facility_id`, `status`, `photo_url`, e roles via Spatie (`admin`, `nurse`, `caregiver`, `familiar`).
- `UserController` já implementa CRUD (`/api/users`) com policies.
- `UserPolicy` controla acesso (`admin` pode gerenciar, outros devem ser admin ou nurse para ver).
- `StoreUserRequest`/`UpdateUserRequest` validam os campos básicos (`name`, `email`, `password`, `role`, `status`, `photo_url`).
- `UserResource` já retorna `id`, `name`, `email`, `facility_id`, `status`, `photo_url`, `roles`, `created_at`, `updated_at`.
- `AppSidebar.vue` já contém item "Funcionários" com rota `person` (pendente de implementação).
- `AppTopbar.vue` já tem mapa de breadcrumbs para rotas relacionadas.
- Rotas para `users` (`/usuarios`) já existem e funcionam.

## Contexto de Produto (Referência Visual)

Os designs aprovados mostram a navegação do sistema com item "Cadastros" no menu admin, contendo "Funcionários" como sub-item. O funcionário é essencial para o dia a dia das instituições — tanto quanto residentes. O objetivo desta tarefa é **estabelecer a estrutura** para o módulo de funcionários sem implementar telas ainda (elas virão nas tarefas subsequentes TASK-506, TASK-507, TASK-508).

## Tarefa: TASK-505 — Funcionários: estrutura do módulo (rotas, store, API)

### Objetivo

Criar a estrutura mínima do módulo `funcionarios` para suportar as funcionalidades de listagem, cadastro, edição e visualização de funcionários, seguindo os padrões arquiteturais do projeto.

### Escopo

1. **Novo módulo** `src/modules/funcionarios/`:
   - `index.ts` – barrel exports (api, store, types)
   - `api.ts` – client HTTP com funções:
     - `listEmployees(page?, options?)` – GET `/api/users` com filtro por `role` opicional (`nurse`, `caregiver`), escopado à facility
     - `createEmployee(payload)` – POST `/api/users` (role sempre `nurse` ou `caregiver` para MVP)
     - `fetchEmployee(id)` – GET `/api/users/{id}`
     - `updateEmployee(id, payload)` – PUT `/api/users/{id}`
     - `deleteEmployee(id)` – DELETE `/api/users/{id}`
   - `store.ts` – Pinia store `useEmployeeStore` com estado `employees`, `loading`, `error`, `current`, e actions:
     - `loadAll()` – carrega lista paginada
     - `create(payload)` – cria novo funcionário
     - `update(id, payload)` – atualiza funcionário
     - `remove(id)` – soft delete
     - `fetchOne(id)` – carrega funcionário único
   - `types.ts` (ou em `api.ts`) – tipos TypeScript:
     - `Employee` – interface com `id`, `name`, `email`, `role`, `status`, `phone`, `birthDate`, `facility_id`, `photo_url?`
     - `EmployeePayload` – payload parcial para criação/atualização

2. **Rotas em `src/router/index.ts`**:
   - `/funcionarios` → `EmployeeListView` (`name: "funcionarios-list"`)
     - Meta: `{ requiresAuth: true, roles: ["admin"] }`
   - `/funcionarios/novo` → `EmployeeFormView` (`name: "funcionarios-new"`)
     - Meta: `{ requiresAuth: true, roles: ["admin"] }`
   - `/funcionarios/:id` → `EmployeeDetailView` (`name: "funcionarios-detail"`)
     - Meta: `{ requiresAuth: true, roles: ["admin", "nurse", "caregiver"] }`
   - `/funcionarios/:id/editar` → `EmployeeFormView` (`name: "funcionarios-edit"`)
     - Meta: `{ requiresAuth: true, roles: ["admin"] }`

3. **Integração sidebar**:
   - Atualizar `AppSidebar.vue`: substituir `to: { name: "person" }` por `to: { name: "funcionarios-list" }` (mantém label "Funcionários").

4. **Breadcrumbs no topbar**:
   - Adicionar em `AppTopbar.vue` o mapa `funcionarios-list`, `funcionarios-new`, `funcionarios-edit`, `funcionarios-detail` com ícones apropriados.

5. **Testes Vitest**:
   - `src/modules/funcionarios/__tests__/api.test.ts` – mock da API, verifica chamadas corretas
   - `src/modules/funcionarios/__tests__/store.test.ts` – state updates, loading/error handling
   - `src/router/__tests__/router.test.ts` – novo teste: redireciona não-admin de `/funcionarios` para `/dashboard`; permite admin acessar `/funcionarios`

### Critérios de Aceite

- [x] `npm run test` passa, incluindo testes de novo store e rotas
- [x] `npm run lint` e `npm run build` passam sem erros
- [x] Módulo `funcionarios` criado com estrutura `api.ts`, `store.ts`, `index.ts`
- [x] Rota `funcionarios-list` acessível apenas por `admin` (restrito à administração)
- [x] Sidebar "Funcionários" aponta para rota `funcionarios-list`
- [x] Breadcrumbs configurados para todas as rotas de funcionários
- [x] Store expõe método `loadAll` que retorna lista de funcionários filtrando apenas por `nurse` e `caregiver` roles

### O que NÃO fazer nesta tarefa

- Não criar telas Vue (listagem, formulário, detalhes) — será TASK-506, TASK-507, TASK-508
- Não alterar nenhum código backend (API, Policy, Request, Resource) — já existem
- Não implementar navegação entre páginas (links internos) — ficará nas próximas tarefas
- Não alterar `UserRole` enum ou `UserPolicy` — apenas usar existente

### Entrega

Abra o trabalho como um único PR com o título `TASK-505: Funcionários module structure (routes, store, API)`.

branch: `feature/TASK-505-funcionarios-module-structure`
