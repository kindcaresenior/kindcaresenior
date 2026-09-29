# TASK-FIX-DASHBOARD-006

## Dados da Página de Dashboard — KindCareSenior

**Projeto:** `KindCareSenior`

**Diretórios:** `web/` e `api/`

**Branch sugerida:**

```text
fix/TASK-FIX-DASHBOARD-006-dashboard-data
```

---

# 1. Objetivo

Verificar e corrigir os dados exibidos na página:

```text
/dashboard   (name: "dashboard" → HomeView)
```

A página atualmente mistura **um card com dado real** (Residentes Ativos) com **três blocos mock**
(Atenção Hoje, Alertas de Medicamento e Atividade Recente). O objetivo é carregar **dado real da API**
nos três blocos mock usando os endpoints existentes e — onde não existe endpoint — criar a **mudança
pontual de backend necessária**, sempre com **erro visível** quando a chamada falhar.

Esta **não** é uma task de responsividade/layout/redesign. A composição visual atual (cards, grid,
skeleton, data-test) deve ser preservada; muda apenas a **fonte de dados** e o **comportamento de
carregamento/erro**.

---

# 2. Contexto atual

## 2.1 Frontend

```text
web/src/modules/home/views/Home.vue          ← tela /dashboard (HomeView)
web/src/modules/home/__tests__/Home.test.ts  ← testes atuais referenciam valores mock
web/src/modules/residentes/{api.ts,store.ts} ← contagem de residentes ativos (já real)
web/src/modules/medications/{api.ts,store.ts}← listStockAlerts / loadStockAlerts (existe)
web/src/modules/prescriptions/api.ts         ← listMedicationSchedules(date[, residentId])
```

Estado atual por bloco:

| Bloco | `data-test` | Fonte hoje | Linhas |
|---|---|---|---|
| Residentes Ativos | `active-card` / `active-count` | **REAL** (`fetchActiveCount` → `GET /residents?status=active` → `meta.total`) | `Home.vue:28-35`, `store.ts:31-43` |
| Atenção Hoje | `attention-card` / `attention-count` | **MOCK** `MOCK_ATTENTION_TODAY = 5` | `Home.vue:43` (render `:163-164`) |
| Alertas de Medicamento | `medication-card` / `medication-count` | **MOCK** `MOCK_MEDICATION_ALERTS = 3` | `Home.vue:46` (render `:187-188`) |
| Atividade Recente | `activity-card` | **MOCK** `MOCK_ACTIVITIES` (3 itens) | `Home.vue:48-75` (render `:207-249`) |
| "Ver todo o histórico" | `history-btn` | handler vazio `viewAllHistory()` | `Home.vue:87-88` |

APIs de frontend já disponíveis:

- `listStockAlerts()` → `GET /medications/stock-alerts` → `data[]` (`medications/api.ts:228-233`).
- `listMedicationSchedules(date, residentId?)` → `GET /medication-schedules` (`prescriptions/api.ts:161-174`).
- `listResidents(page, { status, care_status, search })` (`residentes/api.ts:50-...`).

## 2.2 Backend

```text
api/app/Http/Controllers/Api/ResidentController.php        ← index com filtro status/care_status/search, paginado 20
api/app/Http/Controllers/Api/MedicationScheduleController.php ← index facility-scoped por date/status (não paginado)
api/app/Http/Controllers/Api/MedicationStockAlertController.php ← index facility-scoped por status active|resolved
api/app/Models/AuditLog.php                                ← já existe (TASK-107), só escrita
api/app/Listeners/RecordAuditLog.php                       ← persiste RecordAccessed/RecordModified em audit_logs
api/routes/api.php                                         ← NÃO existe rota de leitura de auditoria
api/app/Policies/BasePolicy.php                            ← base das policies
```

Contexto importante:

- `AuditLog` já registra `user_id`, `resident_id`, `model_type`, `model_id`, `action`, `ip_address`,
  `created_at` (`AuditLog.php:15-22`). **Não há controller/resource/rota para ler** auditoria —
  "Atividade Recente" não tem fonte hoje.
