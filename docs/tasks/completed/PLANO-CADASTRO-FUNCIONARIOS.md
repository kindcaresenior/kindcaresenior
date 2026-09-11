# Plano Técnico – Cadastro de Funcionários KindCareSenior

## 1. Resumo da arquitetura atual

O projeto é um **monorepo Laravel 13 + Vue 3 SPA**.
- **Backend**: API RESTful com Sanctum (cookie) + Spatie permissions, model `User` já contém `facility_id`, roles via enum `UserRole` (admin, nurse, caregiver, familiar). Políticas (`UserPolicy`) controlam RBAC por facility.
- **Frontend**: Vue 3 com Pinia, Vue Router, Tailwind CSS v4 (styled via `style.css` design tokens). Módulos em `src/modules/*`, cada um com `views/`, `components/`, `store.ts`, `api.ts`. UI genéricos em `src/shared/components` (AppModal, AppConfirmDialog, AppSidebar, AppTopbar, AppToastContainer) e composables (`usePermission`, `useToast`, `usePermission`).
- **Padrões**: controllers finos → service → resource; FormRequest por endpoint; resources JSON; policies transversal; breadcrumbs no topbar; sidebar com itens de navegação agrupados (Dashboard → Residentes → Medicamentos → Escalas/Relatórios, admin adiciona "Cadastros" > Usuários/Funcionários/Quartos).

## 2. O que já existe e pode ser reutilizado

- **Backend**:
  - `User` model com `name`, `email`, `password`, `facility_id`, `status`, `photo_url`.
  - `UserController` (CRUD + policy authorization).
  - `UserService` (cria/atualiza com role assignment).
  - `StoreUserRequest` / `UpdateUserRequest` validam `name`, `email`, `password`, `role` (enum `UserRole::values()`) e `status`.
  - `UserResource` formata resposta (id, name, email, facility_id, status, photo_url, roles).
  - Políticas já implementam `sameFacility` — o `facility_id` nunca vem do cliente, vem do usuário autenticado.

- **Frontend**:
  - `AppSidebar.vue` – já inclui item "Funcionários" apontando para rota `person` (pendente).
  - `UserListView.vue` – tabela, filtros, busca, ações (editar/desativar).
  - `UserFormModal.vue` – modal de criar/editar usuário com campos name/email/password/role/status, usando `useToast`.
  - `usePermission` – `hasRole`, `isAdmin`, `AVAILABLE_ROLES`.
  - `useToast` – notificações de sucesso/erro.
  - `AppModal`, `AppConfirmDialog` – componentes de modal/confirmação.
  - `AppTopbar.vue` – breadcrumbs; mapa de rotas já inclui `users`, `users-new`, `users-edit`.
  - Utilitários Tailwind: `field`, `field-label`, `btn-primary`, `btn-secondary`, `badge-success`, `badge-warning`, etc.
  - Design tokens em `style.css`: cores semânticas, raios, sombras, tipografia.

- **Roteamento**: já definido para `/usuarios`, `/usuarios/novo`, `/usuarios/:id/editar` com roles `["admin","nurse"]`. A rota de "Funcionários" na sidebar (`name: "person"`) ainda não existe, mas a estrutura está pronta.

## 3. Análise dos templates do Google Stitch

| Template | Estrutura | Campos-chave | Observações |
|----------|-----------|--------------|-------------|
| **cad-enfermeiro.html** | 4‑step wizard (Acesso, Dados/Crachá, COREN/Procedimentos, Turno/Escala). Visual de cards, stepper pills, indicadores de progresso. | username, perfil clínico, e‑mail institucional, nome completo, nome escala, telefone, data nascimento, status operação, nº COREN, validade, especialidade, procedimentos (checkboxes), comprovante COREN, turno/entrada/saída/ala, dimensionamento ANVISA. | Muito específico para enfermagem (COREN, especialidade, competências). 9‑step "9/9 campos essenciais" no rodapé. |
| **cad-cuidador-desktop.html** | 4‑step form similar, mas com foto de perfil, categoria CBO, competências em chips, escala/horário/ala, observações. | nome completo, nome exibição, CPF (opcional), data nascimento, telefone, e‑mail, status inicial, categoria profissional, nº registro/COREN, última reciclagem, competências (chips), anexo certificado, regime escala, horário entrada/saída, ala/ setor, ANVISA 1:4, observações. | Similar ao enfermeiro mas substitui COREN por CBO e usa botões‑chips para habilidades. |
| **cad-cuidador-mobile.html** | Versão simplificada mobile, 1‑page (Etapa 1 de 1). Formulário vertical com cards, campos condensados, stepper horizontal no topo. | username, perfil de acesso, envio de convite, nome completo, nome exibição, CPF opcional, data nascimento, telefone, e‑mail, status inicial, categoria profissional, nº registro/COREN, última reciclagem, competências (chips), anexo certificado, regime escala, horário entrada/saída, ala, ANVISA 1:4, observações. | Campos condensados, layout mobile‑first, stepper visual no topo. |

