## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS + Pinia, em `frontend/`
* **Padrão de código**: PSR-12 (Backend) e ESLint/Prettier (Frontend)

Pressupostos já resolvidos (não refaça, não questione): Backend do módulo SeniorNutri concluído nas tarefas TASK-301 a TASK-305, incluindo a API do Dashboard (`GET /api/nutrition/dashboard`) que entrega os KPIs (`total_active_residents`, `prescriptions_active_count`, `meals_served_today`, `average_acceptance_percentage`) e o array de alertas (`low_intake`, `hydration_risk`, `incidents`).

Esta é a **primeira tarefa de Frontend do módulo SeniorNutri** (Fase 3: Visão Geral e Dashboard). O objetivo é criar a tela inicial do módulo no frontend consumindo a API da TASK-305.

## Tarefa: TASK-306 — Frontend: SeniorNutri Dashboard (`SeniorNutriDashboardView.vue`)

### Objetivo

Implementar a página inicial e os componentes do Dashboard do SeniorNutri, exibindo os cartões de indicadores (KPIs), o painel de alertas em tempo real e atalhos de ações rápidas, garantindo interface limpa, responsiva e sem poluição visual.

### Escopo

1. **Serviço/Store/Composable de Integração API**:
* Criar `src/services/nutritionDashboardService.js` (ou composable `useNutritionDashboard.js`) utilizando a instância do Axios autenticado para consumir `GET /api/nutrition/dashboard`.


2. **Componentes do Dashboard (`src/components/nutrition/dashboard/`)**:
* `NutritionKpiCards.vue`: Exibição dos 4 indicadores principais em cartões limpos com ícones e métricas em destaque:
* Total de Residentes Ativos x Com Prescrição Ativa.
* Refeições Servidas Hoje.
* Taxa de Aceitação Alimentar Média (%).


* `NutritionAlertsPanel.vue`: Painel categorizado para alertas em tempo real:
* *Aba/Bloco Baixa Ingestão*: lista idosos com recusa recorrente.
* *Aba/Bloco Risco de Desidratação*: destaca idosos abaixo da meta após as 15h.
* *Aba/Bloco Intercorrências*: linha do tempo das intercorrências do dia (tosse/engasgo).


* `NutritionQuickActions.vue`: Botões de navegação e atalho rápido:
* "Nova Prescrição" (roteia para a visão clínica).
* "Mapa de Copa & Cozinha" (roteia para o mapa da cozinha).
* "Registrar Ingestão" (roteia para a visão dos cuidadores).




3. **View Principal (`src/views/nutrition/SeniorNutriDashboardView.vue`)**:
* Montagem do layout unificado do Dashboard.
* Tratamento completo de estados da interface: **Loading** (Skeletons/Spinners), **Error** (Banner de erro com opção de tentar novamente) e **Empty State** (quando não houver alertas ou registros no dia).


4. **Roteamento (`src/router/routes/nutrition.js` ou similar)**:
* Registrar a rota `/nutrition/dashboard` associada ao componente `SeniorNutriDashboardView.vue`, protegida por guarda de autenticação.


5. **Testes de Componente**:
* Testar a renderização correta dos dados recebidos da API no componente `SeniorNutriDashboardView.vue`.
* Testar a exibição do estado de carregamento (loading) e estados de erro.



### Critérios de aceite

* [x] O Dashboard carrega os dados reais da API `GET /api/nutrition/dashboard`.
* [x] Design totalmente responsivo (adaptado para Desktop e Tablet).
* [x] Estados de *Loading*, *Error* e *Empty State* tratados visualmente sem quebras de layout.
* [x] Links/botões de ação rápida apontando para as rotas corretas do módulo.

### O que NÃO fazer nesta tarefa

* Não crie o formulário de prescrição clínica (será feito na TASK-307).
* Não crie o painel KDS da cozinha (TASK-308).
* Não crie a tela mobile dos cuidadores (TASK-309).

### Entrega

Abra o trabalho como um único PR com o título `TASK-306: SeniorNutri Dashboard Vue view and components`.

branch: `feature/TASK-306-frontend-nutrition-dashboard`