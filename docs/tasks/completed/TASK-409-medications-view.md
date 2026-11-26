# TASK-409 — Módulo de Gestão de Medicamentos (`/medicamentos`)

> **Status:** ✅ Concluída

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
- **Design Tokens**: Material Design 3 definidos em `web/tailwind.config.js` e `web/src/style.css` (Cores: `primary`, `primary-container`, `secondary`, `surface-container-lowest`, `outline-variant`, etc.; Tipografia: *Nunito Sans*; Ícones: *Material Symbols Outlined*)
- **Testes**: Vitest em `web/` (`npm run test`)
- **Padrão de código**: Composition API com `<script setup lang="ts">`

### Mockups Visuais Aprovados (Google Stitch)
1. **Dashboard / Painel do Dia**: `tmp/gestão-de-medicamentos.html` (e versão mobile `tmp/gestao-de-medicamentos.mobile.html`)
2. **Formulário de Cadastro de Medicamento no Estoque**: `tmp/Cadastrar Medicamento.html`
3. **Formulário de Criação de Agendamento/Prescrição**: `tmp/Medicamento-Criar Agendamento.html`

---

## APIs de Backend Utilizadas

Todas as rotas já existem e estão autenticadas via Sanctum:

1. **Agendamento de Doses do Dia (`MedicationSchedule`)**:
   - `GET /api/medication-schedules` → Lista agendamentos com relacionamentos `resident`, `medication` e `prescription`. Suporta parâmetros:
     - `date=YYYY-MM-DD` (padrão: hoje)
     - `status=pending,administered,late,cancelled`
     - `resident_id={id}`
   - `PATCH /api/medication-schedules/{scheduleId}` → Atualiza o agendamento (marcar como `administered`, `cancelled`).
2. **Catálogo & Estoque de Medicamentos (`Medication`)**:
   - `GET /api/medications` → Lista medicamentos da instituição (com paginação e busca por nome).
   - `POST /api/medications` → Cadastra novo medicamento no catálogo (`admin`, `nurse`).
   - `GET /api/medications/{id}` → Detalha medicamento.
   - `PUT/PATCH /api/medications/{id}` → Atualiza dados do medicamento e estoque (`admin`, `nurse`).
   - `GET /api/medications/stock-alerts` → Retorna medicamentos que estão abaixo do estoque mínimo.
3. **Prescrições (`Prescription`)**:
   - `GET /api/residents/{residentId}/prescriptions` → Lista prescrições do residente.
   - `POST /api/residents/{residentId}/prescriptions` → Cria prescrição/agendamento com cálculo de frequências.
   - `POST /api/residents/{residentId}/prescriptions/{prescriptionId}/administer-prn` → Registra dose SOS.
4. **Residentes (`Resident`)**:
   - `GET /api/residents` → Lista residentes para o select de agendamento.

---

## Estrutura do Módulo: `web/src/modules/medications/`

```
web/src/modules/medications/
├── __tests__/
│   ├── useMedicationsStore.test.ts
│   ├── MedicationsView.test.ts
│   ├── MedicationCreateView.test.ts
│   └── ScheduleCreateView.test.ts
├── api.ts
├── store.ts
└── views/
    ├── MedicationsView.vue
    ├── MedicationCreateView.vue
    ├── ScheduleCreateView.vue
    └── components/
        ├── MedicationScheduleCard.vue
        └── MedicationStatsCards.vue
```

---

## Telas Implementadas

### 1. Tela Principal: `MedicationsView.vue` (`/medicamentos`)
*Referência visual: `tmp/gestão-de-medicamentos.html`*

- **Header**:
  - Breadcrumb: `Medicamentos > Gestão`.
  - Título: **"Gestão de Medicamentos"** (`text-headline-lg font-bold text-primary`).
  - Subtítulo: *"Acompanhamento diário das administrações."*
  - Botões de Ação no topo (visíveis para `admin` e `nurse`):
    - **"Cadastrar Medicamento"** (`icon: medical_services`, navega para `/medicamentos/novo`).
    - **"Novo Agendamento"** (`icon: schedule`, navega para `/medicamentos/agendamento/novo`).
- **Cards de Métricas Rápidas** (`MedicationStatsCards.vue`):
  1. **Pendentes hoje**: borda superior `border-outline-variant`, ícone `pending_actions`, contador em tempo real de doses pendentes hoje.
  2. **Realizados**: borda superior `border-primary`, ícone `task_alt`, contador de doses administradas hoje.
  3. **Atrasados**: borda superior `border-secondary`, ícone `warning`, contador de doses em atraso.
- **Área Central (2/3)**:
  - Exibe a lista de agendamentos do dia através de `MedicationScheduleCard.vue` ou o **Empty State** caso não haja agendamentos hoje (`assignment_turned_in`, *"Nenhum agendamento para hoje"*).
  - Ações rápidas de confirmação de dose com atualização imediata de estado.
