# TASK-409 — Tela Geral de Medicamentos (Módulo da Sidebar `/medicamentos`)

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
- **Design Tokens**: Material Design 3 definidos em `web/tailwind.config.js` e `web/src/style.css` (Cores: `primary`, `primary-container`, `surface-container-lowest`, `outline-variant`, etc.; Tipografia: *Nunito Sans*; Ícones: *Material Symbols Outlined*)
- **Testes**: Vitest em `web/` (`npm run test`)
- **Padrão de código**: Composition API com `<script setup lang="ts">`

---

## Estado Atual da Sidebar

No componente `web/src/components/AppSidebar.vue`, o item de navegação para Medicamentos está desativado com `to: null`:

```ts
const nav: NavItem[] = [
  { label: "Dashboard", icon: "dashboard", to: { name: "dashboard" } },
  { label: "Residentes", icon: "groups", to: { name: "resident-list" } },
  // TODO: rota 'medications' será criada pela tarefa de medicamentos.
  { label: "Medicamentos", icon: "medication", to: null },
  ...
];
```

Esta tarefa tem como objetivo implementar a página geral de Medicamentos acessível por este menu lateral.

---

## APIs de Backend Disponíveis (NÃO altere o backend)

Todas as rotas já existem e estão autenticadas via Sanctum:

1. **Agendamento de Doses do Dia (`MedicationSchedule`)**:
   - `GET /api/medication-schedules` → Lista agendamentos com relacionamentos `resident`, `medication` e `prescription`. Suporta parâmetros:
     - `date=YYYY-MM-DD` (padrão: hoje)
     - `status=pending,administered,late,cancelled`
     - `resident_id={id}`
   - `PATCH /api/medication-schedules/{scheduleId}` → Atualiza o agendamento (ex.: marcar como `administered`, `cancelled`).
2. **Catálogo & Estoque de Medicamentos (`Medication`)**:
   - `GET /api/medications` → Lista medicamentos da instituição (com campos de dosagem, forma farmacêutica, quantidade em estoque, estoque mínimo).
   - `POST /api/medications` → Cadastra novo medicamento no catálogo (`admin`, `nurse`).
   - `PUT /api/medications/{id}` → Atualiza dados do medicamento e estoque (`admin`, `nurse`).
   - `GET /api/medications/stock-alerts` → Retorna medicamentos que estão abaixo do estoque mínimo.
3. **Prescrições (`Prescription`)**:
   - `GET /api/residents/{residentId}/prescriptions` → Lista prescrições do residente.
   - `POST /api/residents/{residentId}/prescriptions/{prescriptionId}/administer-prn` → Registra dose SOS.

---

## Objetivo da Tarefa

Construir a tela principal de **Gestão Geral de Medicamentos** (`/medicamentos`), que centraliza a rotina diária de enfermagem e cuidadores:
1. **Agenda Diária de Administração**: Painel operacional do dia onde cuidadores e enfermeiros visualizam todas as doses agendadas dos residentes (agrupadas por horário ou turno) e confirmam a administração com 1 clique.
2. **Cards de Resumo / Métricas Rápidas**: Indicadores do dia (Total de doses, Administradas, Pendentes/Atrasadas, Alertas de estoque).
3. **Catálogo & Controle de Estoque**: Consulta de medicamentos da instituição com sinalização visual de estoque crítico.
4. **Vínculo com a Sidebar**: Conectar o menu "Medicamentos" em `AppSidebar.vue` à rota `/medicamentos`.

---

## Escopo da Tarefa

### 1. Novo Módulo Frontend: `web/src/modules/medications/`

Estrutura recomendada:
```
web/src/modules/medications/
├── __tests__/
│   ├── useMedicationsStore.test.ts
│   └── MedicationsView.test.ts
├── api.ts
├── store.ts
└── views/
    ├── MedicationsView.vue
    └── components/
        ├── MedicationScheduleCard.vue
        ├── MedicationStatsCards.vue
        └── MedicationStockTable.vue
```

#### A. `api.ts`
- Funções tipadas usando `@/shared/http`:
  - `listSchedules(params?: { date?: string; status?: string; resident_id?: number })`
  - `confirmSchedule(scheduleId: number)`
  - `listMedications(page?: number, search?: string)`
  - `listStockAlerts()`
  - `createMedication(payload: MedicationPayload)` (opcional / admin/nurse)

#### B. `store.ts`
- Pinia Store `useMedicationsModuleStore`:
  - Estado: `schedules`, `medications`, `stockAlerts`, `selectedDate`, `filterStatus`, `searchQuery`, `loading`, `error`.
  - Actions:
    - `loadDaySchedules(date?: string)`
    - `confirmSchedule(id: number)`
    - `loadStockAndCatalog()`
    - `loadStockAlerts()`

---

### 2. View Principal: `MedicationsView.vue`

Local: `web/src/modules/medications/views/MedicationsView.vue`