**O que aproveitar**: estrutura de passos/sections (útil para organizar visualmente), uso de cards/grid para agrupamento, stepper horizontal no topo, validação de campos obrigatórios com asterisco, indicadores de progresso "X/Y obrigatórios". **O que NÃO copiar**: campos específicos de enfermagem (COREN, especialidade, procedimentos), dimensionamento ANVISA, validações de foto de crachá, upload de documentos, chips de competências (domínio específico), nav‑pills ancoras, barras de ação fixas na bottom.

## 4. O que NÃO devemos levar para o MVP

- **Campos COREN / inscrição de conselho** – específica de enfermagem, pode vir depois.
- **Especialidade / pós‑graduação** – informação complementar.
- **Competências / checklist de procedimentos** – domain‑specific, futura extensão.
- **Carregamento / remoção de foto de crachá** – pode ser adicionado sem bloquear cadastro.
- **Dimensionamento ANVISA / RDC 502** – cálculo complexo, não crítico para cadastro.
- **Upload de documentos (PDF/JPG)** – importante mas pode ser fase 2.
- **Passo‑a‑passo wizard (4 steps)** – o projeto usa formulários em página única + modal; o wizard agregaria complexidade desnecessária agora.
- **Indicadores de progresso "9/9 campos"** – visual nice‑to‑have, não funcional para MVP.
- **Rótulos em português** – API usa inglês; labels frontend já são localizadas via `roleLabel`. Não misture português em campos de validação/backend.

## 5. Cadastro MVP proposto

| Campo | Obrigatório? | Motivo | No MVP? |
|-------|--------------|--------|---------|
| **name** | Sim | Identificação do funcionário | Sim |
| **email** | Sim | Login / contato institucional | Sim |
| **password** | Sim (apenas no create) | Acesso ao sistema (Sanctum) | Sim (apenas create) |
| **role** | Sim | Define permissões (nurse/caregiver) e acesso a módulos | Sim |
| **status** | Não (padrão "active") | Pode ser alterado depois; padrão já cobre início | Não (default) |
| **fullName** (nome completo) | Sim | Nome exibido em relatórios, UI, listagens | Sim |
| **phone** (WhatsApp) | Sim | Contato direto, comunicação interna | Sim |
| **birthDate** | Sim | Necessário para compliance/idade, cálculos de escala | Sim |
| **displayName** (nome na escala) | Opcional | Pode ser igual ao `name`; útil mas não bloqueia | Deixar para depois |
| **cpf** | Opcional | Dado sensível, LGPD; pode ser cadastrado depois | Deixar para depois |
| **photo_url** | Opcional | Identificação visual; upload em fase 2 | Deixar para depois |
| **coRN / registration** | Opcional | Apenas enfermeiros; estrutura reservada para future | Deixar para depois |
| **category / CBO** | Opcional | Classifica profissional; futuro filtro | Deixar para depois |
| **shift / schedule** | Opcional | Regime de trabalho; escala futura | Deixar para depois |
| **ward / sector** | Opcional | Ala/lotação; pode ser adicionado depois | Deixar para depois |
| **competencies** | Opcional | Checklist de habilidades; futuro módulo | Deixar para depois |

**Classificação resumida**:
- **Obrigatório**: name, email, password (create), role, status (default), fullName, phone, birthDate.
- **Opcional**: displayName, photo_url, cpf, coRN, category, shift, ward, competências.
- **Deixar para depois**: tudo que for específico de enfermagem (COREN, especialidade, procedimentos) ou dependente de carga administrativa (documentos, anexos).

## 6. Estratégia para cuidador e enfermeiro

O backend já usa **uma única tabela `users`** com coluna `role` (`admin`, `nurse`, `caregiver`, `familiar`) via Spatie. A solução mais simples e sustentável é:

- **Um único cadastro de funcionário** (página `/funcionários/novo`) que seleciona o `role` no formulário.
- O `role` determina quais módulos o usuário poderá acessar (sidebar itens, breadcrumbs, proteção de rota).
- Não há necessidade de tabelas separadas (`nurses`, `caregivers`) nem de fluxos de cadastro totalmente distintos no momento.
- Campos "específicos" (COREN para nurse, CBO para caregiver) serão exibidos/ocultos condicionalmente no formulário, mas **não serão gravados no MVP** — serão opcionais e aparecerão em fase 2.
- Isso evita duplicação de telas, lógica e manutenção, mantendo a arquitetura limpa e consistente.

