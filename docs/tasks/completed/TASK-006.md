# TASK-006

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de
gestão para casas de repouso (ILPIs). Stack:

- **Backend/API**: PHP 8.3 + Laravel 11, em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router, em `web/`
- **Banco de dados**: MySQL/MariaDB
- **Autenticação**: Laravel Sanctum
- **Autorização**: Spatie Laravel-Permission (papéis: `admin`, `enfermeiro`,
  `cuidador`, `familiar`)
- **Testes**: Pest (backend), Vitest (frontend)
- **Padrão de código**: PSR-12 no backend; Composition API + `<script setup>`
  no frontend

Pressupostos já resolvidos em tarefas anteriores (não refaça, não questione):
- Backend Laravel scaffolded e rodando (TASK-001).
- Frontend Vue 3 + Vite + Router + Pinia scaffolded, com `src/shared/http.ts`
  já existindo como client HTTP (TASK-002).
- Sanctum já instalado: `POST /api/login`, `POST /api/logout`, `GET /api/me`
  já funcionam no backend (TASK-003).
- Spatie Laravel-Permission instalado, com os 4 papéis já seedados (TASK-004).

Você vai trabalhar **apenas dentro do escopo da tarefa abaixo**. Não toque em
módulos de negócio (residentes, medicamentos, escalas, instituições/usuários)
— eles são escopo de outras tarefas.

## Tarefa: TASK-006 — Middleware/Policy base + tela de login no Vue

### Objetivo

Esta tarefa fecha o ciclo de autenticação ponta a ponta: define a convenção
de autorização que **todas** as tarefas futuras vão seguir no backend, e
entrega a primeira tela real de uso do sistema no frontend — o login,
incluindo o fluxo de sessão (rota protegida, redirecionamento, logout).

Depois desta tarefa, qualquer módulo novo (residentes, medicamentos etc.)
deve seguir exatamente o padrão de policy e o padrão de rota protegida
estabelecidos aqui — não invente um padrão novo em tarefas futuras.

### Escopo do backend (`api/`)

1. **Policy base / convenção de autorização**
   - Criar `app/Policies/BasePolicy.php` (classe abstrata, não é uma Policy
     de um model específico) com um método protegido `hasRole(User $user,
     string|array $roles): bool` que as Policies concretas futuras vão usar
     — encapsula a checagem via Spatie (`$user->hasAnyRole(...)`) para não
     espalhar essa lógica por todo o código.
   - Registrar em `AuthServiceProvider` a convenção de nomenclatura padrão de
     Policy (Laravel já faz isso automaticamente por convenção de nome, mas
     documente explicitamente no PR como as Policies futuras devem ser
     nomeadas e registradas).
   - Criar um exemplo mínimo de uso: `Gate::before` para que usuários com
     papel `admin` tenham bypass automático em qualquer Policy (superusuário
     dentro da própria facility) — **cuidado**: isso não deve dar bypass
     entre facilities diferentes, apenas dentro da mesma instituição. Se
     `facility_id` ainda não estiver disponível no momento desta tarefa,
     implemente o `Gate::before` mas deixe um `// TODO` claro apontando para
     a tarefa de isolamento por facility, e cubra isso com um teste que hoje
     passa mas fica marcado como "revisar quando facility existir".
2. **Middleware de resposta padronizada de erro de autorização**
   - Garantir que uma falha de Policy (403) e uma falha de autenticação (401)
     retornem um JSON consistente: `{"message": "..."}`, sem stack trace, nem
     em ambiente local. Ajustar `bootstrap/app.php` (ou `Handler.php`,
     conforme a versão do Laravel) para isso.
3. **Rate limiting no login**
   - Aplicar throttle (`throttle:6,1` ou equivalente) na rota `POST
     /api/login` para mitigar força bruta — se isso já não tiver sido feito
     na TASK-003, adicione aqui.
4. **Testes Pest**
   - Teste de que uma rota fake protegida por uma Policy (pode criar uma
     Policy e uma rota de exemplo só para o teste, dentro do próprio arquivo
     de teste ou em `tests/Feature`) retorna 403 formatado corretamente para
     usuário sem permissão.
   - Teste de que `Gate::before` dá bypass para `admin`.
   - Teste de rate limit no login (6 tentativas falhas seguidas devem
     bloquear a 7ª com 429).