#### A. Topo & Filtros de Data
- Título: **"Gestão de Medicamentos"** (`headline-md font-bold text-on-surface`).
- Subtítulo: *"Acompanhamento de administração diária e controle de estoque da instituição."*
- Seletor de Data (`input[type="date"]` estilizado) com botões rápidos *"Hoje"*, *"Anterior"* e *"Próximo"*.
- Busca rápida por nome do residente ou medicamento.

#### B. Métricas Rápidas (Cards no Topo)
Quatro cards no estilo Google Stitch (`bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/30 shadow-sm`):
1. **Total de Doses**: Quantidade total agendada para a data.
2. **Doses Administradas**: Ícone `check_circle`, contador e porcentagem concluída.
3. **Doses Pendentes / Atrasadas**: Ícone `schedule` ou `warning`, cor de alerta (`secondary` ou `tertiary`).
4. **Alertas de Estoque**: Quantidade de medicamentos com estoque baixo (com badge de aviso).

#### C. Abas de Navegação
Abas no padrão do sistema:
1. **"Agenda do Dia"** (aba padrão ativa):
   - Linha do tempo ou agrupamento por horário/turno (Manhã: 06:00 - 12:00, Tarde: 12:00 - 18:00, Noite: 18:00 - 06:00).
   - Cada item de dose exibe:
     - Horário agendado (ex.: `08:00`)
     - Residente (nome, quarto e link para `/residentes/:id`)
     - Medicamento (nome, dosagem, via)
     - Status: badge temático (`Pendente`, `Administrado`, `Atrasado`)
     - Botão de ação: **"Confirmar"** (`data-test="btn-confirm-schedule"`), visível para `admin`, `nurse` e `caregiver`.
   - Empty State quando não houver agendamentos para a data selecionada.
2. **"Estoque & Catálogo"**:
   - Tabela com colunas: *Medicamento*, *Forma Farmacêutica*, *Qtd. em Estoque*, *Estoque Mínimo*, *Status*.
   - Destaque em vermelho/alerta para medicamentos onde `quantity <= min_stock`.
   - Botão *"Cadastrar Medicamento"* visível apenas para `admin` e `nurse`.

---

### 3. Integração de Rota e Menu

1. **`web/src/router/index.ts`**:
   - Adicionar rota:
     ```ts
     {
       path: "/medicamentos",
       name: "medications",
       component: () => import("@/modules/medications/views/MedicationsView.vue"),
       meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] },
     },
     ```
2. **`web/src/components/AppSidebar.vue`**:
   - Atualizar o item da lista `nav`:
     ```ts
     { label: "Medicamentos", icon: "medication", to: { name: "medications" } },
     ```

---

## Regras de Permissão (RBAC)

- **`admin` e `nurse`**:
  - Acesso total à agenda, confirmação de doses, catálogo e cadastro/edição de medicamentos no estoque.
- **`caregiver`**:
  - **Pode** visualizar a agenda do dia e doses dos residentes.
  - **Pode** confirmar a administração de doses (`btn-confirm-schedule`).
  - **NÃO pode** cadastrar novos medicamentos nem alterar configurações de estoque.
- **`familiar`**:
  - Sem acesso à rota `/medicamentos` (redirecionado automaticamente para `/dashboard`).

---

## Critérios de Aceite

1. **Navegação**:
   - [x] Clicar em "Medicamentos" na sidebar navega para `/medicamentos`.
   - [x] O item "Medicamentos" fica destacado (`bg-primary text-on-primary`) quando a rota atual é `/medicamentos`.
2. **Agenda do Dia**:
   - [x] Carrega os agendamentos da data selecionada via `/api/medication-schedules`.
   - [x] Permite filtrar por status (Todas, Pendentes, Administradas).
   - [x] O botão "Confirmar" chama `PATCH /api/medication-schedules/{id}` com `status: "administered"` e atualiza o card imediatamente.
3. **Controle de Estoque**:
   - [x] Lista o catálogo e reflete alertas de estoque baixo.
4. **RBAC verificado por testes**:
   - [x] Teste automatizado provando que `caregiver` consegue confirmar dose na agenda.
   - [x] Teste automatizado provando que `caregiver` não vê botão de cadastrar medicamento no estoque.
   - [x] Teste automatizado provando que a rota exige autenticação e papéis permitidos.
5. **Qualidade de Código**:
   - [x] `npm run test` passa 100% dos testes Vitest.
   - [x] `npm run lint` e `npm run build` executam com sucesso sem erros.

---

## O que NÃO fazer

- Não crie novas rotas ou controllers no backend Laravel; as APIs `/api/medication-schedules`, `/api/medications` e `/api/medications/stock-alerts` já existem e estão operacionais.
- Não altere as rotas públicas ou o guard do router de forma a quebrar as regras de segurança existentes.
- Não use estilos ou cores fora do padrão de tokens do Material Design 3 definido em `tailwind.config.js`.