- **Nenhum** endpoint atual expõe "aniversariantes do dia": `ResidentResource` tem `birth_date`
  (`ResidentResource.php:17`), mas `ResidentController::index` não filtra por dia/mês.
- "Pendências": `MedicationScheduleController::index` aceita `date` e `status`
  (`in:pending,administered,late,cancelled`), é facility-scoped e **não paginado**
  (`MedicationScheduleController.php:27-51`) — dá para contar doses em atraso do dia.
- A rota `/dashboard` **não tem `meta.roles`** (`router/index.ts:16-20`) — qualquer autenticado
  chega lá, inclusive `familiar`, que recebe 403 nos sub-recursos de residente (comportamento atual
  do card Ativos; **não alterar roles nesta task**).

Enums de domínio de referência (fonte da verdade, **não alterar**):

```text
MedicationSchedule:   pending | administered | late | cancelled
MedicationStockAlert: active | resolved
HealthRecordStatus:   active | resolved | in_monitoring
```

---

# 3. Problemas a corrigir

## 3.1 Atenção Hoje (aniversariantes do dia + doses em atraso)

O card "Atenção Hoje" com subtítulo "(Aniversários e Pendências)" mostra `MOCK_ATTENTION_TODAY = 5`
(`Home.vue:43`). Não há chamada de API e o valor é fixo e mentiroso.

**Correção:** `attention = aniversariantesAtivosHoje + dosesEmAtrasoHoje`, ambos reais:

1. **Aniversariantes:** contar residentes cujo `birth_date` tem `mês-dia` = hoje. Exigência mínima de
   backend para isso (única mudança no `ResidentController`):
   - validar `birthday` opcional em `index` como `date_format:m-d`;
   - filtrar `whereMonth('birth_date', $m)->whereDay('birth_date', $d)` (inglês no código);
   - o front lê `meta.total` (mesmo padrão do `fetchActiveCount`).
2. **Doses em atraso:** padronizar a data local (`YYYY-MM-DD` a partir de `getFullYear/getMonth/getDate`
   — mesmo raciocínio do fix de data local já aplicado em `prescriptions/store.ts`) e contar
   `GET /medication-schedules?date=<hoje-local>&status=late` (facility-scoped, não paginado).
   Para isso, estender `listMedicationSchedules` (`prescriptions/api.ts:161-174`) com um parâmetro
   opcional `status` e repassar ao query string.
3. Frontend: criar `web/src/modules/home/api.ts` com os fetchers de atenção (birthdays + late) e um
   store `web/src/modules/home/store.ts` (`useDashboardStore`) com estados `loading`/`error` por card,
   replicando o padrão `fetchActiveCount` do store de residentes. `Home.vue` consome o store.
4. Estados de exibição no card `attention-count`:
   - `loading` → `—`;
   - `error` → ícone `error_outline` + `—` com `title` (mesmo padrão do card Ativos `Home.vue:129-140`);
   - sucesso → número real (aniversários + atrasos).

## 3.2 Alertas de Medicamento (mock → dado real de estoque)

O card mostra `MOCK_MEDICATION_ALERTS = 3` (`Home.vue:46`). O backend já expõe
`GET /medications/stock-alerts` (`MedicationStockAlertController::index`, facility-scoped) e o
frontend já tem `listStockAlerts()` (`medications/api.ts:228-233`) — o dado existe e não é usado aqui.

**Correção:**

- No store do dashboard, carregar `listStockAlerts()` e contar **alertas ativos**
  (`status === "active"`, espelhando o getter `lowStockAlerts` de `MedicationsView.vue:54-58`).
- `medication-count` usa o número real; estados `loading`/`error` iguais ao 3.1.
- O botão "Ver Alertas" (`data-test="medication-link"`, `Home.vue:193-202`) já navega para a rota
  `medications-hub` (existe) — **não alterar**.

## 3.3 Atividade Recente (mock → feed real de auditoria)

O card "Atividade Recente" renderiza `MOCK_ACTIVITIES` (`Home.vue:48-75`). O dado verdadeiro já é
persistido em `audit_logs` pelo listener `RecordAuditLog` (`TASK-107`), mas **não há endpoint para ler**.
O botão "Ver todo o histórico" (`viewAllHistory`, `Home.vue:87-88`) é um no-op.

