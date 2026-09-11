# TASK-411 — Submenu Expansível de Medicamentos no Sidebar e Atualização de Rotas

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
- **Sidebar & Layout**: `web/src/components/AppSidebar.vue`, `web/src/router/index.ts`
- **Design System**: Material Design 3 definido em `web/tailwind.config.js` e `web/src/style.css` (Cores: `primary`, `primary-container`, `surface-container-low`, `outline-variant`; Tipografia: *Nunito Sans*; Ícones: *Material Symbols Outlined*)
- **Testes**: Vitest em `web/` (`npm run test`)
- **Referência visual Stitch**: `tmp/home-menu-medicamentos.html`

---

## Motivação e Problema

Atualmente, o item **Medicamentos** no menu lateral (`AppSidebar.vue`) é um link direto único apontando para `/medicamentos`. Conforme validado pelo protótipo Stitch (`tmp/home-menu-medicamentos.html`), o módulo agora possui dois pilares operacionais independentes:
1. **Agenda de Medicamentos** (aprazamentos, horários do dia, checagem e administração à beira do leito)
2. **Farmácia** (estoque, inventário, lotes, apresentações e conformidade sanitária)

Para evitar poluição na barra lateral e permitir que o módulo escale com futuras funcionalidades (ex.: prescrições, entradas de nota fiscal), o item `Medicamentos` deve evoluir para um menu expansível com submenu.

---

## Escopo da Tarefa

### 1. Estrutura de Navegação no `web/src/components/AppSidebar.vue`

1. **Tipagem de Navegação**:
   - Atualizar a interface `NavItem` para suportar itens filhos opcionais (`children?: NavSubItem[]`):
     ```ts
     interface NavSubItem {
       label: string;
       icon: string;
       to: { name: string };
       roles?: string[];
     }

     interface NavItem {
       label: string;
       icon: string;
       to?: { name: string } | null;
       children?: NavSubItem[];
     }
     ```

2. **Configuração do Item Medicamentos**:
   ```ts
   {
     label: "Medicamentos",
     icon: "medication",
     to: { name: "medications-hub" },
     children: [
       {
         label: "Agenda de Medicamentos",
         icon: "schedule",
         to: { name: "medications-schedule" },
       },
       {
         label: "Farmácia",
         icon: "medication_liquid", // ou 'inventory_2'
         to: { name: "medications-pharmacy" },
       },
     ],
   }
   ```

3. **Comportamento Interativo**:
   - **Toggle de abertura/fechamento**: Clicar no chevron ou na linha do item expande/recolhe o acordeão.
   - **Auto-expansão**: Se a rota ativa for `/medicamentos`, `/medicamentos/agenda` ou `/medicamentos/farmacia` (ou qualquer rota filha do módulo), o submenu já inicia expandido.
   - **Estilização Stitch (`tmp/home-menu-medicamentos.html`)**:
     - Item-pai ativo: fundo suave `bg-primary/10`, texto em destaque `text-primary font-bold` e indicador à esquerda.
     - Subitens indentados com linha guia vertical (`border-l-2 border-outline-variant/40 ml-4 pl-3.5 space-y-1`).
     - Cada sublink com seu ícone correspondente, label conciso e estado hover/active fluido.
     - Indicador circular sutil à direita do subitem ativo (`w-1.5 h-1.5 rounded-full bg-primary`).

### 2. Rotas no `web/src/router/index.ts`

Configurar as rotas preservando a compatibilidade existente:
- `/medicamentos`: rota `name: "medications-hub"` (futuramente renderizará a Home do Stitch; inicialmente pode renderizar `MedicationsView.vue` ou redirecionar temporariamente)
- `/medicamentos/agenda`: rota `name: "medications-schedule"` (renderiza a tela de horários e checagens do dia)
- `/medicamentos/farmacia`: rota `name: "medications-pharmacy"` (renderizará o catálogo/inventário da farmácia da TASK-412)
- Manter as rotas de criação/edição existentes (`/medicamentos/novo`, `/medicamentos/:id/editar`, `/medicamentos/agendamento/novo`, etc.).

---

## Critérios de Aceite

1. O item **Medicamentos** na sidebar exibe os subitens **Agenda de Medicamentos** e **Farmácia** quando expandido.
2. O submenu permanece aberto quando o usuário navega por qualquer tela do módulo de medicamentos.
3. Os papéis de acesso (`roles: ['admin', 'nurse', 'caregiver']`) continuam sendo respeitados.
4. Testes unitários para o `AppSidebar.vue` verificando o toggle, a renderização dos links do submenu e o destaque da rota ativa.
5. `npm run test`, `npm run lint` e `npm run build` passam sem erros.