## 7. Fluxo de usuário

```
Funcionários (sidebar admin)
   ↓
Lista de funcionários (tabela com name, role, status, actions)
   ↓
Novo funcionário
   ↓
Formulário simplificado (single page, campos essenciais)
   ↓
Salvar
   ↓
API: UserService.create → UserResource (sem password)
   ↓
Sucesso: toast "Funcionário criado com sucesso."
   ↓
Voltar para lista / visualizar ficha do funcionário
```

**Fluxo de edição** (futuro):
Ao clicar em "Editar" na lista, abrir modal/redirect para página de edição com dados pre‑populados. Campos obrigatórios mantidos; senha somente se for alterar.

**Fluxo de cross‑facility**:
- O `facility_id` é derivado do usuário logado (via `UserService.create` injeta `$actor->facility_id`).
- Lista de funcionários filtra por `facility_id` do admin corrente (já testado nos testes `UserTest`).
- Um usuário de Facility A não vê funcionários de Facility B.

## 8. Estrutura de páginas e rotas

| Rota | Nome | Meta | Componente |
|------|------|------|------------|
| `/funcionarios` | `funcionarios-list` | `requiresAuth: true, roles: ["admin"]` | `EmployeeListView.vue` (tabela, busca, filtro por role/status) |
| `/funcionarios/novo` | `funcionarios-new` | `requiresAuth: true, roles: ["admin"]` | `EmployeeFormView.vue` (formulário single‑page) |
| `/funcionarios/:id` | `funcionarios-detail` | `requiresAuth: true, roles: ["admin","nurse","caregiver"]` | `EmployeeDetailView.vue` (visualização, breve) |
| `/funcionarios/:id/editar` | `funcionarios-edit` | `requiresAuth: true, roles: ["admin"]` | `EmployeeFormView.vue` (reutiliza form, modo edit) |

A rota `person` já apontada no sidebar será substituída/ajustada para `funcionarios-list`. O topbar (`AppTopbar`) já tem mapa de breadcrumbs; basta adicionar entradas `funcionarios-list`, `funcionarios-new`, `funcionarios-edit`.

## 9. Componentes

### Reutilizáveis (já existentes)

- `AppSidebar` – basta atualizar rota `person` → `funcionarios-list`.
- `AppTopbar` – já tem breadcrumb para `users`; adicionar `funcionarios-*`.
- `AppModal`, `AppConfirmDialog` – para confirmações de exclusão, etc.
- `useToast` / `AppToastContainer` – feedback de sucesso/erro.
- `usePermission` – checagem de roles.
- Utilitários `field`, `field-label`, `btn-primary`, `btn-secondary`, `badge-*` do `style.css`.
- `UserFormModal` – pode ser reaproveitado como base, mas para MVP criaremos `EmployeeFormView` página dedicada (não modal) para acompanhar a experiência visual dos templates, mantendo consistência com a arquitetura " página dedicada ".
- `ResidentFormView` / `FacilityFormView` – padrões de form em página única a seguir.

### Novos (serão criados)

- `EmployeeListView.vue` – nova página de lista (ou adaptar `UserListView` filtrando por role).
- `EmployeeFormView.vue` – página de formulário single‑page com sections em cards (inspirado nos templates, mas sem wizard).
- Possibly `EmployeeCard.vue` – item de linha na lista (pode reutilizar `ResidentCard` pattern).

## 10. Backend e banco

### Já existente

- Tabela `users` já tem `facility_id` (foreign key → facilities, `nullOnDelete`), enum `status` (`active`/`inactive`), `photo_url` (nullable).
- Policies `UserPolicy` – viewAny/ create/ update/ delete exigem `admin` + mesma facility.
- Endpoints API: `GET /api/users`, `POST /api/users`, `GET /api/users/{id}`, `PUT /api/users/{id}`, `DELETE /api/users/{id}`.
- Validações: `StoreUserRequest` já aceita `role` via `UserRole::values()` e valida `unique:users,email`.
- Testes `UserTest` já garantem: criação com role, filtro por facility, senha não retornado, photo_url opcional, `facility_id` ignorado pelo cliente.

### Necessário criar/alterar

