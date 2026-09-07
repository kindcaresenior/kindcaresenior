# TASK-408 — Aba "Medicamentos" na Ficha do Residente (Gestão de Prescrições e Agendamentos)

> **Status:** ✅ Concluída

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para instituições de longa permanência para idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS (v4) em `web/`
- **Design System**: Material Design 3 tokens definidos em `web/src/style.css` (fonte: `docs/system_design.md`), tipografia *Nunito Sans* e ícones *Material Symbols Outlined*
- **Testes**: Vitest em `web/` (`npm run test`)
- **Padrão de código**: Composition API + `<script setup lang="ts">`

### APIs de Backend já prontas (não refaça, não altere o backend)

1. **Prescrições (`Prescription`)** — aninhadas em residente:
   - `GET /api/residents/{resident}/prescriptions` — lista todas as prescrições do residente
   - `POST /api/residents/{resident}/prescriptions` — cria nova prescrição
   - `PUT/PATCH /api/residents/{resident}/prescriptions/{prescription}` — atualiza prescrição
   - `DELETE /api/residents/{resident}/prescriptions/{prescription}` — remove prescrição
   - `POST /api/residents/{resident}/prescriptions/{prescription}/administer-prn` — registra administração de dose SOS/sob demanda
2. **Agendamentos de Doses do Dia (`MedicationSchedule`)**:
   - `GET /api/medication-schedules` — lista agendamentos gerados para a instituição/residente
   - `PATCH /api/medication-schedules/{schedule}` — atualiza status (`administered`, etc.)
3. **Catálogo de Medicamentos da Instituição (`Medication`)**:
   - `GET /api/medications` — lista medicamentos disponíveis no estoque da instituição
4. **Campos do modelo `Prescription` (definidos na TASK-202-v2)**:
   - `medication_id` (foreign key)
   - `dosage` (string, ex: "50mg", "1g")
   - `route` (enum: `oral`, `subcutaneous`, `intramuscular`, `topical`, `other`)
   - `frequency_type` (enum: `fixed`, `sos`)
   - `interval_hours` (tinyInteger, nullable: 4, 6, 8, 12, 24 para `fixed`)
   - `first_dose_time` (time "HH:MM", nullable para `fixed`)
   - `frequency_times` (array calculado pelo backend, ex: `["08:00", "20:00"]`)
   - `start_date` (date)
   - `end_date` (date, nullable — nulo indica **Uso Contínuo**)
   - `instructions` (text, nullable, ex: "Após as refeições")
   - `prescribing_doctor` (string, nullable)
   - `status` (enum: `active`, `suspended`, `closed`)

### Template visual de referência aprovado

- `tmp/res-deta-medicamento.html` (gerado a partir do Google Stitch).

---

## Objetivo

Implementar a aba **"Medicamentos"** na Tela de Detalhes do Residente (`ResidentDetailView.vue` na aba `activeTab === 'medications'`), substituindo o placeholder atual por uma interface clínica completa de gestão medicamentosa do residente, composta por:
1. Widget em destaque do **"Próximo Medicamento"** com ação direta de confirmação de dose.
2. Tabela de **"Medicamentos em Uso"** com filtros avançados (Status e Tipo), badges de posologia e menu de ações por prescrição.
3. Botão **"Novo Agendamento"** como atalho de navegação para a futura página de criação de agendamento em Medicamentos.

---

## Escopo da Tarefa

### 1. Novo Módulo Frontend: `src/modules/prescriptions/`

Criar camada de serviço e gerenciamento de estado para prescrições:
- **`src/modules/prescriptions/api.ts`**:
  - Funções tipadas para listar, criar, atualizar, suspender prescrições e registrar dose SOS (`administer-prn`).
  - Função para buscar o catálogo de medicamentos (`GET /api/medications`).
- **`src/modules/prescriptions/store.ts`**:
  - Store Pinia `usePrescriptionsStore` com `prescriptions`, `loading`, `error`, `medicationsCatalog` e actions assíncronas correspondentes.

---

### 2. Componente da Seção: `ResidentMedicationsSection.vue`

Local: `web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue`.
Substituir o placeholder em `ResidentDetailView.vue` por este componente.

#### A. Cabeçalho da Seção
- Título: **"Gestão de Medicamentos"** (`text-headline-md font-semibold text-on-surface`).
- Botão **"Novo Agendamento"**:
  - Estilo: `bg-primary text-on-primary font-semibold py-2 px-4 rounded-md shadow-sm hover:shadow-md transition-shadow flex items-center gap-2`.
  - Ícone: `more_time`.
  - Atributo de teste: `data-test="btn-add-prescription"`.
  - **Comportamento (Importante)**: Este botão é **apenas um link/atalho de navegação** para a tela *"Medicamentos > Criar Agendamento"*. Como essa página dedicada completa será implementada em outra tarefa (TASK-206-v2 / tela própria de agendamento), neste momento o botão pode ficar sem ação (ex.: `<button>` ou `<router-link :to="{ name: 'medication-schedule-create' }">` com fallback `#`), sem abrir modal nesta tela.
  - Visibilidade: `canManage` (`admin`, `nurse`). Cuidadores **não** criam agendamentos nem visualizam este botão.