- **Coluna Lateral (1/3) - "Próximas Horas"**:
  - Exibe status das próximas doses ou ilustração de *"Tudo em dia"* (`task_alt`) quando não houver doses pendentes iminentes.

---

### 2. Formulário de Cadastro de Medicamento: `MedicationCreateView.vue` (`/medicamentos/novo`)
*Referência visual: `tmp/Cadastrar Medicamento.html`*

- **Navegação & Breadcrumb**:
  - Botão *"Voltar para Medicamentos"* (link para `/medicamentos`).
- **Identificação do Medicamento**:
  - Nome Comercial / Apresentação (`required`).
  - Princípio Ativo / Composição Genérica.
  - Forma Farmacêutica (`required`, select: `comprimido`, `capsula`, `gotas`, `injetavel`, `pomada`, `xarope`, `inalatorio`, `outro`).
  - Concentração / Dosagem Padrão.
- **Controle de Estoque & Armazenamento**:
  - Estoque Mínimo, Quantidade Inicial em Estoque, Unidade de Medida, Lote e Validade.
- **Ações**:
  - Botão *"Cancelar"* (retorna a `/medicamentos`).
  - Botão *"Salvar Medicamento"* (submete `POST /api/medications`).
- **RBAC**: Exclusivo para `admin` e `nurse`.

---

### 3. Formulário de Criar Agendamento: `ScheduleCreateView.vue` (`/medicamentos/agendamento/novo`)
*Referência visual: `tmp/Medicamento-Criar Agendamento.html`*

- **Identificação**:
  - Seleção do Residente e do Medicamento.
- **Prescrição Técnica**:
  - Dosagem e Via de Administração.
- **Agendamento**:
  - Tratamento: *Uso Contínuo* vs *Período Determinado* (duração em dias ou data final).
  - Frequência, Data de Início e Horário da 1ª Dose.
- **Observações Especiais**:
  - Instruções clínicas adicionais.
- **Ações**:
  - Botão *"Cancelar"* e *"Criar Agendamento"*.
- **RBAC**: Exclusivo para `admin` e `nurse`.

---

## Rotas (`web/src/router/index.ts`) e Sidebar (`AppSidebar.vue`)

1. **Rotas registradas**:
   - `/medicamentos` → `name: "medications"`, `meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] }`
   - `/medicamentos/novo` → `name: "medication-new"`, `meta: { requiresAuth: true, roles: ["admin", "nurse"] }`
   - `/medicamentos/agendamento/novo` → `name: "medication-schedule-new"`, `meta: { requiresAuth: true, roles: ["admin", "nurse"] }`
2. **Atualização no `web/src/components/AppSidebar.vue`**:
   - Item da lista `nav` configurado com `to: { name: "medications" }`.

---

## Regras de Permissão (RBAC)

- **`admin` e `nurse`**:
  - Acesso irrestrito a todas as rotas e botões de criação de agendamento e medicamento.
- **`caregiver`**:
  - Acessa `/medicamentos` e visualiza/confirma doses do dia.
  - Bloqueado nas rotas `/medicamentos/novo` e `/medicamentos/agendamento/novo`.
- **`familiar`**:
  - Sem acesso ao módulo de medicamentos.

---

## Critérios de Aceite

1. **Navegação & Sidebar**:
   - [x] Clicar no menu lateral "Medicamentos" abre `/medicamentos`.
   - [x] O botão "Cadastrar Medicamento" navega para `/medicamentos/novo`.
   - [x] O botão "Novo Agendamento" navega para `/medicamentos/agendamento/novo`.
2. **Dashboard do Dia (`MedicationsView`)**:
   - [x] Carrega doses do dia e exibe os cards de métricas (Pendentes, Realizados, Atrasados).
   - [x] Renderiza o layout das próximas horas e empty state quando não houver doses.
   - [x] Permite ao cuidador e enfermeiro confirmar dose com atualização imediata do contador e status.
3. **Cadastro de Medicamento (`MedicationCreateView`)**:
   - [x] Formulário validado com campos de identificação e estoque.
   - [x] Salva via `POST /api/medications` e redireciona com notificação/feedback.
4. **Criação de Agendamento (`ScheduleCreateView`)**:
   - [x] Select de residentes e medicamentos carregados da API.
   - [x] Toggle entre uso contínuo e período determinado ajusta data final.
   - [x] Criação de prescrição com sucesso via API.
5. **RBAC & Segurança**:
   - [x] Testes provando que `caregiver` não visualiza botões de cadastro nem tem acesso às rotas de criação.
   - [x] Testes provando que `admin` e `nurse` têm acesso completo.
6. **Qualidade**:
   - [x] Testes unitários com Vitest passando (`npm run test`).
   - [x] `npm run lint` e `npm run build` executam com sucesso.