### Escopo do frontend (`web/`)

1. **Módulo de autenticação** (`src/modules/auth/`):
   - `api.ts`: `login(email, password)`, `logout()`, `fetchMe()` — chamando
     os endpoints já existentes via `shared/http.ts`.
   - `store.ts` (Pinia, `useAuthStore`): estado `user`, `isAuthenticated`,
     `roles`; actions `login`, `logout`, `fetchMe`; deve persistir a sessão
     de forma que um refresh de página não derrube o usuário (chamar
     `fetchMe` na inicialização do app se houver indício de sessão ativa —
     Sanctum via cookie, então não guarde token manualmente em
     localStorage).
   - `views/LoginView.vue`: formulário com e-mail/senha, exibição de erro
     (credenciais inválidas, rate limit excedido), estado de loading no botão
     durante a submissão.
2. **Composable `usePermission`**:
   - `src/shared/composables/usePermission.ts` — função `hasRole(role: string
     | string[]): boolean` lendo do `useAuthStore`. Esse composable é a
     convenção que telas futuras (residentes, medicamentos etc.) vão usar
     para esconder botões/rotas — implemente de forma simples e genérica,
     não específica de nenhum módulo de negócio.
3. **Guarda de rota (route guard)**:
   - `router.beforeEach`: rotas marcadas com `meta: { requiresAuth: true }`
     redirecionam para `/login` se não autenticado; rota `/login` redireciona
     para `/` se já autenticado; suportar também `meta: { roles: [...] }`
     para bloquear rota por papel (redireciona para uma tela de "acesso
     negado" simples, não para o login).
4. **Layout autenticado básico**:
   - Um `AppLayout.vue` mínimo com um header mostrando o nome do usuário
     logado e botão de logout, usado como layout das rotas protegidas
     (mesmo que hoje só exista a rota `/` de placeholder das tarefas
     anteriores).
5. **Testes Vitest**:
   - `LoginView`: submissão com credenciais válidas chama a action correta
     da store; exibição de mensagem de erro em credenciais inválidas.
   - `usePermission`: retorna `true`/`false` corretamente dado um estado
     mockado da store.
   - Route guard: navegação para rota protegida sem sessão redireciona para
     `/login` (teste com router em modo memory/mock).

### Critérios de aceite (checklist final antes de abrir o PR)

- [x] `php artisan test` — todos os testes passam, incluindo 403 padronizado,
      bypass de `admin` via `Gate::before`, e rate limit no login
- [x] `npm run test` (frontend) passa
- [x] `npm run lint` e `npm run build` passam sem erro
- [x] Fluxo manual: acessar rota protegida deslogado → redireciona para
      `/login` → login com credenciais válidas → redireciona de volta →
      refresh da página mantém sessão → logout limpa a sessão e redireciona
- [x] Erro de autenticação/autorização nunca vaza stack trace no JSON de
      resposta, em nenhum ambiente
- [x] `usePermission` e o padrão de Policy/`BasePolicy` estão documentados
      (comentário curto ou seção no PR) para que tarefas futuras os reusem
      sem reinventar

### O que NÃO fazer nesta tarefa

- Não crie os módulos de residentes, medicamentos, escalas, instituições ou
  usuários (Policies concretas desses módulos são escopo de outras tarefas —
  aqui você só entrega a base/convenção)
- Não implemente recuperação de senha, "lembrar-me", ou login social
- Não implemente o isolamento completo por `facility_id` se essa coluna ainda
  não existir no momento em que esta tarefa for executada — apenas deixe o
  `TODO` claro e testado como descrito acima
- Não adicione bibliotecas de UI/CSS novas além do que já estiver definido no
  scaffold do frontend, sem justificar no PR

### Entrega

Abra o trabalho como um único PR com o título `TASK-006: Base authorization
+ Vue login flow`, descrevendo no corpo do PR a convenção de Policy criada
(para servir de referência às próximas tarefas) e qualquer decisão de design
tomada onde a especificação deixou espaço de interpretação.