- **Rotas API** já cobrem criação/listagem/edição; não precisamos criar novos endpoints.
- **Nenhuma migration nova**: a estrutura existente já suporta os campos do MVP (`name`, `email`, `password`, `role`, `status`, `facility_id`, `photo_url`). Caso queiramos `displayName` ou `cpf` como coluna extra, seria migration, mas para MVP usaremos apenas campos existentes ou opcionais que não exigem coluna DB (armazenados no payload mas pode ser `null`/string opcional).
- **Service** `UserService` já injeta `facility_id` do ator; basta garantir que o frontend não envie `facility_id`.
- **Resources** `UserResource` já formata resposta adequada; não precisamos de novo resource.

## 11. Plano de implementação

### Fase 1 — Estrutura (1 dia)
- **Arquivos criados**:
  - `web/src/router/index.ts` – adicionar rotas `funcionarios-list`, `funcionarios-new`, `funcionarios-edit`, `funcionarios-detail`.
  - `web/src/modules/funcionarios/index.ts` – barrel exports (api, store, types).
  - `web/src/modules/funcionarios/api.ts` – wrappers `listEmployees`, `createEmployee`, `getEmployee`, `updateEmployee`.
  - `web/src/modules/funcionarios/store.ts` – Pinia store com `items`, `loading`, `error`, `loadAll`, `create`, `update`.
  - `web/src/modules/funcionarios/views/EmployeeListView.vue` – tabela, busca, filtros (role, status).
  - `web/src/modules/funcionarios/views/EmployeeFormView.vue` – formulário single‑page.
  - `web/src/components/AppSidebar.vue` – atualizar rota `person` → `funcionarios-list` (manter label "Funcionários").
- **Arquivos alterados**:
  - `web/src/router/index.ts` – novas rotas.
  - `web/src/App.vue` – não precisa de mudança (já renderiza shell autêntico).
- **Componentes reutilizados**: `AppSidebar`, `AppTopbar`, `usePermission`, `useToast`, `field`/`btn` utilities, `UserResource` (via API).
- **Backend**: nenhuma alteração (já têm endpoints e policies).
- **Riscos**: garantir que rota `person` não colida com outras; garantir `facility_id` filtering já funciona.

### Fase 2 — Cadastro MVP (2 dias)
- **Formulário** `EmployeeFormView.vue` com campos obrigatórios: `name`, `email`, `password` (apenas create), `role` (select com `admin`, `nurse`, `caregiver`), `fullName` (synced com `name`), `phone`, `birthDate` (input `date`).
- **Validações** via `StoreUserRequest` (já existentes) – `name`, `email`, `password` (min 8), `role` (enum).
- **Integração API** `createEmployee` → `UserService.create` (já injeta `facility_id`).
- **Toast** de sucesso/erro.
- **Roteamento**: após salvar, redirecionar para `funcionarios-list`.
- **Comportamento**: se for edição (`userId` preenchido), usar `updateUser` service; campos `password` somente se preenchido.
- **Testes**: Pest para validar criação com role inválido, email duplicado, senha curta; verificação de que `facility_id` vem do usuário logado e não do payload.

### Fase 3 — Lista de funcionários (1 dia)
- `EmployeeListView.vue` reutilizando tabela pattern de `UserListView` mas com colunas: Nome, Função (badge), Status (badge), Ações (editar/desativar).
- Filtros client‑side: role, status, busca por nome.
- Botão "Novo" leva ao form.
- Cross‑facility filtering já garante que admin vê apenas os seus.

### Fase 4 — Detalhes e edição (1 dia)
- Página `EmployeeDetailView.vue` (opcional para MVP) exibindo dados lidos via `GET /api/users/{id}`.
- Botão "Editar" abre `EmployeeFormView` em modo pre‑populado.

### Fase 5 — Informações complementares (future, só se houver necessidade real)
- Adicionar campos `cpf`, `photo_url`, `coRN`, `category`, `shift`, `ward`, `competências` como campos opcionais em formulário posterior, migrations opcionais, telas extras. Nunca bloqueie o cadastro base.

## 12. Arquivos que serão afetados

### Arquivos existentes (provavelmente modificados)

