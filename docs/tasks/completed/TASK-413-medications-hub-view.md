# TASK-413 — Home Geral do Módulo de Medicamentos (`/medicamentos`)

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
- **Módulo**: `web/src/modules/medications/`
- **Design System**: Material Design 3 definido em `web/tailwind.config.js` e `web/src/style.css`
- **Mockup Visual Aprovado (Google Stitch)**:
  - `tmp/home-menu-medicamentos.html`

---

## Motivação e Problema

Com a criação dos dois pilares operacionais (**Agenda de Medicamentos** em `/medicamentos/agenda` e **Farmácia** em `/medicamentos/farmacia`), a rota base `/medicamentos` precisa atuar como o **Hub Central / Painel Geral Executivo** do módulo de medicamentos, oferecendo à equipe médica, enfermagem e gestão uma visão panorâmica em tempo real.

O mockup do Stitch (`tmp/home-menu-medicamentos.html`) define esse Hub de forma rica e equilibrada, destacando os dois pilares com seus mini-indicadores, avisos de pico de horário, histórico de checagens recentes e conformidade sanitária.

---

## Escopo da Tarefa

### 1. Implementação da View Hub (`MedicationsHubView.vue`)
Criar o componente em `web/src/modules/medications/views/MedicationsHubView.vue` (ou refatorar a view base de `/medicamentos`):

#### A. Header & Ações Rápidas
- Tag: `Módulo Clínico & Farmacêutico` (badge `bg-primary/10 text-primary`).
- Título: **"Medicamentos"** (`headline-lg`).
- Subtítulo: *"Central de controle de aprazamentos, rotinas de dispensação e estoque da instituição."*
- Botões de ação rápida:
  - `Entrada de Estoque` (borda primária).
  - `+ Novo Agendamento` (botão de destaque primário, link para `/medicamentos/agendamento/novo`).

#### B. Os 2 Pilares em Destaque (Cards de Decisão)
Dois grandes cards lado a lado:
1. **Pilar 1: Agenda de Medicamentos**
   - Ícone circular `schedule` + badge dinâmica de doses pendentes hoje (ex.: `X Pendentes Hoje`).
   - Título com efeito hover e seta: **Agenda de Medicamentos →**.
   - Descrição clara da função operacional do plantão.
   - Mini-painel interno com 3 métricas:
     - **Realizados:** `X doses` (cor de sucesso)
     - **Pendentes:** `Y doses` (cor primária)
     - **Atrasados:** `Z alertas` (cor de erro/alerta)
   - Bloco de Próximo Aprazamento Imediato (ex.: próximo pico de horário com contador de residentes).
   - Botão de ação full-width: **"Abrir Agenda de Medicamentos →"** (navega para `/medicamentos/agenda`).

2. **Pilar 2: Farmácia**
   - Ícone circular `inventory_2` (ou `medication_liquid`) + badge de fármacos ativos.
   - Título com efeito hover e seta: **Farmácia →**.
   - Descrição de gestão de estoque, lotes, apresentações e conformidade.
   - Mini-painel interno com 3 métricas:
     - **Estoque Regular:** `X itens`
     - **Reposição:** `Y alertas`
     - **Zerados:** `Z críticos`
   - Bloco de Alerta Crítico (destaque se houver medicamentos zerados ou em falta).
   - Botão de ação full-width: **"Abrir Farmácia →"** (navega para `/medicamentos/farmacia`).

#### C. Seção Inferior de Operação e Conformidade
1. **Linha do Tempo em Tempo Real (2/3 da largura)**:
   - Feed das últimas ações/checagens registradas com horário, residente, medicamento, quem administrou e badge de status (*Checado, Entrada, Atrasado*).
   - Link de atalho: *"Ver agenda completa →"*.
2. **Conformidade Sanitária (1/3 da largura)**:
   - Resumo rápido de medicamentos controlados (Portaria 344) e termolábeis.
   - Botões de exportação rápida de relatórios (ex.: Livro Anvisa PDF e Planilha de Rastreio).

---

## Critérios de Aceite

1. A rota `/medicamentos` renderiza o Hub Geral com os dois pilares conforme o design aprovado.
2. Os cards levam diretamente para a **Agenda de Medicamentos** e para a **Farmácia**.
3. Os mini-dashboards de ambos os cards refletem os dados reais do Pinia store.
4. Totalmente responsivo em desktop, tablet e mobile.
5. Cobertura de testes unitários com Vitest para a view do Hub.
6. `npm run test`, `npm run lint` e `npm run build` passam sem erros.