#### B. Coluna 1 (1/3): Widget "Próximo Medicamento"
- Container: `bg-primary-container text-on-primary-container rounded-xl p-6 shadow-sm h-full relative overflow-hidden`.
- Marca d'água decorativa sutil ao fundo: ícone `medication` em tamanho grande com opacidade baixa.
- Cabeçalho do widget com ícone `schedule` e título *"Próximo Medicamento"*.
- Informações em destaque:
  - Horário da próxima dose em tipografia grande (`text-display-lg font-bold`, ex: "14:00").
  - Nome do medicamento (`text-body-lg font-semibold`, ex: "Losartana Potássica").
  - Metadados resumidos: Dosagem, Via e Instrução (ex: "50mg • Via Oral • Após refeição").
- Botão **"Confirmar Administração"**:
  - Estilo: botão claro contrastante `bg-surface-container-lowest text-primary font-semibold py-2 rounded-md hover:bg-surface-container transition-colors flex justify-center items-center gap-2 w-full mt-6`.
  - Ícone: `check_circle`.
  - Atributo de teste: `data-test="btn-confirm-administration"`.
  - Visibilidade: visível para `admin`, `nurse` e `caregiver` (cuidadores ministram e confirmam doses!).
- **Empty State do Widget**: se não houver doses pendentes no dia, exibir estado amigável com ícone `done_all` ("Todas as doses de hoje foram administradas").

#### C. Coluna 2 (2/3): Tabela "Medicamentos em Uso"
- Container: `bg-surface-container-lowest rounded-xl shadow-sm h-full flex flex-col border border-outline-variant/20`.
- Topo da tabela com título *"Medicamentos em Uso"* e botão **"Filtros"** (`filter_list`):
  - **Popover/Dropdown de Filtros**:
    - **Filtro por Status**: checkboxes *Ativos* (`active`), *Suspensos* (`suspended`), *Concluídos* (`closed`).
    - **Filtro por Tipo**: radio buttons *Todos*, *Contínuo* (`end_date === null`), *Temporário / SOS* (`end_date !== null` ou `frequency_type === 'sos'`).
    - Botões *Limpar* e *Aplicar Filtros*.
- **Tabela Estruturada**:
  - Cabeçalhos: *Medicamento*, *Dosagem*, *Frequência*, *Via*, *Status*, *Ações*.
  - Linhas com hover suave:
    - **Medicamento**: nome do fármaco em negrito.
    - **Dosagem**: dosagem prescrita (ex: "50mg", "850mg", "1g").
    - **Frequência**: intervalo formatado (ex: "12/12h", "8/8h", "Após almoço", ou "Se dor (SOS)").
    - **Via**: rótulo em português (Oral, Subcutânea, Intramuscular, Tópica, Outra).
    - **Status**: badge com cores temáticas:
      - Ativo: `bg-primary/10 text-primary`
      - Condicional / SOS: `bg-tertiary/10 text-tertiary`
      - Suspenso: `bg-secondary/10 text-secondary`
    - **Menu de Ações (`more_vert`)**:
      - `Visualizar Detalhes` (`visibility`)
      - `Confirmar Administração` (`check_circle` — para registrar dose agendada ou dose SOS sob demanda)
      - `Editar Agendamento` (`edit`, apenas `admin`/`nurse`)
      - Divisor
      - `Suspender Medicamento` (`pause_circle`, cor de alerta, apenas `admin`/`nurse`)

---

## Regras de Permissão (RBAC)

- **`admin` e `nurse`**: permissão plena (criar prescrições, editar, suspender, excluir e confirmar administração).
- **`caregiver`**:
  - **Pode** visualizar prescrições ativas.
  - **Pode** confirmar administração de doses do dia e registrar dose SOS.
  - **NÃO pode** ver o botão de criar prescrição (`btn-add-prescription`).
  - **NÃO pode** editar nem suspender prescrições (ações privativas do enfermeiro/médico).
- **`familiar`**: sem acesso a ações de gestão de medicamentos.

---

## Critérios de Aceite

- [x] A aba **Medicamentos** reproduz a interface e a disposição das duas colunas (Widget de Próximo Medicamento + Tabela de Medicamentos) conforme o template `tmp/res-deta-medicamento.html`.
- [x] O widget de **Próximo Medicamento** exibe a próxima dose do dia e permite registrar administração via botão com `data-test="btn-confirm-administration"`.
- [x] O menu de filtros permite filtrar prescrições por status (*Ativo*, *Suspenso*, *Concluído*) e tipo (*Contínuo*, *Temporário/SOS*).
- [x] **RBAC verificado por testes**:
  - Cuidador visualiza a tabela e pode confirmar administração.
  - Cuidador **não** tem acesso ao botão "Novo Agendamento" nem à opção de suspender medicamento.
  - Enfermeiro e Admin têm acesso a todas as ações.
- [x] Todos os testes unitários do Vitest passam:
  ```bash
  npm run test
  ```
- [x] Linter e build passam sem erros:
  ```bash
  npm run lint
  npm run build
  ```

---

## O que NÃO fazer

- Não adicione nem altere controllers, rotas ou tabelas no backend — os endpoints de `prescriptions`, `medication-schedules` e `medications` já estão desenvolvidos e testados.
- Não permita que o papel `caregiver` crie ou altere prescrições médicas na UI.
- Não crie regras de horário no frontend que violem os enums do backend (`route`, `frequency_type`, `status`).