| Arquivo | Motivo da alteração |
|---------|---------------------|
| `web/src/router/index.ts` | Inserir rotas `funcionarios-*` e `person` → `funcionarios-list`. |
| `web/src/components/AppSidebar.vue` | Manter item "Funcionários" com `to: { name: "person" }` (já existente) – apenas confirmar rota. |
| `web/src/shared/stores/auth.ts` | Já tem `hydrate`/roles; pode não precisar de alteração. |
| `api/routes/api.php` | Já tem `Route::apiResource('users', ...)` – não precisa alterar. |
| `api/app/Policies/UserPolicy.php` | Autorização existente; pode estender se necessário, mas papel `admin` já suficiente. |
| `api/app/Http/Requests/StoreUserRequest.php` | Já valida `name`, `email`, `password`, `role`; pode adicionar `displayName`? fique por enquanto. |
| `api/app/Http/Resources/UserResource.php` | Já formata resposta; pode adicionar `display_name` se vier campo novo. |
| `web/src/shared/components/AppTopbar.vue` | Adicionar breadcrumbs `funcionarios-list`, `funcionarios-new`, `funcionarios-edit`. |

### Arquivos novos (provavelmente criar)

| Caminho | Propósito |
|---------|-----------|
| `web/src/modules/funcionarios/index.ts` | Barrel do módulo (reexporta store, api, types). |
| `web/src/modules/funcionarios/api.ts` | Clientes HTTP: `listEmployees`, `createEmployee`, `getEmployee`, `updateEmployee`. |
| `web/src/modules/funcionarios/store.ts` | Pinia store (`useEmployeeStore`). |
| `web/src/modules/funcionarios/views/EmployeeListView.vue` | Página de listagem de funcionários. |
| `web/src/modules/funcionarios/views/EmployeeFormView.vue` | Página de formulário de cadastro/edição (single‑page). |
| `web/src/modules/funcionarios/components/EmployeeCard.vue` (opcional) | Item de linha na lista (pode reutilizar `ResidentCard`). |

## 13. Riscos e dúvidas

1. **Rota `person` na sidebar** – já existe apontando para `name: "person"`; precisamos confirmar se vamos reutilizar essa rota para `funcionarios-list` ou criar rota nova; risco de conflito com eventuais rotas futuras.
2. **Campo `password` no create** – o formulário precisará solicitar senha apenas no create; na edit o campo deve ser opcional/oculto. Necessita de cuidados no `EmployeeFormView`.
3. **`facility_id` hidden** – garantir que nunca venha do cliente; o `UserService` injeta automaticamente; risco de alguém tentar burlar enviando outro `facility_id` nos testes (já testado nos testes `UserTest` que ignora).
4. **Role selection** – o formulário deve permitir selecionar `nurse` ou `caregiver` (e `admin` apenas para super‑admin). Precisa garantir que o `roleLabel` exiba corretamente (`Enfermeiro`, `Cuidador`).
5. **Responsividade** – o formulário deve funcionar em desktop/tablet/mobile; Tailwind já usa breakpoints `sm:`/`md:`/`lg:`; precisamos testar em larguras menores se os grids de cards se ajustam.
6. **Integração com Auth** – o usuário já deve estar logado; caso o fluxo exija cadastro inicial (sem login), precisaríamos de tela de login prévia, mas padrão do projeto é auth antes de qualquer funcionalidade.
7. **Testes de política** – os testes do `UserTest` já cobrem criação, listagem por facility, proibição de non-admin. Novos testes para funcionários devem seguir mesmos padrões (cross‑facility, role checks).

## 14. Recomendação final

**Abordagem recomendada**: implementar um **cadastro de funcionário em página única** (`EmployeeFormView.vue`), reutilizando o modelo `User` já existente, o backend já consolidado (`UserController` + `UserService` + policies) e os componentes de UI reutilizáveis do projeto (`AppModal`, `field`, `btn`, `useToast`). A página terá campos essenciais somente (`name`, `email`, `password` no create, `role`, `fullName`, `phone`, `birthDate`), organizados em cards/grid inspirados visualmente nos templates do Google Stitch, mas sem copiar o fluxo de 4 steps nem os campos específicos de enfermagem.

Isso garante:
- **Simplicidade** – um único formulário, sem etapas desnecessárias.
- **Reutilização** – aproveita 100 % do backend, policies, validações e recursos já testados.
- **Consistência** – segue o padrão de rotas, breadcrumbs, sidebar e topbar já estabelecidos.
- **Expansão futura** – estrutura preparada para adicionar `cpf`, `photo`, `COREN`, `category`, `shift`, `competências` em fases posteriores sem quebrar o cadastro base.

A nova rota `/funcionarios` integrada ao sidebar existente sob o item "Funcionários" e ao topbar com breadcrumbs fornecerá a navegação esperada, e o perfil `role` determinará automaticamente o que o usuário poderá acessar (admin vê todos, nurse/caregiver vê apenas os da sua facility).

---

**Próximo passo**: validar este plano com o time (ou solicitante) antes de iniciar a Fase 1. Não serão realizadas alterações de código nem migrations até haver consenso.