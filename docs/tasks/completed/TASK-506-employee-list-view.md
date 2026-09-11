# TASK-506

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para ILPIs. Stack: Laravel 13 (Backend) e Vue 3 + TS + Pinia + Tailwind v4 (Frontend).

Pressupostos:

- A estrutura do módulo `funcionarios` (api, store, rotas) já foi implementada na TASK-505.
- O backend `/api/users` já está funcional e validado.
- O design segue o Google Stitch (estilo limpo, cores institucionais, bordas arredondadas).

## Tarefa: TASK-506 — Funcionários: Tela de Listagem

### Objetivo

Implementar a view de listagem de funcionários, permitindo a visualização rápida da equipe da instituição, busca simples e navegação para criação/detalhes.

### Escopo

1. **Criação da View `EmployeeListView.vue`**:
   - Local: `src/views/funcionarios/EmployeeListView.vue` (ou conforme estrutura de módulos).
   - Layout: Utilizar `AppLayout` com sidebar e topbar.
   - Componentes:
     - **Header**: Título "Funcionários", botão "Novo Funcionário" (`to: { name: "funcionarios-new" }`).
     - **Filtros**: Campo de busca por nome/email e select de filtro por Cargo (`nurse`, `caregiver`).
     - **Tabela/Lista**:
       - Colunas: Foto (avatar), Nome, Email, Cargo (Badge colorida), Status (Badge), Ações (Ícone de Olho para Detalhes, Lápis para Editar).
       - Estado Vazio: Exibir componente de `EmptyState` caso não haja funcionários.
       - Loading: Exibir skeleton ou spinner durante `store.loadAll()`.
   - Integração Store: Usar `useEmployeeStore` para carregar e filtrar a lista.

2. **Integração de Rotas**:
   - Vincular `EmployeeListView.vue` à rota `funcionarios-list` definida na TASK-505.

3. **Testes Vitest**:
   - `EmployeeListView.spec.ts`: verificar se a tabela renderiza a lista do store e se o botão "Novo" redireciona corretamente.

### Critérios de Aceite

- [x] Tabela exibe corretamente os funcionários da facility logada.
- [x] Badges de Cargo e Status seguem as cores do design system.
- [x] Busca e filtro por cargo funcionam reativamente (ou via trigger de busca).
- [x] Clique no ícone de detalhes leva para `/funcionarios/:id`.
- [x] Clique no ícone de editar leva para `/funcionarios/:id/editar`.
- [x] `npm run lint` e `npm run test` passam.

### O que NÃO fazer

- Não implementar a lógica de criação ou edição (TASK-507).
- Não implementar a tela de detalhes (TASK-508).
- Não alterar endpoints de API.

### Entrega

PR: `TASK-506: Employee list view implementation`
Branch: `feature/TASK-506-employee-list-view`