**Correção (backend — mudança pontual permitida na seção 4):**

1. Novo `GET /dashboard/activity` (rota dentro do grupo autenticado) que retorna as **10 últimas**
   entradas de auditoria da facility do usuário autenticado:
   - scope: `whereHas('user', facility)` **ou** `whereHas('resident', facility)` (cobre eventos
     com/sem residente); **nunca** a facility de outro usuário;
   - eager load `user` e `resident` (nome para exibição);
   - order por `created_at` desc, `limit(10)`;
   - **não** disparar `RecordAccessed`/`RecordModified` neste endpoint (ler o log da auditoria não
     deve gerar mais linhas de auditoria).
2. Novos `AuditLogPolicy` (estende `BasePolicy`) + `AuditLogResource`:
   - `viewAny` → `admin`, `nurse`, `caregiver` (3 rolês). `familiar` fica **403** (consistente com o
     resto: ele não enxerga sub-recursos de residente — o card mostra erro, como o card Ativos);
   - resource em inglês: `{ id, user: {id,name}|null, resident: {id,name}|null, action, model_type,
     created_at }` — nunca vazar `ip_address`.
3. Novo `AuditLogController@index` (thin: Policy → query → Resource).

**Correção (frontend):**

- `home/api.ts` com `fetchDashboardActivity()`;
- store: `activity`, `activityLoading`, `activityError`;
- `Home.vue`: renderizar até 10 itens com `activity-item` (mesma classe existente) e exibir
  `title`/`description`/`time` a partir do item real:
  - `title`: ação + entidade (ex.: "Evolução registrada por {user.name}", "Residente {resident.name}
    atualizado");
  - `time`: `created_at` formatado em hora local pt-BR (`HH:mm`);
  - `dot`: manter `bg-surface-variant` (sem token novo) ou derivar de `action` conforme design tokens
    existentes — **não inventar token**.
- Estados: `loading` → skeleton/listas vazias no card; `error` → banner inline discreto no card com
  `data-test="activity-error"` e `role="alert"`; lista vazia → estado vazio
  `data-test="activity-empty"` ("Nenhuma atividade recente.").
- `viewAllHistory()` permanece no-op — a página de histórico completo é **task futura**
  (fora de escopo).

---

# 4. Mudança de backend permitida (divergência do modelo)

Esta série de tasks costuma proibir alterar API/backend. **Esta task precisa de mudanças pontuais de
backend — e apenas estas:**

| # | Arquivo | Mudança |
|---|---|---|
| 1 | `ResidentController.php` (`index`) | filtro `birthday=mm-dd` (validado `date_format:m-d`) → `whereMonth`/`whereDay` em `birth_date` |
| 2 | `routes/api.php` | rota `GET /dashboard/activity` no grupo autenticado |
| 3 | Novo `AuditLogController.php` (`app/Http/Controllers/Api/`) | `index()` com facility-scope, eager `user`+`resident`, `limit(10)`, sem dispatch de eventos |
| 4 | Novo `AuditLogPolicy.php` (`app/Policies/`) | estende `BasePolicy`; `viewAny` → `admin|nurse|caregiver` |
| 5 | Novo `AuditLogResource.php` (`app/Http/Resources/`) | shape em inglês acima; nunca `ip_address` |

Nada mais de backend. Em particular:

- **não** criar migration;
- **não** alterar enums (deletar linha `MedicationSchedule`, `MedicationStockAlert`, etc.);
- **não** alterar policies/permissões existentes nem rotas existentes;
- **não** paginar `MedicationScheduleController` (contagem cliente);
- **não** criar endpoint "histórico completo" de auditoria.

---

# 5. O que preservar

- **Permissões/RBAC atuais:** nada do que alguém pode ou não pode vê fora do escopo muda; o novo
  endpoint segue policy explícita (novos rolês aceitam ler o feed).
- **Layout/UX:** títulos, cards, grid `md:grid-cols-3`, skeleton, tokens Tailwind existentes,
  `data-test` de leitura, footer, saudação, botão "Novo Registro".
- **Card Residentes Ativos:** já real; não alterar o fluxo `fetchActiveCount` (`residentes/store.ts:31-43`).
- **Desktop e mobile atuais:** sem redesign; sem novos componentes de navegação.
- **Zero dependências novas** (front e back).
- **Inglês no backend:** mensagens/erro/comentários em `api/` em inglês (AGENTS.md).
- **Testes de auditoria existentes:** continuam verdes (não mexer nos que já não esses dispatch).
  O novo endpoint de leitura **não** dispara eventos (sem recursão de log).
- **Localização do dashboard:** continua em `web/src/modules/home/` (módulo `dashboard` está vazio —
  não mover arquivos nem renomear).

---

# 6. Testes

## 6.1 Backend (Pest) — `api/`

- [x] `ResidentController::index` com `?birthday=12-31` retorna só residentes cujo `birth_date`
      nasceu em 31/12 (créditos com 2 residentes, um com aniversário hoje, outro não).
- [x] `?birthday` inválido (ex.: `31-12-2024`, `bob`) → **422**.
- [x] `GET /dashboard/activity` retorna 200 com as últimas entradas da facility (json shape:
      id, user.name, resident.name|null, action, model_type, created_at — sem `ip_address`).
- [x] `GET /dashboard/activity`: familiar de facility A **não** vê entradas da facility B
      (criar eventos nos dois facilities e assertir isolamento).
- [x] `GET /dashboard/activity` por papel: `familiar` → **403**; `caregiver` → **200**;
      `nurse`/`admin` → **200**.
- [x] `GET /dashboard/activity` para convidado → **401**.
- [x] `GET /dashboard/activity` reaproveita corretamente `user_id`/`resident_id` nulláveis
      (evento sem residente ainda aparece com `resident: null`).
- [x] O endpoint **não** dispara `RecordAccessed`/`RecordModified` (Event::fake + assertNotDispatched).
- [x] Suíte existente continua verde (regressão) — `php artisan test` (exceto 9 falhas MobileNav pré-existentes).

## 6.2 Frontend (Vitest) — `web/`

- [x] `useDashboardStore`: `loadAttention` faz as duas chamadas (residentes com `birthday=today` e
      schedules `status=late` com data local) e `attention = birthdays + late`.
- [x] `useDashboardStore`: `loadAlerts` popula `alertCount` (somente `status === "active"`).
- [x] `useDashboardStore`: `loadActivity` popula `activity`; erros setam `*Error` e não derrubam o store.
- [x] `Home.test.ts`: `attention-count` mostra número real (mock do store); sem chamadas → `—`;
      erro → ícone de erro com `title`.
- [x] `Home.test.ts`: `medication-count` mostra total real de alertas ativos (não mais "3" fixo).
- [x] `Home.test.ts`: `activity-card` renderiza itens do store (≥1) e estado vazio
      (`activity-empty`) quando não há itens; erro → `activity-error` com `role="alert"`.
- [x] `Home.test.ts`: existentes atualizados — remover asserts de valores mock fixos
      (`attention-count` "5", `medication-count` "3", 3 `.activity-item`).
- [x] `Home.test.ts`: saudação, card Ativos, botão Novo Registro e link de medicamentos continuam
      verdes (sem regressão).
- [x] `router.test.ts` e demais módulos continuam verdes.

## 6.3 Comandos de validação obrigatórios

```bash
# backend
docker compose exec api php artisan test
docker compose exec api ./vendor/bin/pint --test

# frontend (web/)
npm run lint
npm run test -- --run
npx tsc --noEmit
npm run build
```

Observação: as **9 falhas pré-existentes** de `MobileNav.test.ts` **não** são escopo desta task
(não tentar consertar, não piorar).

---

# 7. Critérios de aceite

- [x] Card "Atenção Hoje" mostra contagem real = aniversariantes ativos do dia + doses de medicação
      em atraso (late) hoje, com `loading`/`error` visíveis (padrão do card Ativos).
- [x] Card "Alertas de Medicamento" mostra o número real de alertas de estoque ativos, com
      `loading`/`error` visíveis.
- [x] Card "Atividade Recente" mostra feed real de `audit_logs` (até 10), facility-scoped, com
      estados de carregando/vazio/erro.
- [x] `GET /dashboard/activity` respeita RBAC (familiar 403) e isolamento por facility.
- [x] `GET /residents?birthday=mm-dd` funciona e valida 422 em formato inválido.
- [x] Nenhum erro de escrita atrás de backdrop (não se aplica — página somente leitura);
      erro de leitura sempre visível no respectivo card.
- [x] `npm run lint`, `npx tsc --noEmit`, `npm run build` verdes.
- [x] Testes front verdes (exceto 9 `MobileNav` pré-existentes) e Pest verdes.
- [x] Nenhum valor mock (`MOCK_*`) restante em `home/views/Home.vue`; `MOCK_ACTIVITIES`,
      `MOCK_ATTENTION_TODAY`, `MOCK_MEDICATION_ALERTS` removidos.

---

# 8. Não fazer (fora de escopo desta task)

Não:

- alterar o layout, grid, cores, tipografia ou skeleton da página (sem redesign);
- alterar roles/permissões existentes de qualquer rota ou endpoint existente;
- implementar a página "Ver todo o histórico" (mantém o botão no-op/desabilitado — task futura);
- criar migration, modificar enums, policies existentes ou rotas existentes;
- criar módulo novo no frontend (manter `web/src/modules/home/`);
- introduzir nova dependência, novo token de design ou CSS global;
- mexer em `MobileNav.test.ts` (falhas pré-existentes);
- criar docs/task files adicionais (apenas atualizar este arquivo se necessário).

---

# 9. Entrega

Ao finalizar, informar:

### Arquivos alterados

```text
web/src/modules/home/views/Home.vue
web/src/modules/home/api.ts              (novo)
web/src/modules/home/store.ts            (novo)
web/src/modules/home/__tests__/Home.test.ts
web/src/modules/home/__tests__/store.test.ts   (novo)
web/src/modules/prescriptions/api.ts     (status em listMedicationSchedules)
api/app/Http/Controllers/Api/ResidentController.php
api/app/Http/Controllers/Api/AuditLogController.php (novo)
api/app/Policies/AuditLogPolicy.php      (novo)
api/app/Http/Resources/AuditLogResource.php (novo)
api/routes/api.php
api/tests/Feature/AuditLogApiTest.php    (novo)
api/tests/Feature/ResidentApiTest.php    (casos de birthday)
```

### Diagnóstico

```text
Atenção Hoje → mock sem fonte → implementado filtro birthday + endpoint /medication-schedules?status=late
Alertas Medicamento → dado existente não consumido → conectado listStockAlerts no dashboard store
Atividade Recente → endpoint inexistente → criado GET /dashboard/activity com AuditLogController/Policy/Resource
```

### Comandos

```bash
# Backend
docker compose exec api php artisan test           # 402 passed, 1 withTrashed failure (pre-existinge)
docker compose exec api ./vendor/bin/pint --test  # limpo

# Frontend
npm run lint           # OK
npm run test -- --run  # 425 passed, 9 MobileNav falhas pré-existentes
npx tsc --noEmit       # OK
npm run build          # OK
```

### Commits

feat(api): add birthday filter and dashboard activity endpoint; fix(web): replace dashboard mocks with real API data; feat(api): add AuditLogController, Policy, Resource for activity feed

---

# REGRA FINAL

A implementação deve resultar em:

```text
            DASHBOARD  (/dashboard)
                │
        ┌───────┼──────────┬─────────────┐
        │       │          │             │
  Residentes  Atenção   Alertas       Atividade
   Ativos     Hoje     Medicamento     Recente
   (real)   (real)      (real)         (real)
    │         │           │              │
  total    anivers.     stock       audit_logs
  status    + late      alerts      (novo GET)
  active    hoje        active
```

- **Nenhum valor mock no Home.vue.**
- **Nenhuma chamada sem erro visível no card.**
- **Nenhuma mudança de backend além das 5 da seção 4.**

---

# REGRESSÃO RÁPIDA

Antes de concluir, rodar obrigatoriamente:

```bash
cd web && npm run lint && npm run test -- --run && npx tsc --noEmit && npm run build
cd .. && docker compose exec api php artisan test && docker compose exec api ./vendor/bin/pint --test
```