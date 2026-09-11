# TASK-412 — Tela de Farmácia / Gestão de Estoque & Fármacos (`/medicamentos/farmacia`)

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
- **Módulo**: `web/src/modules/medications/`
- **Design System**: Material Design 3 definido em `web/tailwind.config.js` e `web/src/style.css`
- **Mockups Visuais Aprovados (Google Stitch)**:
  - Desktop: `tmp/catalogo_de_medicamentos.html`
  - Mobile: `tmp/catalogo_de_medicamentos.mobile.html`

---

## Motivação e Problema

Com a divisão da área de medicamentos em dois pilares principais (Agenda vs Farmácia), a gestão de estoque, inventário, lotes e fármacos precisa de uma tela própria e rica em informações operacionais.

Atualmente, o usuário tem apenas formulários isolados de cadastro/edição de medicamentos (`MedicationCreateView.vue` e `MedicationEditView.vue`), sem uma visão consolidada de catálogo com KPIs, status de reposição e filtros avançados.

---

## Escopo da Tarefa

### 1. Criação da View `MedicationPharmacyView.vue`
Criar o componente em `web/src/modules/medications/views/MedicationPharmacyView.vue`:

#### A. Cabeçalho & Breadcrumb
- Breadcrumb: `Medicamentos > Farmácia`.
- Título: **"Farmácia"** (ou *"Catálogo de Medicamentos"*).
- Badge de localização: `Farmácia Central`.
- Subtítulo: *"Gestão de medicamentos, estoque, lotes, apresentações e níveis de reposição."*
- Botões de ação rápida (para `admin` e `nurse`):
  - **"Entrada de Estoque"** (ícone `move_to_inbox`).
  - **"Cadastrar Medicamento"** (ícone `add_circle`, link para `/medicamentos/novo`).

#### B. Grid Compacto de KPIs
Quatro cards de métricas no topo com contadores reais alimentados pelo Pinia store:
1. **Total Cadastrados**: total de fármacos ativos na instituição (ícone `local_pharmacy`).
2. **Estoque Regular**: medicamentos com saldo acima do limiar mínimo (`stock_quantity > minimum_stock_threshold`).
3. **Estoque Baixo**: medicamentos em nível de reposição (`stock_quantity <= minimum_stock_threshold && stock_quantity > 0`).
4. **Críticos / Esgotados**: medicamentos zerados (`stock_quantity === 0`).

#### C. Barra de Busca e Filtros
- Campo de busca em tempo real com debounce (busca por nome comercial e princípio ativo / DCB).
- Select de filtro por **Forma Farmacêutica** (Comprimido, Injetável, Gotas, Pomada, etc.).
- Select de filtro por **Status de Estoque** (Todos, Regular, Baixo Estoque, Esgotado).
- Checkbox: "Somente ativos".
- Chips / Quick Pills de filtro rápido:
  - *Todos*
  - *Uso Contínuo*
  - *Termolábeis* (filtro por `storage_conditions === 'refrigerated'`)
  - *Controlados* (filtro por `prescription_type === 'special_control' || 'psychotropic' || 'narcotic'`)
  - *Em Falta / Repor*

#### D. Listagem Responsiva (Tabela Desktop / Cards Mobile)
- **Tabela Desktop**:
  - Colunas: Medicamento & Princípio Ativo, Controle/Classe, Nível de Estoque (com barra visual de progresso), Localização (ex: Armário/Gaveta), Status (Ativo/Inativo), Ações (Editar, Ver Detalhes).
- **Cards Mobile (`catalogo_de_medicamentos.mobile.html`)**:
  - Cards com badges de forma, status de estoque em cores semânticas e toque facilitado.

### 2. Integração com Store e APIs Existentes
- Utilizar `useMedicationsModuleStore` para carregar os medicamentos (`loadStockAndCatalog()`) e alertas (`loadStockAlerts()`).
- Suporte a busca e paginação.

---

## Critérios de Aceite

1. A rota `/medicamentos/farmacia` carrega a listagem de fármacos da instituição conectada à API real.
2. Os cards de KPI refletem com precisão as quantidades do banco de dados.
3. Os filtros (busca por texto, forma farmacêutica, chips de termolábeis e controlados) funcionam sem recarregar a página.
4. Botões de ação navegam corretamente para as telas de criação e edição.
5. Layout responsivo com transição suave entre a tabela em desktop e os cards em telas menores.
6. Testes unitários cobrindo renderização, filtros, estados vazios e de carregamento.
7. `npm run test`, `npm run lint` e `npm run build` passam com sucesso.
