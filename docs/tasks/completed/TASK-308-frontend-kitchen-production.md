# Prompt para agente de IA — TASK-308

Copie tudo abaixo (a partir de "## Contexto do projeto") e cole na íntegra para o agente.

---

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para casas de repouso (ILPIs). Stack:

* **Backend/API**: PHP 8.3 + Laravel 13, em `api/`
* **Frontend**: Vue 3 (Composition API, `<script setup>`) + Tailwind CSS + Pinia, em `frontend/`
* **Padrão de código**: PSR-12 (Backend) e ESLint/Prettier (Frontend)

Pressupostos já resolvidos (não refaça, não questione): APIs do módulo SeniorNutri concluídas (TASK-301 a TASK-305), incluindo os endpoints da Cozinha (`GET /api/kitchen/production-summary`, `GET /api/kitchen/exceptions`, `GET /api/kitchen/labels`). Dashboard e Visão Clínica em Vue concluídos nas tarefas TASK-306 e TASK-307.

Esta é a **terceira tarefa de Frontend do módulo SeniorNutri** (Fase 3: Módulo de Produção da Cozinha & Mapa de Copa). O objetivo é criar uma interface de alto contraste e fácil leitura (estilo KDS - Kitchen Display System) para a equipe da cozinha/copa, focada em volumes brutos de produção e etiquetas de bandeja, **sem exibir informações clínicas ou médicas sensíveis**.

## Tarefa: TASK-308 — Frontend: Cozinha & Produção / KDS (`KitchenProductionView.vue`)

### Objetivo

Implementar a tela de Produção da Cozinha e Mapa de Copa no frontend, exibindo o consolidado de panela por consistência/dieta, a lista de exceções/substituições por leito e o módulo de geração/impressão de etiquetas de bandeja.

### Escopo

1. **Serviço/Composable de Integração (`src/services/kitchenProductionService.js`)**:
* Métodos para consumir:
* `GET /api/kitchen/production-summary` (aceitando filtro opcional de `meal_type`).
* `GET /api/kitchen/exceptions` (aceitando filtro opcional de `meal_type`).
* `GET /api/kitchen/labels` (dados para impressão de etiquetas).




2. **Componentes do Módulo da Cozinha (`src/components/nutrition/kitchen/`)**:
* `KitchenProductionSummaryCards.vue`: Cartões de contagem bruta (Consolidado de Panela) em tipografia grande e alto contraste (ex: *Dieta Geral: 30*, *Pastosa: 12*, *Enteral: 4*).
* `KitchenExceptionsList.vue`: Tabela/Lista simplificada de substituições e exceções por quarto/leito (ex: *Quarto 308-A · Helena Moreira — Substituir carne de porco por frango ultrahomogeneizado | Alergia: Amendoim*).
* `TrayLabelsPrinterModal.vue`: Modal e folha de estilo de impressão (`@media print`) para renderização das etiquetas de bandeja por leito, contendo: Nome, Quarto/Ala, Dieta, Consistência, Nível de Espessamento e Alergias em destaque.


3. **View Principal (`src/views/nutrition/KitchenProductionView.vue`)**:
* Selector de turno/refeição (`meal_type`: Café da Manhã, Almoço, Jantar, etc.) no topo da página.
* Alternância clara entre as abas: **Consolidado de Produção** e **Mapa de Substituições por Leito**.
* Botão de ação em destaque: "Imprimir Etiquetas de Bandeja".
* Interface responsiva e com alto contraste, otimizada para monitores de cozinha e tablets fixos.


4. **Roteamento (`src/router/routes/nutrition.js`)**:
* Registrar a rota `/nutrition/kitchen` associada a `KitchenProductionView.vue`.


5. **Testes de Componente**:
* Testar o filtro de `meal_type` atualizando os dados da tela.
* Testar a renderização do modal de etiquetas de bandeja.
* Garantir que nenhum dado clínico sensível (IMC, histórico de peso, diagnósticos) é renderizado nesta visão.



### Critérios de aceite

* [x] O painel da cozinha carrega os dados reais dos endpoints `/api/kitchen/*`.
* [x] Design de alto contraste, limpo e legível para ambiente operacional de cozinha.
* [x] Módulo de impressão de etiquetas configurado com regras CSS `@media print` para saída limpa em impressoras térmicas/padrão.
* [x] Isolamento estrito de informações médicas (apenas dietas, substituições e alergias são exibidas).

### O que NÃO fazer nesta tarefa

* Notificar a enfermagem/cuidadores sobre pratos prontos (fora do escopo inicial).
* Não crie a interface touch dos cuidadores (TASK-309).

### Entrega

Abra o trabalho como um único PR com o título `TASK-308: Kitchen production and KDS view Vue components`.

branch: `feature/TASK-308-frontend-kitchen-production`